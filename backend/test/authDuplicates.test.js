const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { stub, load, dep, serve, ROOT } = require('./helpers');

process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_PHONES = '';
process.env.ADMIN_EMAILS = '';

let decoded;
let tokenError = null;
const db = [];
const match = (u, q) => Object.entries(q).every(([k, v]) => (v && v.$ne !== undefined ? u[k] !== v.$ne : u[k] === v));
const fa = require.resolve(path.join(ROOT, 'node_modules/firebase-admin'));
require.cache[fa] = { id: fa, filename: fa, loaded: true, exports: { apps: [1], auth: () => ({ verifyIdToken: async () => { if (tokenError) throw tokenError; return decoded; } }) } };
stub('src/models/User.js', {
  findOne: async (q) => db.find(u => match(u, q)) || null,
  exists: async (q) => (db.find(u => match(u, q)) ? { _id: 1 } : null),
  create: async (d) => {
    const dup = db.find(u => u.phone === d.phone);
    if (dup) throw Object.assign(new Error('E11000'), { code: 11000, keyPattern: { phone: 1 } });
    const u = { _id: 'u' + db.length, role: 'user', isProfileComplete: true, ...d };
    db.push(u);
    return u;
  },
  updateOne: async (q, u) => { Object.assign(db.find(x => match(x, q)), u); },
  findByIdAndUpdate: async (id, u) => { Object.assign(db.find(x => x._id === id), u); },
});
stub('src/utils/safeUrl.js', { isTrustedImageUrl: () => true });
stub('src/middleware/auth.js', { protect: (_q, _s, n) => n() });
stub('src/utils/upload.js', { upload: { single: () => (_q, _s, n) => n() }, storeUpload: async () => '' });

const app = dep('express')();
app.use(dep('express').json());
app.use('/auth', load('src/routes/auth.js'));

test('sign-in reconnects an existing phone, and refuses duplicate emails with a clear message', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const post = async (d, name = 'Asha') => {
    decoded = d;
    const r = await fetch(srv.url + '/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'x', name }) });
    return { status: r.status, body: await r.json() };
  };

  const first = await post({ uid: 'old-uid', phone_number: '+919999911111' });
  assert.equal(first.status, 200);

  // Same verified phone, new Firebase id: same account, not a crash and not a second account
  const again = await post({ uid: 'new-uid', phone_number: '+919999911111' });
  assert.equal(again.status, 200);
  assert.equal(again.body.user._id, first.body.user._id);
  assert.equal(db.length, 1);
  assert.equal(db[0].firebaseUid, 'new-uid');

  // A Google sign-up whose verified email is already taken is told so
  await post({ uid: 'g1', email: 'a@x.com', email_verified: true });
  const dupEmail = await post({ uid: 'g2', email: 'A@x.com', email_verified: true });
  assert.equal(dupEmail.status, 409);
  assert.match(dupEmail.body.message, /email is already registered/i);

  // Empty or over-long names are rejected for new accounts
  assert.equal((await post({ uid: 'n1', phone_number: '+919999922222' }, '   ')).status, 400);
  assert.equal((await post({ uid: 'n2', phone_number: '+919999933333' }, 'x'.repeat(61))).status, 400);
});

test('an expired Firebase token is a 401 with a plain message; other failures are 500 without internals', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const call = async () => {
    const r = await fetch(srv.url + '/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'x', name: 'A' }) });
    return { status: r.status, body: await r.json() };
  };
  tokenError = Object.assign(new Error('Firebase ID token has expired'), { code: 'auth/id-token-expired' });
  let r = await call();
  assert.equal(r.status, 401);
  assert.match(r.body.message, /expired/i);
  tokenError = new Error('mongo exploded at host-secret');
  r = await call();
  assert.equal(r.status, 500);
  assert.ok(!JSON.stringify(r.body).includes('host-secret'));
  tokenError = null;
});
