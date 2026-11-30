const test = require('node:test');
const assert = require('node:assert');
const { stub, load, dep, serve } = require('./helpers');

// ── shared in-memory data ──
const trips = new Map();
const parcels = new Map();
const messages = [];
const notified = [];
let committed = 0;
const doc = (o) => ({ ...o, save: async function () { return this; } });

stub('src/models/Trip.js', { findById: async (id) => trips.get(id) || null });
stub('src/models/Parcel.js', { findById: async (id) => parcels.get(id) || null, find: () => ({ select: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }) }) });
stub('src/models/Message.js', {
  exists: async (q) => messages.some(m => m.senderId === q.senderId && m.parcelId === q.parcelId && m.offerStatus === 'pending'),
  create: async (d) => { const m = { _id: 'm' + messages.length, timestamp: new Date(), ...d }; messages.push(m); return m; },
});
stub('src/models/User.js', {});
stub('src/utils/blocks.js', { isBlockedBetween: async (a, b) => b === 'blockedTraveller', hiddenUserIds: async () => [] });
stub('src/utils/tripCapacity.js', { getCommittedWeight: async () => committed, getCommittedWeightMany: async () => new Map() });
stub('src/utils/notifications.js', { notify: async (u, n) => { notified.push({ u, ...n }); }, sendPush: async () => {}, sendToTopic: () => {}, cityTopic: () => '', routeTopic: () => '' });
stub('src/utils/offers.js', {});
stub('src/utils/upload.js', { upload: { single: () => (_q, _s, n) => n(), array: () => (_q, _s, n) => n() }, storeUpload: async () => '' });
stub('src/middleware/auth.js', {
  protect: (req, _res, next) => { req.user = { _id: req.headers['x-user'], name: 'Asha Verma' }; next(); },
  optionalAuth: (_q, _s, n) => n(),
});

const express = dep('express');
const app = express();
app.use(express.json());
app.use((req, _res, next) => { req.io = { to: () => ({ emit: () => {} }) }; next(); });
app.use('/chat', load('src/routes/chat.js'));
app.use('/parcels', load('src/routes/parcels.js'));
const { rangeFromRates } = load('src/utils/smartMatch.js');

const call = async (srv, method, url, user, body) => {
  const r = await fetch(srv.url + url, { method, headers: { 'content-type': 'application/json', 'x-user': user }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};

test('price range comes from per-kg rates, scaled by weight and rounded', () => {
  assert.equal(rangeFromRates([], 2), null);
  const r = rangeFromRates([100, 120, 150, 200], 2);
  assert.ok(r.low <= r.typical && r.typical <= r.high);
  assert.equal(r.typical % 10, 0);
  assert.equal(rangeFromRates([100], 2).typical, 200);
});

test('booking request: checks route, space, ownership and duplicates, then sends an offer', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  trips.set('t1', { _id: 't1', userId: 'trav', status: 'active', fromCity: 'New Delhi', toCity: 'Patna', availableWeight: 5 });
  trips.set('tb', { _id: 'tb', userId: 'blockedTraveller', status: 'active', fromCity: 'Delhi', toCity: 'Patna', availableWeight: 5 });
  parcels.set('p1', { _id: 'p1', userId: 'sender', status: 'open', fromCity: 'Delhi', toCity: 'Patna', weight: 2, itemType: 'documents', description: 'Files' });
  parcels.set('p2', { _id: 'p2', userId: 'sender', status: 'open', fromCity: 'Delhi', toCity: 'Pune', weight: 2, itemType: 'documents', description: 'x' });

  assert.equal((await call(srv, 'POST', '/chat/request-trip/t1', 'sender', { parcelId: 'p1', amount: 0 })).status, 400, 'price required');
  assert.equal((await call(srv, 'POST', '/chat/request-trip/t1', 'trav', { parcelId: 'p1', amount: 300 })).status, 400, 'own trip');
  assert.equal((await call(srv, 'POST', '/chat/request-trip/t1', 'other', { parcelId: 'p1', amount: 300 })).status, 404, 'not your parcel');
  assert.equal((await call(srv, 'POST', '/chat/request-trip/tb', 'sender', { parcelId: 'p1', amount: 300 })).status, 403, 'blocked');
  const wrongRoute = await call(srv, 'POST', '/chat/request-trip/t1', 'sender', { parcelId: 'p2', amount: 300 });
  assert.equal(wrongRoute.status, 400);
  assert.match(wrongRoute.body.message, /Pune/);
  committed = 4;
  assert.match((await call(srv, 'POST', '/chat/request-trip/t1', 'sender', { parcelId: 'p1', amount: 300 })).body.message, /space left/);
  committed = 0;

  const ok = await call(srv, 'POST', '/chat/request-trip/t1', 'sender', { parcelId: 'p1', amount: 300 });
  assert.equal(ok.status, 201, '"New Delhi" trip matches a "Delhi" parcel');
  assert.equal(messages[0].type, 'offer');
  assert.equal(messages[0].amount, 300);
  assert.equal(messages[0].receiverId, 'trav');
  assert.ok(notified.some(n => n.u === 'trav' && n.data.type === 'booking_request'));
  assert.equal((await call(srv, 'POST', '/chat/request-trip/t1', 'sender', { parcelId: 'p1', amount: 300 })).status, 409, 'no duplicates');
});

test('trip status: only the traveller, only after pickup, only forward', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  parcels.set('p9', doc({ _id: 'p9', userId: 'sender', travelerId: 'trav', status: 'accepted', fromCity: 'Delhi', toCity: 'Patna', tracking: [] }));
  const post = (user, stage) => call(srv, 'POST', '/parcels/p9/tracking', user, { stage });

  assert.equal((await post('trav', 'departed')).status, 400, 'not picked up yet');
  parcels.get('p9').status = 'picked';
  assert.equal((await post('sender', 'departed')).status, 403, 'sender cannot');
  assert.equal((await post('trav', 'teleported')).status, 400, 'unknown stage');
  assert.equal((await post('trav', 'departed')).status, 200);
  assert.ok(notified.some(n => n.u === 'sender' && n.data.stage === 'departed'));
  assert.equal((await post('trav', 'departed')).status, 400, 'no repeats');
  assert.equal((await post('trav', 'out_for_delivery')).status, 200, 'may skip ahead');
  assert.equal((await post('trav', 'reached')).status, 400, 'no going back');
});
