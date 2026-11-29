const test = require('node:test');
const assert = require('node:assert');
const { stub, load, dep, serve } = require('./helpers');

let me;
const admins = [{ _id: 'a1' }, { _id: 'a2' }];
const sent = [];
stub('src/models/User.js', {
  findByIdAndUpdate: (_id, updates) => ({ select: async () => { me = { ...me, ...updates }; return me; } }),
  find: (q) => ({ select: () => ({ lean: async () => (q.role === 'admin' ? admins : []) }) }),
});
stub('src/middleware/auth.js', { protect: (req, _res, next) => { req.user = { _id: 'u1' }; next(); } });
stub('src/utils/safeUrl.js', { isTrustedImageUrl: (u) => typeof u === 'string' && u.startsWith('https://firebasestorage.googleapis.com/') });
stub('src/utils/notifications.js', { notify: async (id, n) => { sent.push({ id, ...n }); } });

const app = dep('express')();
app.use(dep('express').json());
app.use('/kyc', load('src/routes/kyc.js'));
const doc = 'https://firebasestorage.googleapis.com/v0/b/x/o/doc.jpg';
const selfie = 'https://firebasestorage.googleapis.com/v0/b/x/o/me.jpg';
const wait = () => new Promise(r => setTimeout(r, 40));

test('admins are alerted once both the ID and the selfie are in, whichever comes second', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const post = (path, body) => fetch(srv.url + '/kyc' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  // ID first, then selfie
  me = { name: 'Asha Verma', kycStatus: 'none' };
  await post('/upload', { documentUrl: doc }); await wait();
  assert.equal(sent.length, 0, 'ID alone does not alert yet');
  await post('/selfie', { selfieUrl: selfie }); await wait();
  assert.deepEqual(sent.map(s => s.id), ['a1', 'a2'], 'every admin is told');
  assert.equal(sent[0].type, 'admin_kyc');
  assert.match(sent[0].body, /Asha Verma/);

  // Selfie first, then ID
  sent.length = 0; me = { name: 'Ravi', kycStatus: 'none' };
  await post('/selfie', { selfieUrl: selfie }); await wait();
  assert.equal(sent.length, 0);
  await post('/upload', { documentUrl: doc }); await wait();
  assert.equal(sent.length, 2);

  // A rejected link changes nothing
  sent.length = 0;
  assert.equal((await post('/upload', { documentUrl: 'https://evil.example/x.jpg' })).status, 400);
  await wait();
  assert.equal(sent.length, 0);
});
