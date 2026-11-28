const test = require('node:test');
const assert = require('node:assert');
const { stub, load } = require('./helpers');

const S = 'sender1', T = 'trav1', X = 'other1';
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
let parcel, trips, messages, committed = 0;
const notified = [];
stub('src/models/Parcel.js', { findById: async (id) => (parcel && String(parcel._id) === String(id) ? parcel : null) });
stub('src/models/Trip.js', { find: async (q) => trips.filter(t => t.userId === q.userId && t.status === q.status) });
stub('src/models/Message.js', { updateMany: async (q, u) => { messages.filter(m => m.parcelId === q.parcelId && m.offerStatus === q.offerStatus && (!q._id || m._id !== q._id.$ne)).forEach(m => Object.assign(m, u)); } });
stub('src/utils/tripCapacity.js', { getCommittedWeight: async () => committed });
stub('src/utils/notifications.js', { notify: async (u, n) => { notified.push({ u, ...n }); } });
const { validateOfferParcel, acceptOffer, declineOffer, cancelDeal } = load('src/utils/offers.js');

const freshParcel = () => ({ _id: 'p1', userId: S, travelerId: null, status: 'open', weight: 2, fromCity: 'Delhi', toCity: 'Patna', async save() { return this; } });
const offer = (from, to, amount = 300) => ({ _id: 'm1', type: 'offer', senderId: from, receiverId: to, parcelId: 'p1', amount, offerStatus: 'pending', async save() { return this; } });
const io = { to: () => ({ emit: () => {} }) };

test.beforeEach(() => {
  parcel = freshParcel(); committed = 0; notified.length = 0;
  trips = [{ _id: 't1', userId: T, status: 'active', fromCity: 'delhi', toCity: 'PATNA', availableWeight: 5, dates: [day(2)] }];
  messages = [];
});

test('an offer must be about a parcel that belongs to one of the two people', async () => {
  assert.equal((await validateOfferParcel('p1', S, T, 300)).parcel._id, 'p1');
  assert.equal((await validateOfferParcel('p1', T, S, 300)).parcel._id, 'p1');
  assert.ok((await validateOfferParcel('p1', T, X, 300)).error, 'a stranger cannot be offered this parcel');
  assert.ok((await validateOfferParcel('p1', S, T, 0)).error, 'amount must be positive');
  parcel.status = 'picked';
  assert.ok((await validateOfferParcel('p1', S, T, 300)).error, 'finished parcels cannot be re-priced');
  assert.equal((await validateOfferParcel(null, S, T, 300)).parcel, null, 'older app offers without a parcel still go through');
});

test("traveller accepts the sender's offer: parcel is assigned and priced", async () => {
  const msg = offer(S, T, 350);
  const r = await acceptOffer(msg, { _id: T, name: 'Trav' }, io);
  assert.equal(r.error, undefined);
  assert.deepEqual([parcel.status, String(parcel.travelerId), parcel.tripId, parcel.offeredPrice], ['accepted', T, 't1', 350]);
  assert.equal(msg.offerStatus, 'accepted');
  assert.equal(notified[0].u, S, 'the sender is told');
});

test("sender accepts the traveller's offer: parcel goes to that traveller", async () => {
  const msg = offer(T, S, 280);
  const r = await acceptOffer(msg, { _id: S, name: 'Sender' }, io);
  assert.equal(r.error, undefined);
  assert.deepEqual([parcel.status, String(parcel.travelerId), parcel.offeredPrice], ['accepted', T, 280]);
  assert.equal(notified[0].u, T);
});

test('guards: only the receiver answers, once, and the traveller needs a trip with room', async () => {
  assert.equal((await acceptOffer(offer(S, T), { _id: X, name: 'X' }, io)).status, 403, 'third person');
  assert.equal((await acceptOffer(offer(S, T), { _id: S, name: 'S' }, io)).status, 403, 'the offerer cannot accept their own offer');
  const done = offer(S, T); done.offerStatus = 'accepted';
  assert.equal((await acceptOffer(done, { _id: T, name: 'T' }, io)).status, 400, 'already answered');

  trips = [];
  const noTrip = await acceptOffer(offer(S, T), { _id: T, name: 'T' }, io);
  assert.match(noTrip.error, /Post a trip/);
  assert.equal(parcel.status, 'open');

  trips = [{ _id: 't1', userId: T, status: 'active', fromCity: 'Delhi', toCity: 'Patna', availableWeight: 5, dates: [day(1)] }];
  committed = 4; // only 1 kg left, parcel is 2 kg
  assert.match((await acceptOffer(offer(S, T), { _id: T, name: 'T' }, io)).error, /room/);
});

test('accepting one offer declines the other pending ones; a price change before pickup is allowed', async () => {
  const a = offer(S, T, 300), b = { ...offer(S, T, 200), _id: 'm2' };
  messages = [a, b];
  await acceptOffer(a, { _id: T, name: 'T' }, io);
  assert.equal(b.offerStatus, 'declined');

  const renegotiate = { ...offer(T, S, 250), _id: 'm3' };
  const r = await acceptOffer(renegotiate, { _id: S, name: 'S' }, io);
  assert.equal(r.error, undefined);
  assert.equal(parcel.offeredPrice, 250);
  assert.equal(parcel.status, 'accepted');
});

test('declining marks the offer and tells the offerer', async () => {
  const msg = offer(S, T);
  const r = await declineOffer(msg, { _id: T, name: 'Trav' }, io);
  assert.equal(r.error, undefined);
  assert.equal(msg.offerStatus, 'declined');
  assert.equal(parcel.status, 'open');
  assert.equal(notified[0].u, S);
});

test('either person can cancel a deal before pickup; the parcel goes back to open', async () => {
  const msg = offer(S, T);
  messages = [msg];
  await acceptOffer(msg, { _id: T, name: 'Trav' }, io);
  parcel.pickupOtp = '123456'; parcel.pickupOtpExpiry = new Date(Date.now() + 60000);
  notified.length = 0;

  assert.equal((await cancelDeal(parcel, { _id: X, name: 'X' }, io)).status, 403, 'a stranger cannot cancel');
  const r = await cancelDeal(parcel, { _id: T, name: 'Trav' }, io);
  assert.equal(r.error, undefined);
  assert.deepEqual([parcel.status, parcel.travelerId, parcel.tripId, parcel.pickupOtp], ['open', null, null, null]);
  assert.equal(msg.offerStatus, 'cancelled');
  assert.equal(notified[0].u, S, 'the other person is told');
});

test('a deal cannot be cancelled once the parcel is picked up', async () => {
  parcel.status = 'picked'; parcel.travelerId = T;
  const r = await cancelDeal(parcel, { _id: S, name: 'S' }, io);
  assert.equal(r.status, 400);
  assert.equal(parcel.status, 'picked');
});
