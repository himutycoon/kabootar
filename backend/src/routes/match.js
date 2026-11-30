const express = require('express');
const router = express.Router();
const Trip = require('../models/Trip');
const Parcel = require('../models/Parcel');
const { protect } = require('../middleware/auth');
const { hiddenUserIds } = require('../utils/blocks');
const { cityKey } = require('../utils/cityKey');
const { matchScore } = require('../utils/search');
const { getCommittedWeight, getCommittedWeightMany } = require('../utils/tripCapacity');

const TRIP_USER = 'name profileImage maskedPhone rating totalRatings kycStatus tripsCompleted createdAt work.org work.kind';
const isOwner = (doc, user) => String(doc.userId) === String(user._id);

// GET /api/match/parcel/:parcelId - trips that could carry this parcel (sender only)
router.get('/parcel/:parcelId', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.parcelId);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (!isOwner(parcel, req.user)) return res.status(403).json({ message: 'Only the sender can see matches for this parcel' });
    if (parcel.status !== 'open') return res.json({ trips: [], parcel });

    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const windowEnd = new Date(startOfToday); windowEnd.setDate(windowEnd.getDate() + 30);
    // A sender who needs it by a date does not want trips that only leave afterwards
    const upper = parcel.neededBy && new Date(parcel.neededBy) < windowEnd ? new Date(parcel.neededBy) : windowEnd;
    upper.setHours(23, 59, 59, 999);

    const hidden = await hiddenUserIds(req.user);
    const filter = {
      status: 'active',
      fromKey: parcel.fromKey || cityKey(parcel.fromCity),
      toKey: parcel.toKey || cityKey(parcel.toCity),
      availableWeight: { $gte: parcel.weight }, // cheap pre-filter; real remaining space is checked below
      // $elemMatch: both bounds must hold for the same date
      dates: { $elemMatch: { $gte: startOfToday, $lte: upper } },
      userId: { $nin: [req.user._id, ...hidden] },
    };

    // Page through candidates so that full trips cannot crowd out ones that still have room
    const found = [];
    for (let skip = 0; found.length < 20 && skip < 200; skip += 40) {
      const batch = await Trip.find(filter).populate('userId', TRIP_USER).sort({ createdAt: -1 }).skip(skip).limit(40);
      if (!batch.length) break;
      const committed = await getCommittedWeightMany(batch.map(t => t._id));
      for (const t of batch) {
        const remaining = t.availableWeight - (committed.get(String(t._id)) || 0);
        if (remaining >= parcel.weight && t.userId) found.push({ trip: t, remaining });
      }
      if (batch.length < 40) break;
    }

    const trips = found
      .map(({ trip, remaining }) => {
        const o = trip.toObject();
        o.remainingWeight = remaining;
        o.matchScore = matchScore({ trip: o, parcel, remaining });
        return o;
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 20);

    res.json({ trips, parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/match/trip/:tripId - open parcels this trip could carry (traveller only)
router.get('/trip/:tripId', protect, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.tripId);
    if (!trip) return res.status(404).json({ message: 'Trip not found' });
    if (!isOwner(trip, req.user)) return res.status(403).json({ message: 'Only the traveller can see matches for this trip' });

    const committed = await getCommittedWeight(trip._id);
    const remainingWeight = Math.max(0, trip.availableWeight - committed);
    if (trip.status !== 'active' || remainingWeight <= 0) return res.json({ parcels: [], trip, remainingWeight });

    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const upcoming = (trip.dates || []).filter(d => d >= startOfToday).sort((a, b) => a - b);
    if (!upcoming.length) return res.json({ parcels: [], trip, remainingWeight });
    const firstDate = upcoming[0];
    const hidden = await hiddenUserIds(req.user);

    const parcels = await Parcel.find({
      status: 'open',
      fromKey: trip.fromKey || cityKey(trip.fromCity),
      toKey: trip.toKey || cityKey(trip.toCity),
      weight: { $lte: remainingWeight },
      userId: { $nin: [req.user._id, ...hidden] },
      // the sender's deadline must not be earlier than this trip's first upcoming date
      $or: [{ neededBy: null }, { neededBy: { $exists: false } }, { neededBy: { $gte: firstDate } }],
      createdAt: { $gte: new Date(Date.now() - 30 * 86400000) },
    })
      .populate('userId', 'name maskedPhone rating totalRatings kycStatus tripsCompleted createdAt work.org work.kind')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ parcels: parcels.filter(p => p.userId), trip, remainingWeight });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
