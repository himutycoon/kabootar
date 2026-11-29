const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { stub, load, dep, serve, ROOT } = require('./helpers');

process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_PHONES = '+919680739559, +911111111111';
process.env.ADMIN_EMAILS = 'Owner@Example.com';

let decoded;
const users = new Map();
const fa = require.resolve(path.join(ROOT, 'node_modules/firebase-admin'));
require.cache[fa] = { id: fa, filename: fa, loaded: true, exports: { apps: [1], auth: () => ({ verifyIdToken: async () => decoded }) } };
stub('src/models/User.js', {
  findOne: async ({ firebaseUid }) => users.get(firebaseUid) || null,
  exists: async () => null,
  create: async (d) => { const u = { _id: 'u' + users.size, role: 'user', isProfileComplete: true, ...d }; users.set(d.firebaseUid, u); return u; },
  updateOne: async (q, u) => { for (const x of users.values()) if (x._id === q._id) Object.assign(x, u); },
  findByIdAndUpdate: async (id, u) => { for (const x of users.values()) if (x._id === id) Object.assign(x, u); },
});
stub('src/utils/safeUrl.js', { isTrustedImageUrl: () => true });
stub('src/middleware/auth.js', { protect: (_q, _s, n) => n() });
stub('src/utils/upload.js', { upload: { single: () => (_q, _s, n) => n() }, storeUpload: async () => '' });

const app = dep('express')();
app.use(dep('express').json());
app.use('/auth', load('src/routes/auth.js'));

test('only a Firebase-verified phone or email on the allowlist becomes admin', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const login = async (d) => {
    decoded = d;
    const r = await fetch(srv.url + '/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'x', name: 'N' }) });
    return (await r.json()).user;
  };
  assert.equal((await login({ uid: 'a', phone_number: '+919680739559' })).role, 'admin', 'listed phone');
  assert.equal((await login({ uid: 'b', phone_number: '+912222222222' })).role, 'user', 'unlisted phone');
  assert.equal((await login({ uid: 'c', email: 'owner@example.com', email_verified: true })).role, 'admin', 'listed email, any letter case');
  assert.equal((await login({ uid: 'd', email: 'owner@example.com', email_verified: false })).role, 'user', 'unverified email is ignored');
  assert.equal((await login({ uid: 'e', email: 'someone@else.com', email_verified: true })).role, 'user', 'unlisted email');
  const again = await login({ uid: 'b', phone_number: '+912222222222' });
  assert.equal(again.role, 'user', 'staying a normal user on later sign-ins');
});

test('the admin list tolerates the ways people write phone numbers', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const login = async (phone) => {
    decoded = { uid: 'fmt-' + Math.random(), phone_number: phone };
    const r = await fetch(srv.url + '/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken: 'x', name: 'N' }) });
    return (await r.json()).user.role;
  };
  const original = process.env.ADMIN_PHONES;
  try {
    for (const written of ['9680739559', '+91 96807 39559', '"+919680739559"', ' +91-9680739559 ', '+911111111111; +919680739559', '+911111111111\n+919680739559']) {
      process.env.ADMIN_PHONES = written;
      assert.equal(await login('+919680739559'), 'admin', `written as: ${JSON.stringify(written)}`);
    }
    process.env.ADMIN_PHONES = '9680739550'; // one digit different
    assert.equal(await login('+919680739559'), 'user', 'a different number never matches');
    process.env.ADMIN_PHONES = '';
    assert.equal(await login('+919680739559'), 'user', 'an empty list grants nothing');
  } finally { process.env.ADMIN_PHONES = original; }
});
