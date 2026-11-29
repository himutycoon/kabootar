// Orders that are underway: from "deal agreed" until the delivery code completes them.
const ACTIVE_STATUSES = ['accepted', 'picked', 'in_transit', 'delivered'];

const idOf = (x) => String(x?._id || x || '');
const firstDate = (trip) => {
  const ds = (trip?.dates || []).map(d => new Date(d).getTime()).filter(Number.isFinite);
  return ds.length ? Math.min(...ds) : Infinity;
};

// Splits a user's parcels into what they are carrying (grouped by the trip that carries them)
// and what they are sending. Pure function: no database access.
function buildActiveView(parcels, meId) {
  const me = String(meId);
  const groups = new Map();
  const sending = [];

  for (const p of parcels) {
    if (!ACTIVE_STATUSES.includes(p.status)) continue;
    if (idOf(p.userId) === me) sending.push(p);
    if (idOf(p.travelerId) === me) {
      const key = idOf(p.tripId) || 'no-trip';
      if (!groups.has(key)) {
        const trip = p.tripId && typeof p.tripId === 'object' ? p.tripId : null;
        groups.set(key, { tripId: idOf(p.tripId) || null, trip, parcels: [] });
      }
      groups.get(key).parcels.push(p);
    }
  }

  const carrying = [...groups.values()]
    .map(g => ({
      ...g,
      usedWeight: g.parcels.reduce((s, p) => s + (Number(p.weight) || 0), 0),
      availableWeight: g.trip?.availableWeight ?? null,
    }))
    .sort((a, b) => firstDate(a.trip) - firstDate(b.trip));

  const when = (p) => new Date(p.acceptedAt || p.createdAt || 0).getTime();
  sending.sort((a, b) => when(b) - when(a));

  return { carrying, sending, count: sending.length + carrying.reduce((n, g) => n + g.parcels.length, 0) };
}

module.exports = { ACTIVE_STATUSES, buildActiveView };
