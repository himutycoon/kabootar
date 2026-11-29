const { cityKey } = require('./cityKey');
const { escapeRegex } = require('./regex');

// Typed text -> an index-friendly prefix match on the canonical city key ("del" finds Delhi).
// Returns null when there is nothing usable to search for.
function keyPrefix(raw) {
  const k = cityKey(raw);
  return k ? { $regex: `^${escapeRegex(k)}` } : null;
}

function pageParams(query, size = 30) {
  const page = Math.min(Math.max(parseInt(query.page, 10) || 1, 1), 50);
  return { page, size, skip: (page - 1) * size };
}

// How good a trip is for a parcel, 0-100. Ranking only: eligibility is decided by the query.
// Closer to the sender's date, better rated, verified and with room to spare all rank higher.
function matchScore({ trip, parcel, remaining, now = new Date() }) {
  let score = 40;
  const dates = (trip.dates || []).map(d => new Date(d)).filter(d => d >= startOfDay(now));
  const first = dates.sort((a, b) => a - b)[0];
  if (parcel.neededBy && first) {
    const need = new Date(parcel.neededBy);
    const fits = dates.some(d => d <= need);
    score += fits ? 25 : -15;
  } else if (first) {
    const days = (first - now) / 86400000;
    score += Math.max(0, 20 - Math.min(days, 20)); // sooner is better
  }
  const u = trip.userId || {};
  if (u.kycStatus === 'verified') score += 12;
  if (u.totalRatings > 0) score += Math.min(10, ((u.rating || 0) / 5) * 10);
  score += Math.min(8, (u.tripsCompleted || 0));
  if (remaining != null && parcel.weight) score += Math.min(5, (remaining - parcel.weight) / 2);
  return Math.max(0, Math.min(100, Math.round(score)));
}

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }

module.exports = { keyPrefix, pageParams, matchScore };
