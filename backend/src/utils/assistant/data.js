// Live data the assistant can look up: public trips and parcel requests, the signed-in user's own
// activity, launch cities and fair prices. Only fields that are safe to show anyone are returned:
// never phone numbers, emails, codes or exact addresses.
const Trip = require('../../models/Trip');
const Parcel = require('../../models/Parcel');
const ServiceCity = require('../../models/ServiceCity');
const { keyPrefix } = require('../search');
const { hiddenUserIds } = require('../blocks');
const { getCommittedWeightMany } = require('../tripCapacity');
const { suggestPrice } = require('../smartMatch');

const DAY = 86400000;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const firstName = (u) => (u?.name || 'Kabutar user').split(' ')[0];
const badge = (u) => (u?.work?.org ? `${u.work.kind === 'education' ? 'Studies at' : 'Works at'} ${u.work.org}` : null);
const ymd = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

async function searchTrips({ from, to, date } = {}, viewer) {
  const filter = { status: 'active' };
  const fromQ = from ? keyPrefix(from) : null;
  const toQ = to ? keyPrefix(to) : null;
  if (fromQ) filter.fromKey = fromQ;
  if (toQ) filter.toKey = toQ;
  const browse = !fromQ && !toQ; // no city: the soonest upcoming trips anywhere
  const today = startOfToday();
  if (date && !Number.isNaN(new Date(date).getTime())) {
    const d = new Date(date); d.setHours(0, 0, 0, 0);
    filter.dates = { $elemMatch: { $gte: d < today ? today : d, $lt: new Date(d.getTime() + DAY) } };
  } else {
    filter.dates = { $gte: today };
  }
  const hidden = await hiddenUserIds(viewer);
  if (hidden.length) filter.userId = { $nin: hidden };

  const trips = await Trip.find(filter)
    .populate('userId', 'name kycStatus rating totalRatings tripsCompleted work.org work.kind')
    .sort({ createdAt: -1 }).limit(browse ? 40 : 12).lean();
  const committed = await getCommittedWeightMany(trips.map(t => t._id));
  return trips
    .filter(t => t.userId)
    .map(t => {
      const next = (t.dates || []).map(d => new Date(d)).filter(d => d >= today).sort((a, b) => a - b)[0];
      return {
        kind: 'trip', id: String(t._id), from: t.fromCity, to: t.toCity, date: ymd(next), transport: t.transportMode,
        kgFree: Math.max(0, t.availableWeight - (committed.get(String(t._id)) || 0)), pricePerKg: t.pricePerKg,
        traveller: firstName(t.userId), verified: t.userId.kycStatus === 'verified',
        rating: t.userId.totalRatings ? Number(t.userId.rating?.toFixed(1)) : null, reviews: t.userId.totalRatings || 0, workplace: badge(t.userId),
      };
    })
    .filter(t => t.kgFree > 0)
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    .slice(0, 6);
}

async function searchParcels({ from, to } = {}, viewer) {
  const fromQ = from ? keyPrefix(from) : null;
  const toQ = to ? keyPrefix(to) : null;
  const filter = { status: 'open', createdAt: { $gte: new Date(Date.now() - 30 * DAY) } };
  if (fromQ) filter.fromKey = fromQ;
  if (toQ) filter.toKey = toQ;
  filter.$or = [{ neededBy: null }, { neededBy: { $gte: startOfToday() } }];
  const hidden = await hiddenUserIds(viewer);
  if (hidden.length) filter.userId = { $nin: hidden };
  const parcels = await Parcel.find(filter).populate('userId', 'name kycStatus work.org work.kind').sort({ createdAt: -1 }).limit(6).lean();
  return parcels.filter(p => p.userId).map(p => ({
    kind: 'parcel', id: String(p._id), from: p.fromCity, to: p.toCity, weightKg: p.weight, item: p.itemType,
    offeredPrice: p.offeredPrice || null, neededBy: ymd(p.neededBy), sender: firstName(p.userId), verified: p.userId.kycStatus === 'verified', workplace: badge(p.userId),
  }));
}

const STATUS_WORDS = { open: 'looking for a traveller', accepted: 'deal agreed, waiting for pickup', picked: 'picked up', in_transit: 'on the way', delivered: 'marked delivered, waiting for confirmation', completed: 'completed', cancelled: 'cancelled' };

async function myActivity(user) {
  if (!user?._id) return { signedIn: false };
  const today = startOfToday();
  const [parcels, trips] = await Promise.all([
    Parcel.find({ $or: [{ userId: user._id }, { travelerId: user._id }], status: { $nin: ['cancelled'] } })
      .populate('userId', 'name').populate('travelerId', 'name')
      .sort({ updatedAt: -1 }).limit(10).lean(),
    Trip.find({ userId: user._id, status: 'active', dates: { $gte: today } }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  const me = String(user._id);
  return {
    signedIn: true,
    name: firstName(user),
    idVerification: user.kycStatus || 'not started',
    rewardPoints: user.points || 0,
    deliveriesCompleted: user.tripsCompleted || 0,
    parcels: parcels.map(p => {
      const sending = String(p.userId?._id || p.userId) === me;
      return {
        role: sending ? 'sending' : 'carrying', route: `${p.fromCity} → ${p.toCity}`, weightKg: p.weight,
        status: STATUS_WORDS[p.status] || p.status, agreedPrice: p.offeredPrice || null,
        otherPerson: sending ? (p.travelerId ? firstName(p.travelerId) : null) : firstName(p.userId),
        lastTripStatus: (p.tracking || []).slice(-1)[0]?.stage || null,
      };
    }),
    upcomingTrips: trips.map(t => ({ route: `${t.fromCity} → ${t.toCity}`, dates: (t.dates || []).filter(d => d >= today).map(ymd), kgSpace: t.availableWeight, pricePerKg: t.pricePerKg })),
  };
}

async function serviceCities() {
  const cities = await ServiceCity.find().select('city state').sort({ city: 1 }).lean();
  return cities.length ? { restricted: true, cities: cities.map(c => c.city) } : { restricted: false, note: 'Trips and parcels can be posted between any Indian cities.' };
}

async function fairPrice({ from, to, weight }) {
  const s = await suggestPrice({ fromCity: from, toCity: to, weight });
  return s ? { lowRupees: s.low, typicalRupees: s.typical, highRupees: s.high, basis: s.basis, sampleSize: s.sample } : { note: 'Not enough real deals yet to suggest a price for this route.' };
}

module.exports = { searchTrips, searchParcels, myActivity, serviceCities, fairPrice };
