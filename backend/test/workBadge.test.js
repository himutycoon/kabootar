const test = require('node:test');
const assert = require('node:assert');
const { stub, load, dep, serve } = require('./helpers');

process.env.JWT_SECRET = 'test';
const sent = [];
let ready = true;
const me = { _id: 'u1', name: 'Asha Verma', work: undefined, workPending: undefined, markModified() {}, async save() { return this; } };
stub('src/models/User.js', {
  findById: () => ({ select: async () => me }),
  updateOne: async (_q, u) => { if (u.$unset) { me.work = undefined; me.workPending = undefined; } },
});
stub('src/utils/mailer.js', { mailerReady: () => ready, sendMail: async (m) => { sent.push(m); } });
stub('src/middleware/auth.js', { protect: (req, _res, next) => { req.user = me; next(); } });

const app = dep('express')();
app.use(dep('express').json());
app.use('/wb', load('src/routes/workBadge.js'));

test('workplace badge: personal emails rejected, code verified, only the org is public', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const call = async (method, path, body) => {
    const r = await fetch(srv.url + '/wb' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json() };
  };

  ready = false;
  assert.equal((await call('POST', '/send', { email: 'asha@infosys.com' })).status, 503, 'off until email is set up');
  assert.equal((await call('GET', '/')).body.enabled, false);
  ready = true;

  assert.equal((await call('POST', '/send', { email: 'asha@gmail.com' })).status, 400, 'personal address');
  assert.equal((await call('POST', '/send', { email: 'nope' })).status, 400);

  const ok = await call('POST', '/send', { email: 'Asha@Infosys.com' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.org, 'Infosys');
  assert.equal(sent[0].to, 'asha@infosys.com');
  const code = sent[0].text.match(/\b(\d{6})\b/)[1];
  assert.ok(!JSON.stringify(me.workPending).includes(code), 'the code is stored hashed');

  assert.equal((await call('POST', '/send', { email: 'asha@infosys.com' })).status, 429, 'resend waits a minute');
  const wrong = code === '111111' ? '222222' : '111111';
  assert.equal((await call('POST', '/verify', { code: wrong })).status, 400);

  const done = await call('POST', '/verify', { code });
  assert.equal(done.status, 200);
  assert.deepEqual([done.body.badge.org, done.body.badge.kind], ['Infosys', 'work']);
  assert.ok(!('email' in done.body.badge), 'the email address is never returned');

  assert.equal((await call('DELETE', '/')).status, 200);
  assert.equal(me.work, undefined);
});
