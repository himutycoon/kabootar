const express = require('express');
const { hiddenUserIds } = require('../utils/blocks');
const router = express.Router();
const Trip = require('../models/Trip');
const User = require('../models/User');
const { protect, optionalAuth } = require('../middleware/auth');
const { sendToTopic, cityTopic, routeTopic } = require('../utils/notifications');
const { assertRouteAllowed } = require('../utils/serviceCities');
const { keyPrefix, pageParams } = require('../utils/search');
const { cached } = require('../utils/ttlCache');
const { MAX_DATES, normalizeDates } = require('../utils/tripDates');
const { notifyRouteAlerts } = require('../utils/routeAlerts');

// GET /api/trips/stats — live counts for the home hero (cached: public and hit on every page load)
// GET /api/trips/train/:number — train name for a number (shown while posting a trip)
router.get('/train/:number', (req, res) => {
  const { lookupTrain, normalizeTrainNumber } = require('../utils/trains');
  if (!normalizeTrainNumber(req.params.number)) return res.status(400).json({ message: 'Enter a 5-digit train number' });
  const train = lookupTrain(req.params.number);
  if (!train) return res.status(404).json({ message: 'Train not in our list', found: false });
  res.json({ found: true, train });
});

router.get('/stats', async (req, res) => {
  try {
    res.json(await cached('trips:stats', 60 * 1000, async () => {
      const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
      const [activeTrips, routes, verifiedUsers] = await Promise.all([
        Trip.countDocuments({ status: 'active', dates: { $gte: startOfToday } }),
        Trip.distinct('fromKey', { status: 'active', dates: { $gte: startOfToday } }),
        User.countDocuments({ kycStatus: 'verified' }),
      ]);
      return { activeTrips, activeRoutes: routes.filter(Boolean).length, verifiedUsers };
    }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/trips/trending — top routes by active trip count; "Delhi" and "New Delhi" count as one route
router.get('/trending', async (req, res) => {
  try {
    res.json(await cached('trips:trending', 60 * 1000, async () => {
      const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
      const routes = await Trip.aggregate([
        { $match: { status: 'active', dates: { $gte: startOfToday }, fromKey: { $ne: '' }, toKey: { $ne: '' } } },
        { $group: { _id: { from: '$fromKey', to: '$toKey' }, count: { $sum: 1 }, from: { $first: '$fromCity' }, to: { $first: '$toCity' } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
        { $project: { _id: 0, from: 1, to: 1, count: 1 } },
      ]);
      return { routes };
    }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/trips — search active trips (requires from or to; returns empty otherwise)
// Soonest departure first. ?page=2 returns the next 30; hasMore says whether there are more.
router.get('/', optionalAuth, async (req, res) => {
  try {
    const { from, to, date } = req.query;

    // Require at least one search param — prevents public listing dumps and spam
    if (!from && !to) return res.json({ trips: [], hasMore: false });
    const fromQ = from ? keyPrefix(from) : null;
    const toQ = to ? keyPrefix(to) : null;
    if ((from && !fromQ) || (to && !toQ)) return res.json({ trips: [], hasMore: false });

    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const hidden = await hiddenUserIds(req.user);

    const base = { status: 'active' };
    if (hidden.length) base.userId = { $nin: hidden };
    if (fromQ) base.fromKey = fromQ;
    if (toQ) base.toKey = toQ;

    // Trips with a date in [lo, hi), sorted by that next date rather than by the whole dates array
    const run = async (lo, hi, { skip, size }) => {
      const range = hi ? { $gte: lo, $lt: hi } : { $gte: lo };
      const cond = hi ? { $and: [{ $gte: ['$$this', lo] }, { $lt: ['$$this', hi] }] } : { $gte: ['$$this', lo] };
      const rows = await Trip.aggregate([
        { $match: { ...base, dates: { $elemMatch: range } } },
        { $addFields: { nextDate: { $min: { $filter: { input: '$dates', cond } } } } },
        { $sort: { nextDate: 1, _id: 1 } },
        { $skip: skip },
        { $limit: size + 1 },
      ]);
      const hasMore = rows.length > size;
      const docs = await Trip.populate(rows.slice(0, size).map(r => Trip.hydrate(r)), {
        path: 'userId', select: 'name profileImage maskedPhone rating totalRatings kycStatus tripsCompleted city createdAt work.org work.kind',
      });
      return { trips: docs, hasMore };
    };

    const pg = pageParams(req.query);
    let result;
    let exactDateMatch = true;
    if (date) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) return res.status(400).json({ message: 'Invalid date' });
      const lo = d < startOfToday ? startOfToday : d;
      const next = new Date(d); next.setDate(next.getDate() + 1);
      result = await run(lo, next, pg);
      // No trip on that day -> same route on any future date, so a sender still sees travellers to message
      if (!result.trips.length && pg.page === 1) {
        exactDateMatch = false;
        result = await run(startOfToday, null, pg);
      }
    } else {
      result = await run(startOfToday, null, pg);
    }

    res.json({ trips: result.trips, hasMore: result.hasMore, page: pg.page, exactDateMatch });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/trips/my - My trips (all, including past — used for travel history)
router.get('/my', protect, async (req, res) => {
  try {
    const trips = await Trip.find({ userId: req.user._id }).sort({ dates: -1 });
    res.json({ trips });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/trips - Create trip (KYC required)
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.kycStatus !== 'verified') {
      return res.status(403).json({
        message: 'KYC verification is required to post trips. Complete your KYC from Profile → KYC Verification.',
        requiresKyc: true,
      });
    }

    // Anti-spam: max 3 active future trips per user (a multi-date post still counts as 1)
    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const activeCount = await Trip.countDocuments({
      userId: req.user._id, status: 'active', dates: { $gte: startOfToday },
    });
    if (activeCount >= 3) {
      return res.status(429).json({ message: 'You already have 3 upcoming trips. Complete or delete one before posting another.' });
    }

    const { fromCity, toCity, transportMode, availableWeight, pricePerKg, notes, pickupStation, dropStation, departureTime, arrivalTime, pnrNumber, flightNumber, trainNumber, trainName } = req.body;

    // Accept either a `dates` array (specific dates / generated from a recurring
    // pattern client-side) or a legacy single `date` string for older app builds.
    const rawDates = Array.isArray(req.body.dates) ? req.body.dates : (req.body.date ? [req.body.date] : []);
    const dates = normalizeDates(rawDates);

    if (!fromCity || !toCity || !dates.length || !transportMode || !availableWeight || pricePerKg === undefined) {
      return res.status(400).json({ message: 'All required fields must be provided' });
    }
    if (dates[0] < startOfToday) {
      return res.status(400).json({ message: 'Travel dates must be today or later' });
    }
    if (dates.length > MAX_DATES) {
      return res.status(400).json({ message: `You can add up to ${MAX_DATES} dates in a single trip post` });
    }

    await assertRouteAllowed(fromCity, toCity);

    // Train trips must say which train, so senders know who they are dealing with
    let train = { trainNumber: '', trainName: '' };
    if (transportMode === 'train') {
      train = require('../utils/trains').resolveTrain({ trainNumber, trainName });
      if (train.error) return res.status(400).json({ message: train.error, unknownTrain: !!train.unknownTrain });
    }

    const trip = await Trip.create({
      userId: req.user._id,
      fromCity,
      toCity,
      dates,
      transportMode,
      availableWeight,
      pricePerKg,
      notes,
      pickupStation:  pickupStation  || '',
      dropStation:    dropStation    || '',
      departureTime:  departureTime  || '',
      arrivalTime:    arrivalTime    || '',
      pnrNumber:    (pnrNumber    || '').replace(/\s/g, '').toUpperCase(),
      flightNumber: (flightNumber || '').replace(/\s/g, '').toUpperCase(),
      trainNumber:  train.trainNumber,
      trainName:    train.trainName,
    });

    await trip.populate('userId', 'name profileImage maskedPhone rating kycStatus tripsCompleted city work.org work.kind');

    // Notify senders in fromCity that a new traveler is available (topic broadcast)
    const transportLabel = { train: '🚂 Train', flight: '✈️ Flight', bus: '🚌 Bus', car: '🚗 Car' };
    setImmediate(() => {
      // Notify city topic (all users interested in fromCity)
      sendToTopic(cityTopic(trip.fromCity), {
        title: `🕊️ New traveler: ${trip.fromCity} → ${trip.toCity}`,
        body:  `${req.user.name} · ${transportLabel[trip.transportMode] || ''} · ${trip.availableWeight}kg · ₹${trip.pricePerKg}/kg`,
        data:  { type: 'new_trip', tripId: String(trip._id), fromCity: trip.fromCity, toCity: trip.toCity },
      });
      // Also notify specific route topic if subscribed
      sendToTopic(routeTopic(trip.fromCity, trip.toCity), {
        title: `✈️ Traveler on your route: ${trip.fromCity} → ${trip.toCity}`,
        body:  `${req.user.name} · ${trip.availableWeight}kg available · ₹${trip.pricePerKg}/kg`,
        data:  { type: 'new_trip', tripId: String(trip._id) },
      });
      // Senders who asked to be alerted about this route
      notifyRouteAlerts({
        kind: 'trips', fromCity: trip.fromCity, toCity: trip.toCity, excludeUserId: req.user._id,
        title: `New traveller: ${trip.fromCity} → ${trip.toCity}`,
        body:  `${req.user.name} has ${trip.availableWeight} kg of space at ₹${trip.pricePerKg}/kg.`,
        data:  { tripId: String(trip._id), screen: '/trips' },
      }).catch(() => {});
      // Senders whose open parcel this trip can carry
      require('../utils/smartMatch').notifyMatchesForTrip(trip, req.user).catch(err => console.error('[match]', err.message));
    });

    res.status(201).json({ trip });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// PATCH /api/trips/:id - Update trip
router.patch('/:id', protect, async (req, res) => {
  try {
    const trip = await Trip.findOne({ _id: req.params.id, userId: req.user._id });
    if (!trip) return res.status(404).json({ message: 'Trip not found or not authorized' });

    // Owners may only change these fields (no userId, flags or counters)
    const EDITABLE = ['fromCity', 'toCity', 'transportMode', 'availableWeight', 'pricePerKg', 'notes', 'pickupStation',
      'dropStation', 'departureTime', 'arrivalTime', 'pnrNumber', 'flightNumber', 'trainNumber', 'dates', 'date', 'status'];
    const body = Object.fromEntries(Object.entries(req.body || {}).filter(([k]) => EDITABLE.includes(k)));
    // Accept a legacy single `date` from older app builds the same way POST does —
    // without this, editing a trip's date from an un-updated app silently no-ops
    // (`date` is now a getter-only virtual on the model).
    if (!Array.isArray(body.dates) && body.date) {
      body.dates = [body.date];
      delete body.date;
    }

    if (Array.isArray(body.dates)) {
      if (body.dates.length > MAX_DATES) {
        return res.status(400).json({ message: `You can add up to ${MAX_DATES} dates in a single trip post` });
      }
      const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
      body.dates = normalizeDates(body.dates);
      if (!body.dates.length || body.dates[0] < startOfToday) {
        return res.status(400).json({ message: 'Travel dates must be today or later' });
      }
    }

    if (body.fromCity || body.toCity) {
      await assertRouteAllowed(body.fromCity || trip.fromCity, body.toCity || trip.toCity);
    }

    // Train details: required for a train trip; cleared if the trip is no longer by train
    const mode = body.transportMode || trip.transportMode;
    if (mode === 'train' && (body.transportMode !== undefined || body.trainNumber !== undefined || req.body.trainName !== undefined)) {
      const t = require('../utils/trains').resolveTrain({
        trainNumber: body.trainNumber !== undefined ? body.trainNumber : trip.trainNumber,
        trainName: req.body.trainName !== undefined ? req.body.trainName : trip.trainName,
      });
      if (t.error) return res.status(400).json({ message: t.error, unknownTrain: !!t.unknownTrain });
      body.trainNumber = t.trainNumber;
      body.trainName = t.trainName;
    } else if (mode !== 'train') {
      body.trainNumber = '';
      body.trainName = '';
    }

    Object.assign(trip, body);
    await trip.save();
    res.json({ trip });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

// DELETE /api/trips/:id
router.delete('/:id', protect, async (req, res) => {
  try {
    const trip = await Trip.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!trip) return res.status(404).json({ message: 'Trip not found or not authorized' });
    res.json({ message: 'Trip deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
