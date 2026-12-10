const express = require('express');
const { hiddenUserIds } = require('../utils/blocks');
const router = express.Router();
const Parcel = require('../models/Parcel');
const { protect, optionalAuth } = require('../middleware/auth');
const { upload, storeUpload } = require('../utils/upload');
const { notifyRouteAlerts } = require('../utils/routeAlerts');

// Optional preferred delivery date: must be a valid date, today or later
function parseNeededBy(v) {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return 'invalid';
  const sod = new Date(); sod.setHours(0, 0, 0, 0);
  return d < sod ? 'invalid' : d;
}
const MAX_PHOTOS = 3;

const { promptReviews, completeDelivery } = require('../utils/deliveries');
const { notify } = require('../utils/notifications');
const { assertRouteAllowed } = require('../utils/serviceCities');
const { keyPrefix, pageParams } = require('../utils/search');
const { getCommittedWeight } = require('../utils/tripCapacity');

// GET /api/parcels — search open parcels (requires from or to; returns empty otherwise). Newest first, ?page=N
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { from, to } = req.query;

    // Require at least one search param — prevents public listing dumps
    if (!from && !to) return res.json({ parcels: [], hasMore: false });
    const fromQ = from ? keyPrefix(from) : null;
    const toQ = to ? keyPrefix(to) : null;
    if ((from && !fromQ) || (to && !toQ)) return res.json({ parcels: [], hasMore: false });

    // Public search only ever lists open requests; deals in progress stay private
    const filter = { status: 'open' };

    // Hide parcels from blocked users
    const hidden = await hiddenUserIds(req.user);
    if (hidden.length) filter.userId = { $nin: hidden };

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    filter.createdAt = { $gte: thirtyDaysAgo };
    if (fromQ) filter.fromKey = fromQ;
    if (toQ) filter.toKey = toQ;

    // An open parcel whose "needed by" date has passed can no longer be delivered in time
    if (filter.status === 'open') {
      const sod = new Date(); sod.setHours(0, 0, 0, 0);
      filter.$or = [{ neededBy: null }, { neededBy: { $exists: false } }, { neededBy: { $gte: sod } }];
    }

    const { size, skip, page } = pageParams(req.query);
    const rows = await Parcel.find(filter)
      .populate('userId', 'name profileImage maskedPhone rating totalRatings kycStatus tripsCompleted work.org work.kind')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(size + 1);

    res.json({ parcels: rows.slice(0, size), hasMore: rows.length > size, page });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/parcels/price-suggestion?from=&to=&weight= — a fair range from real deals on the route
