// Price suggestions and "someone on your route" alerts, both built only from real listings and deals.
const Parcel = require('../models/Parcel');
const Trip = require('../models/Trip');
const User = require('../models/User');
const RouteAlert = require('../models/RouteAlert');
const AppNotification = require('../models/AppNotification');
const { cityKey } = require('./cityKey');
const { cached } = require('./ttlCache');
const { notify } = require('./notifications');
const { getCommittedWeightMany } = require('./tripCapacity');

const DEAL_STATUSES = ['accepted', 'picked', 'in_transit', 'delivered', 'completed'];
const DAY = 86400000;

// ── Price suggestion ─────────────────────────────────────────────────────────

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);

// Per-kg rates -> a range for this weight. Pure, so it is easy to test.
function rangeFromRates(rates, weight) {
  const s = rates.filter(r => Number.isFinite(r) && r > 0).sort((a, b) => a - b);
  if (!s.length) return null;
  const w = Math.max(0.5, Number(weight) || 1);
  const low = round10(quantile(s, 0.25) * w);
  const typical = round10(quantile(s, 0.5) * w);
  const high = Math.max(typical, round10(quantile(s, 0.75) * w));
  return { low: Math.min(low, typical), typical, high };
}

// basis: 'route_deals' (agreed prices on this route), 'route_travellers' (travellers' asking
// rate on this route) or 'all_deals' (agreed prices across Kabutar). Null when there is no data.
async function suggestPrice({ fromCity, toCity, weight }) {
  const fromKey = cityKey(fromCity), toKey = cityKey(toCity);
  const w = Number(weight);
  if (!fromKey || !toKey || !(w > 0)) return null;

  const rates = await cached(`price:${fromKey}:${toKey}`, 10 * 60 * 1000, async () => {
    const since = new Date(Date.now() - 180 * DAY);
    const dealRates = async (filter) => (await Parcel.find({ ...filter, status: { $in: DEAL_STATUSES }, offeredPrice: { $gt: 0 }, weight: { $gt: 0 }, acceptedAt: { $gte: since } })
      .select('weight offeredPrice').sort({ acceptedAt: -1 }).limit(300).lean())
      .map(p => p.offeredPrice / p.weight);

    const route = await dealRates({ fromKey, toKey });
    if (route.length >= 3) return { basis: 'route_deals', rates: route };

    const trips = await Trip.find({ fromKey, toKey, pricePerKg: { $gt: 0 }, createdAt: { $gte: since } })
      .select('pricePerKg').sort({ createdAt: -1 }).limit(100).lean();
    if (trips.length >= 2) return { basis: 'route_travellers', rates: trips.map(t => t.pricePerKg) };

    const all = await cached('price:all', 30 * 60 * 1000, () => dealRates({}));
    if (all.length >= 5) return { basis: 'all_deals', rates: all };
    return null;
  });
  if (!rates) return null;
  const range = rangeFromRates(rates.rates, w);
  return range && { ...range, basis: rates.basis, sample: rates.rates.length };
}

// ── Match alerts ─────────────────────────────────────────────────────────────

const MAX_MATCH_ALERTS_PER_DAY = 5;
const MAX_RECIPIENTS = 20;

// People who would otherwise get the same news twice (a route alert) or too often (daily cap)
async function filterRecipients(userIds, { kind, fromKey, toKey, poster }) {
  if (!userIds.length) return [];
  const ids = [...new Set(userIds.map(String))].filter(id => id !== String(poster._id));
  const [alerted, busy, blockers] = await Promise.all([
    RouteAlert.find({ kind, fromKey, toKey, userId: { $in: ids } }).distinct('userId'),
    AppNotification.aggregate([
      { $match: { userId: { $in: ids.map(id => new (require('mongoose').Types.ObjectId)(id)) }, type: 'match', createdAt: { $gte: new Date(Date.now() - DAY) } } },
      { $group: { _id: '$userId', n: { $sum: 1 } } },
      { $match: { n: { $gte: MAX_MATCH_ALERTS_PER_DAY } } },
    ]),
    User.find({ _id: { $in: ids }, blockedUsers: poster._id }).distinct('_id'),
  ]);
  const skip = new Set([...alerted, ...busy.map(b => b._id), ...blockers, ...(poster.blockedUsers || [])].map(String));
  return ids.filter(id => !skip.has(id)).slice(0, MAX_RECIPIENTS);
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

// A trip was posted: tell senders whose open parcel it could carry
async function notifyMatchesForTrip(trip, poster) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upcoming = (trip.dates || []).filter(d => new Date(d) >= today).sort((a, b) => a - b);
  if (trip.status !== 'active' || !upcoming.length) return 0;
  const parcels = await Parcel.find({
    status: 'open', fromKey: trip.fromKey, toKey: trip.toKey,
    weight: { $lte: trip.availableWeight },
    userId: { $ne: poster._id },
    createdAt: { $gte: new Date(Date.now() - 30 * DAY) },
    $or: [{ neededBy: null }, { neededBy: { $gte: upcoming[0] } }],
  }).select('userId weight').sort({ createdAt: -1 }).limit(60).lean();
  const users = await filterRecipients(parcels.map(p => p.userId), { kind: 'trips', fromKey: trip.fromKey, toKey: trip.toKey, poster });
  await Promise.all(users.map(userId => notify(userId, {
    title: `A traveller can carry your parcel`,
    body: `${poster.name?.split(' ')[0] || 'A traveller'} is going ${trip.fromCity} → ${trip.toCity} on ${shortDate(upcoming[0])} with space. Send a request.`,
    type: 'match',
    data: { type: 'match', tripId: String(trip._id), screen: `/trips?from=${encodeURIComponent(trip.fromCity)}&to=${encodeURIComponent(trip.toCity)}`, fromCity: trip.fromCity, toCity: trip.toCity },
  })));
  return users.length;
}

// A parcel was posted: tell travellers with an upcoming trip on the route and room for it
async function notifyMatchesForParcel(parcel, poster) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const upper = parcel.neededBy ? new Date(parcel.neededBy) : new Date(today.getTime() + 60 * DAY);
  upper.setHours(23, 59, 59, 999);
  const trips = await Trip.find({
    status: 'active', fromKey: parcel.fromKey, toKey: parcel.toKey,
    availableWeight: { $gte: parcel.weight },
    userId: { $ne: poster._id },
    dates: { $elemMatch: { $gte: today, $lte: upper } },
  }).select('userId availableWeight').limit(60).lean();
  const committed = await getCommittedWeightMany(trips.map(t => t._id));
  const fits = trips.filter(t => t.availableWeight - (committed.get(String(t._id)) || 0) >= parcel.weight);
  const users = await filterRecipients(fits.map(t => t.userId), { kind: 'parcels', fromKey: parcel.fromKey, toKey: parcel.toKey, poster });
  await Promise.all(users.map(userId => notify(userId, {
    title: `New parcel on your trip route`,
    body: `${parcel.weight} kg of ${parcel.itemType} needs to go ${parcel.fromCity} → ${parcel.toCity}. You have room on your trip.`,
    type: 'match',
    data: { type: 'match', parcelId: String(parcel._id), screen: `/parcels?from=${encodeURIComponent(parcel.fromCity)}&to=${encodeURIComponent(parcel.toCity)}`, fromCity: parcel.fromCity, toCity: parcel.toCity },
  })));
  return users.length;
}

module.exports = { suggestPrice, rangeFromRates, notifyMatchesForTrip, notifyMatchesForParcel, filterRecipients };
