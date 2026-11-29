const Parcel = require('../models/Parcel');

// Weight already committed to a trip: parcels still on their way. Cancelled parcels never count, and a
// parcel that has been delivered and completed has left the luggage, so it no longer takes up space.
const COMMITTED_OUT = ['cancelled', 'completed'];

// (older note) every parcel tied to it except cancelled ones.
// Single source of truth for "how much room is actually left on this trip", used
// both to enforce capacity at accept-time and to filter match suggestions.
async function getCommittedWeight(tripId) {
  const [row] = await Parcel.aggregate([
    { $match: { tripId, status: { $nin: COMMITTED_OUT } } },
    { $group: { _id: null, total: { $sum: '$weight' } } },
  ]);
  return row?.total || 0;
}

// Bulk variant for filtering a list of candidate trips at once — one aggregation
// instead of one per trip.
async function getCommittedWeightMany(tripIds) {
  const rows = await Parcel.aggregate([
    { $match: { tripId: { $in: tripIds }, status: { $nin: COMMITTED_OUT } } },
    { $group: { _id: '$tripId', total: { $sum: '$weight' } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.total]));
}

module.exports = { getCommittedWeight, getCommittedWeightMany, COMMITTED_OUT };