router.get('/price-suggestion', optionalAuth, async (req, res) => {
  try {
    const { suggestPrice } = require('../utils/smartMatch');
    const suggestion = await suggestPrice({ fromCity: req.query.from, toCity: req.query.to, weight: req.query.weight });
    res.json({ suggestion });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/parcels/my - My parcels (as sender OR traveler)
router.get('/my', protect, async (req, res) => {
  try {
    const parcels = await Parcel.find({
      $or: [{ userId: req.user._id }, { travelerId: req.user._id }],
    })
      .populate('userId', 'name maskedPhone rating kycStatus profileImage totalRatings tripsCompleted work.org work.kind')
      .populate('travelerId', 'name maskedPhone rating kycStatus profileImage totalRatings tripsCompleted work.org work.kind')
      .sort({ createdAt: -1 });
    res.json({ parcels });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/parcels/active — orders underway for me (carrying and sending), for the Profile screen
router.get('/active', protect, async (req, res) => {
  try {
    const { ACTIVE_STATUSES, buildActiveView } = require('../utils/activeDeliveries');
    const parcels = await Parcel.find({
      status: { $in: ACTIVE_STATUSES },
      $or: [{ userId: req.user._id }, { travelerId: req.user._id }],
    })
      .populate('userId', 'name maskedPhone rating kycStatus profileImage totalRatings tripsCompleted work.org work.kind')
      .populate('travelerId', 'name maskedPhone rating kycStatus profileImage totalRatings tripsCompleted work.org work.kind')
      .populate('tripId', 'fromCity toCity dates availableWeight transportMode');
    res.json(buildActiveView(parcels, req.user._id));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels - Create parcel request
router.post('/', protect, async (req, res) => {
  try {
    const { fromCity, toCity, weight, itemType, description, pickupStation, dropStation } = req.body;
    const neededBy = parseNeededBy(req.body.neededBy);
    if (neededBy === 'invalid') return res.status(400).json({ message: 'Preferred date must be today or later' });

    if (!fromCity || !toCity || !weight || !itemType || !description) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }

    // Anti-spam: max 5 open parcel requests per user
    const openCount = await Parcel.countDocuments({ userId: req.user._id, status: 'open' });
    if (openCount >= 5) {
      return res.status(429).json({ message: 'You already have 5 open parcel requests. Cancel one before posting another.' });
    }

    await assertRouteAllowed(fromCity, toCity);

    const parcel = await Parcel.create({
      userId: req.user._id,
      fromCity,
      toCity,
      weight,
      itemType,
      description,
      pickupStation: pickupStation || '',
      dropStation: dropStation || '',
      neededBy: neededBy || null,
    });

    await parcel.populate('userId', 'name profileImage maskedPhone rating kycStatus totalRatings tripsCompleted work.org work.kind');

    // Notify travelers in fromCity that a new parcel needs carrying (topic broadcast)
    const { sendToTopic, cityTopic, routeTopic } = require('../utils/notifications');
    const itemEmoji = { documents: '📄', electronics: '📱', clothes: '👕', others: '📦' };
    setImmediate(() => {
      // Travellers who asked to be alerted about parcels on this route
      notifyRouteAlerts({
        kind: 'parcels', fromCity, toCity, excludeUserId: req.user._id,
        title: `New parcel request: ${fromCity} → ${toCity}`,
        body:  `${weight} kg of ${itemType} needs a traveller on your route.`,
        data:  { parcelId: String(parcel._id), screen: '/parcels' },
      }).catch(() => {});
      sendToTopic(cityTopic(fromCity), {
        title: `📦 Parcel needs a carrier: ${fromCity} → ${toCity}`,
        body:  `${itemEmoji[itemType] || '📦'} ${itemType} · ${weight}kg — earn by carrying this`,
        data:  { type: 'parcel_request', parcelId: String(parcel._id), fromCity, toCity },
      });
      sendToTopic(routeTopic(fromCity, toCity), {
        title: `📦 Parcel on your route: ${fromCity} → ${toCity}`,
        body:  `${itemEmoji[itemType] || '📦'} ${weight}kg ${itemType} needs carrying`,
        data:  { type: 'parcel_request', parcelId: String(parcel._id) },
      });
      // Travellers with an upcoming trip on this route and room for it
      require('../utils/smartMatch').notifyMatchesForParcel(parcel, req.user).catch(err => console.error('[match]', err.message));
    });

    res.status(201).json({ parcel });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// GET /api/parcels/by-sender/:userId — active parcels posted by a given user (for offer linking)
router.get('/by-sender/:userId', protect, async (req, res) => {
  try {
    const parcels = await Parcel.find({
      userId: req.params.userId,
      status: { $nin: ['delivered', 'cancelled'] },
    })
      .sort({ createdAt: -1 })
      .limit(10);
    res.json({ parcels });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/cancel-deal — sender or traveller calls off the deal before pickup
router.post('/:id/cancel-deal', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    const { cancelDeal } = require('../utils/offers');
    const result = await cancelDeal(parcel, req.user, req.io);
    if (result.error) return res.status(result.status || 400).json({ message: result.error });
    require('./explore').clearExploreCache(); // it is open again, so it should show in the feed
    res.json({ parcel: result.parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/accept — traveler accepts parcel against one of their own
// trips; optionally locks in offeredPrice. Requires tripId so we can enforce the
// trip's stated weight capacity instead of letting a traveler overbook.
router.post('/:id/accept', protect, async (req, res) => {
  try {
    const { tripId } = req.body;
    if (!tripId) return res.status(400).json({ message: 'Select which of your trips will carry this parcel' });

    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.status !== 'open') return res.status(400).json({ message: 'Parcel is not available' });
    if (parcel.userId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot accept your own parcel' });
    }

    const Trip = require('../models/Trip');
    const trip = await Trip.findOne({ _id: tripId, userId: req.user._id });
    if (!trip) return res.status(404).json({ message: 'Trip not found' });
    if (trip.status !== 'active') return res.status(400).json({ message: 'That trip is no longer active' });
    if (trip.fromCity.toLowerCase() !== parcel.fromCity.toLowerCase() ||
        trip.toCity.toLowerCase()   !== parcel.toCity.toLowerCase()) {
      return res.status(400).json({ message: "That trip doesn't match this parcel's route" });
    }

    const alreadyCommitted = await getCommittedWeight(trip._id);
    if (alreadyCommitted + parcel.weight > trip.availableWeight) {
      const remaining = Math.max(0, trip.availableWeight - alreadyCommitted);
      return res.status(400).json({ message: `Not enough room on that trip — only ${remaining}kg left of ${trip.availableWeight}kg` });
    }

    parcel.travelerId = req.user._id;
    parcel.tripId = trip._id;
    parcel.status = 'accepted';
    parcel.acceptedAt = new Date();
    // The price is the sender's (or one agreed through an offer in chat); the traveller can't set it here
    await parcel.save();
    await parcel.populate('userId', 'name maskedPhone rating');
    await parcel.populate('travelerId', 'name maskedPhone rating');

    const senderId = String(parcel.userId._id || parcel.userId);

    notify(senderId, {
      title: '🎉 Traveler accepted your parcel!',
      body:  `${req.user.name} will carry your parcel from ${parcel.fromCity} → ${parcel.toCity}`,
      type:  'parcel',
      data:  { type: 'parcel_accepted', parcelId: String(parcel._id), screen: '/my-parcels' },
    });

    // Real-time warning to sender — post is now hidden from public
    req.io.to(senderId).emit('parcel_in_progress', {
      parcelId:     String(parcel._id),
      travellerName: req.user.name,
      fromCity:     parcel.fromCity,
      toCity:       parcel.toCity,
    });

    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/cancel
router.post('/:id/cancel', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });

    if (parcel.userId.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Not authorized' });
    // Once a traveller is involved, use cancel-deal (before pickup); a parcel that is
    // picked up or delivered can't be cancelled out from under the traveller
    if (parcel.status !== 'open')
      return res.status(400).json({ message: parcel.status === 'accepted'
        ? 'This parcel has a traveller. Cancel the deal instead.'
        : `This parcel is already ${parcel.status} and can't be cancelled.` });

    parcel.status = 'cancelled';
    await parcel.save();
    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/pickup-photo
router.post('/:id/pickup-photo', protect, upload.single('photo'), async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.travelerId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the traveler can upload pickup photo' });
    }
    if (parcel.status !== 'accepted') {
      return res.status(400).json({ message: 'Parcel must be accepted before pickup photo' });
    }
    if (!req.file) return res.status(400).json({ message: 'Photo required' });

    parcel.pickupPhotoUrl = await storeUpload(req.file, `handover-photos/${parcel._id}`);
    await parcel.save();
    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/delivery-photo
router.post('/:id/delivery-photo', protect, upload.single('photo'), async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.travelerId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the traveler can upload delivery photo' });
    }
    if (parcel.status !== 'picked') {
      return res.status(400).json({ message: 'Parcel must be picked up before delivery photo' });
    }
    if (!req.file) return res.status(400).json({ message: 'Photo required' });

    parcel.deliveryPhotoUrl = await storeUpload(req.file, `handover-photos/${parcel._id}`);
    await parcel.save();
    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/photos — sender adds photos of the parcel (max 3 in total)
router.post('/:id/photos', protect, upload.array('photos', MAX_PHOTOS), async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.userId.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Only the sender can add photos' });
    const files = (req.files || []).filter(f => f.mimetype.startsWith('image/'));
    if (!files.length) return res.status(400).json({ message: 'Add at least one image' });
    if ((parcel.photos?.length || 0) + files.length > MAX_PHOTOS) {
      return res.status(400).json({ message: `A parcel can have up to ${MAX_PHOTOS} photos` });
    }
    const urls = await Promise.all(files.map(f => storeUpload(f, `parcel-photos/${parcel._id}`)));
    parcel.photos = [...(parcel.photos || []), ...urls];
    await parcel.save();
    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/parcels/:id/photos — { url } sender removes one photo
router.delete('/:id/photos', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.userId.toString() !== req.user._id.toString()) return res.status(403).json({ message: 'Only the sender can remove photos' });
    const url = req.body?.url;
    if (!parcel.photos.includes(url)) return res.status(404).json({ message: 'Photo not found' });
    parcel.photos = parcel.photos.filter(p => p !== url);
    await parcel.save();
    require('../utils/accountDeletion').deleteStorageFile(url).catch(() => {});
    res.json({ parcel });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/parcels/:id
router.patch('/:id', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });

    const isOwner    = parcel.userId.toString() === req.user._id.toString();
    const isTraveler = parcel.travelerId?.toString() === req.user._id.toString();
    if (!isOwner && !isTraveler) return res.status(403).json({ message: 'Not authorized' });

    if (isOwner && parcel.status === 'open') {
      // Owner can fully edit while parcel is still open (not yet accepted by anyone)
      if (req.body.fromCity || req.body.toCity) {
        await assertRouteAllowed(req.body.fromCity || parcel.fromCity, req.body.toCity || parcel.toCity);
      }
      const ownerFields = ['fromCity', 'toCity', 'weight', 'itemType', 'description', 'pickupStation', 'dropStation', 'offeredPrice'];
      if (req.body.neededBy !== undefined) {
        const nb = parseNeededBy(req.body.neededBy);
        if (nb === 'invalid') return res.status(400).json({ message: 'Preferred date must be today or later' });
        parcel.neededBy = nb;
      }
      for (const key of ownerFields) {
        if (req.body[key] !== undefined) parcel[key] = req.body[key];
      }
    } else if (isOwner) {
      // After a deal: the sender may only update the notes. The agreed price can't be
      // changed by one side alone (it is renegotiated through an offer in chat).
      if (req.body.description !== undefined) parcel.description = req.body.description;
    } else {
      return res.status(403).json({ message: 'Only the sender can edit this parcel' });
    }
    if (parcel.offeredPrice != null && !(Number(parcel.offeredPrice) >= 0 && Number(parcel.offeredPrice) <= 100000))
      return res.status(400).json({ message: 'Enter a price between ₹0 and ₹1,00,000' });
    await parcel.save();
    res.json({ parcel });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// DELETE /api/parcels/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findOne({ _id: req.params.id, userId: req.user._id });
    if (!parcel) return res.status(404).json({ message: 'Parcel not found or not authorized' });
    // A parcel with a traveller can't just vanish: cancel the deal first, or finish the delivery
    if (!['open', 'cancelled'].includes(parcel.status)) {
      return res.status(400).json({ message: parcel.status === 'accepted'
        ? 'This parcel has a traveller. Cancel the deal first if you want to remove it.'
        : 'This parcel is in progress or already delivered, so it cannot be deleted.' });
    }
    await parcel.deleteOne();
    res.json({ message: 'Parcel deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/tracking { stage } — the traveller shares where the parcel is
const TRACK_STAGES = ['departed', 'reached', 'out_for_delivery'];
router.post('/:id/tracking', protect, async (req, res) => {
  try {
    const { stage } = req.body || {};
    if (!TRACK_STAGES.includes(stage)) return res.status(400).json({ message: 'Unknown trip status' });
    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (String(parcel.travelerId) !== String(req.user._id))
      return res.status(403).json({ message: 'Only the traveller carrying this parcel can update its status' });
    if (!['picked', 'in_transit'].includes(parcel.status))
      return res.status(400).json({ message: 'Trip status can be shared after pickup and before delivery' });
    const done = (parcel.tracking || []).map(t => t.stage);
    const last = done.length ? TRACK_STAGES.indexOf(done[done.length - 1]) : -1;
    if (TRACK_STAGES.indexOf(stage) <= last) return res.status(400).json({ message: 'That status was already shared' });

    parcel.tracking.push({ stage, at: new Date() });
    await parcel.save();

    const first = req.user.name?.split(' ')[0] || 'Your traveller';
    const text = {
      departed: [`On the way from ${parcel.fromCity}`, `${first} has left ${parcel.fromCity} with your parcel.`],
      reached: [`Reached ${parcel.toCity}`, `${first} has reached ${parcel.toCity} with your parcel.`],
      out_for_delivery: ['Out for delivery', `${first} is on the way to hand over your parcel. Keep the delivery code ready.`],
    }[stage];
    notify(parcel.userId, {
      title: text[0], body: text[1], type: 'parcel',
      data: { type: 'trip_status', stage, parcelId: String(parcel._id), screen: '/my-parcels' },
    }).catch(() => {});
    req.io?.to(String(parcel.userId)).emit('parcel_tracking', { parcelId: String(parcel._id), stage });

    res.json({ tracking: parcel.tracking });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PATCH /api/parcels/:id/mark-delivered — sender directly marks delivered (no OTP needed)
router.patch('/:id/mark-delivered', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id)
      .populate('travelerId', 'name _id');
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.userId.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Only the sender can mark as delivered' });
    if (['completed', 'cancelled'].includes(parcel.status))
      return res.status(400).json({ message: `Parcel is already ${parcel.status}` });
    // Only a parcel that a traveller has actually taken on can be marked delivered
    if (!parcel.travelerId || !['accepted', 'picked', 'in_transit', 'delivered'].includes(parcel.status))
      return res.status(400).json({ message: 'No traveller is carrying this parcel yet' });

    parcel.status      = 'completed';
    parcel.deliveredAt = parcel.deliveredAt || new Date();
    parcel.completedAt = new Date();
    await parcel.save();

    const User = require('../models/User');
    await User.findByIdAndUpdate(parcel.travelerId._id, { $inc: { tripsCompleted: 1 } });

    notify(parcel.travelerId._id, {
      title: '🎊 Delivery confirmed by sender!',
      body:  `${req.user.name} confirmed delivery. Your delivery count is now updated!`,
      type:  'parcel',
      data:  { type: 'delivery_confirmed', parcelId: String(parcel._id), screen: '/my-parcels' },
    }).catch(() => {});

    req.io.to(String(parcel.travelerId._id)).emit('delivery_confirmed', {
      parcelId:   String(parcel._id),
      senderName: req.user.name,
      message:    '🎊 Sender confirmed your delivery! Count updated.',
    });

    promptReviews(parcel, req.user._id);
    res.json({ parcel, message: 'Marked as delivered' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/confirm-receipt — sender confirms delivery → completes transaction
router.post('/:id/confirm-receipt', protect, async (req, res) => {
  try {
    const parcel = await Parcel.findById(req.params.id)
      .populate('userId',    'name')
      .populate('travelerId','name');
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });

    if (parcel.userId._id?.toString() !== req.user._id.toString())
      return res.status(403).json({ message: 'Only the sender can confirm receipt' });
    if (parcel.status !== 'delivered')
      return res.status(400).json({ message: 'Parcel must be in delivered state first' });

    await completeDelivery(parcel, req.io);
    res.json({ parcel, message: 'Receipt confirmed. Thank you!' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/parcels/:id/review — rate + review the other party, gated to a completed delivery
router.post('/:id/review', protect, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    const parcel = await Parcel.findById(req.params.id);
    if (!parcel) return res.status(404).json({ message: 'Parcel not found' });
    if (parcel.status !== 'completed') {
      return res.status(400).json({ message: 'You can only review after the delivery is completed' });
    }

    const isSender   = parcel.userId.toString() === req.user._id.toString();
    const isTraveler = parcel.travelerId?.toString() === req.user._id.toString();
    if (!isSender && !isTraveler) return res.status(403).json({ message: 'Not part of this delivery' });
    if (isSender && parcel.senderReviewed)     return res.status(400).json({ message: 'You already reviewed this delivery' });
    if (isTraveler && parcel.travelerReviewed) return res.status(400).json({ message: 'You already reviewed this delivery' });

    const targetId = isSender ? parcel.travelerId : parcel.userId;
    if (!targetId) return res.status(400).json({ message: 'No one to review' });

    const User = require('../models/User');
    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    target.reviews.push({
      from: req.user._id,
      parcelId: parcel._id,
      rating,
      comment: (comment || '').trim().slice(0, 500),
    });
    target.ratingSum += rating;
    target.totalRatings += 1;
    target.rating = parseFloat((target.ratingSum / target.totalRatings).toFixed(1));
    await target.save();

    if (isSender) parcel.senderReviewed = true; else parcel.travelerReviewed = true;
    await parcel.save();

    notify(targetId, {
      title: '⭐ New review received!',
      body:  `${req.user.name} rated you ${rating}★${comment ? ` — "${comment.slice(0, 60)}"` : ''}`,
      type:  'system',
      data:  { type: 'review', parcelId: String(parcel._id) },
    }).catch(() => {});

    res.json({ ok: true, rating: target.rating, totalRatings: target.totalRatings });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
