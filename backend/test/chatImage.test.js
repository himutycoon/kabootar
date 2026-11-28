const test = require('node:test');
const assert = require('node:assert');
const { stub, load, dep, serve } = require('./helpers');

const created = [];
const pushes = [];
let blocked = false;
stub('src/models/Message.js', { create: async (d) => { const m = { _id: 'm' + created.length, timestamp: new Date(), ...d }; created.push(m); return m; } });
stub('src/models/User.js', {});
stub('src/utils/blocks.js', { isBlockedBetween: async () => blocked });
stub('src/middleware/auth.js', { protect: (req, _res, next) => { req.user = { _id: 'me', name: 'Me' }; next(); } });
stub('src/utils/notifications.js', { sendPush: async (u, p) => { pushes.push({ u, ...p }); } });
stub('src/utils/offers.js', {});
// Stand-in for multer: treats a header as "a file was attached"
stub('src/utils/upload.js', {
  upload: { single: () => (req, _res, next) => { if (req.headers['x-file']) req.file = { buffer: Buffer.from('x'), originalname: 'a.jpg', mimetype: 'image/jpeg' }; next(); } },
  storeUpload: async (_f, folder) => `https://firebasestorage.googleapis.com/v0/b/b/o/${encodeURIComponent(folder + '/a.jpg')}?alt=media&token=t`,
});

const express = dep('express');
const app = express();
const emitted = [];
app.use((req, _res, next) => { req.io = { to: (room) => ({ emit: (ev, p) => emitted.push({ room, ev, p }) }) }; next(); });
app.use('/chat', load('src/routes/chat.js'));

test('a photo is stored on our storage and sent as a chat message', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const send = (to, headers = {}) => fetch(`${srv.url}/chat/${to}/image`, { method: 'POST', headers });

  assert.equal((await send('you')).status, 400, 'no file');
  assert.equal((await send('me', { 'x-file': '1' })).status, 400, 'not to yourself');
  blocked = true;
  assert.equal((await send('you', { 'x-file': '1' })).status, 403, 'blocked users');
  blocked = false;

  const res = await send('you', { 'x-file': '1' });
  assert.equal(res.status, 201);
  const { message } = await res.json();
  assert.equal(message.type, 'image');
  assert.match(message.imageUrl, /^https:\/\/firebasestorage\.googleapis\.com\//);
  assert.ok(emitted.some(e => e.ev === 'receive_message' && e.room === 'you'), 'delivered to the receiver live');
  assert.equal(pushes[0].u, 'you');
});
