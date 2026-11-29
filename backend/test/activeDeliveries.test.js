const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./helpers');
const { buildActiveView, ACTIVE_STATUSES } = load('src/utils/activeDeliveries.js');

const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const trip = (id, n, avail = 10) => ({ _id: id, fromCity: 'Delhi', toCity: 'Patna', dates: [day(n)], availableWeight: avail });
const parcel = (id, status, sender, traveller, t, weight = 2) => ({
  _id: id, status, weight, userId: { _id: sender }, travelerId: traveller ? { _id: traveller } : null, tripId: t, acceptedAt: day(-1),
});

test('only orders underway appear, split into carrying and sending', () => {
  const t1 = trip('t1', 3);
  const parcels = [
    parcel('a', 'accepted', 'other', 'me', t1),
    parcel('b', 'picked', 'me', 'x', trip('t9', 1)),
    parcel('c', 'open', 'me', null, null),            // not agreed yet
    parcel('d', 'completed', 'me', 'x', t1),          // finished
    parcel('e', 'cancelled', 'other', 'me', t1),      // called off
  ];
  const v = buildActiveView(parcels, 'me');
  assert.deepEqual(v.sending.map(p => p._id), ['b']);
  assert.equal(v.carrying.length, 1);
  assert.deepEqual(v.carrying[0].parcels.map(p => p._id), ['a']);
  assert.equal(v.count, 2);
  assert.ok(ACTIVE_STATUSES.includes('delivered') && !ACTIVE_STATUSES.includes('completed'));
});

test('parcels carried on the same trip are grouped with the space they use', () => {
  const t1 = trip('t1', 5, 8), t2 = trip('t2', 2, 5);
  const v = buildActiveView([
    parcel('a', 'accepted', 's1', 'me', t1, 3),
    parcel('b', 'in_transit', 's2', 'me', t1, 2.5),
    parcel('c', 'accepted', 's3', 'me', t2, 1),
  ], 'me');
  assert.equal(v.carrying.length, 2);
  assert.equal(v.carrying[0].tripId, 't2', 'soonest trip first');
  const g = v.carrying.find(x => x.tripId === 't1');
  assert.deepEqual([g.parcels.length, g.usedWeight, g.availableWeight], [2, 5.5, 8]);
});

test('nothing active gives an empty view, and a missing trip does not crash', () => {
  assert.deepEqual(buildActiveView([], 'me'), { carrying: [], sending: [], count: 0 });
  const v = buildActiveView([parcel('a', 'accepted', 's', 'me', null)], 'me');
  assert.equal(v.carrying[0].trip, null);
  assert.equal(v.carrying[0].availableWeight, null);
});
