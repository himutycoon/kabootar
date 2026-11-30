const test = require('node:test');
const assert = require('node:assert');
const { stub, load, dep, serve } = require('./helpers');

delete process.env.ANTHROPIC_API_KEY; // the free engine only; no network calls in tests

const logged = [];
const searches = [];
stub('src/models/AssistantQuestion.js', {
  create: async (d) => { const q = { _id: 'q' + logged.length, ...d, save: async () => {} }; logged.push(q); return q; },
  findById: async (id) => logged.find(q => q._id === id) || null,
  countDocuments: async () => 0,
});
stub('src/models/AssistantAnswer.js', {
  find: () => ({ sort: () => ({ limit: () => ({ lean: async () => [{ _id: 'a1', title: 'Pet transport', keywords: ['pet', 'dog'], content: 'Kabutar does not carry pets.' }] }) }) }),
});
stub('src/utils/assistant/data.js', {
  searchTrips: async (q) => { searches.push(['trips', q]); return [{ kind: 'trip', id: 't1', from: 'Delhi', to: 'Patna', date: '2026-12-03', pricePerKg: 120 }]; },
  searchParcels: async (q) => { searches.push(['parcels', q]); return []; },
});
stub('src/middleware/auth.js', {
  optionalAuth: (req, _res, next) => { if (req.headers['x-user']) req.user = { _id: req.headers['x-user'], name: 'Asha' }; next(); },
  protect: (_q, _s, n) => n(),
});
stub('src/middleware/admin.js', { adminOnly: (_q, res) => res.status(403).json({}) });

const express = dep('express');
const app = express();
app.use(express.json());
app.use('/a', load('src/routes/assistant.js'));
const { answerLocally } = load('src/utils/assistant/local.js');

test('free engine: picks the right answer and recognises route searches', () => {
  assert.equal(answerLocally('how does the pickup code work?').source, 'pickup-code');
  assert.equal(answerLocally('can I send liquids').source, 'prohibited');
  assert.equal(answerLocally('how to delete my account').source, 'account');
  assert.deepEqual(answerLocally('trips from new delhi to patna').search, { kind: 'trips', from: 'new delhi', to: 'patna', date: undefined });
  assert.equal(answerLocally('how to send parcel from delhi to patna').search.kind, 'trips', 'a sender wants travellers');
  assert.equal(answerLocally('delhi se patna parcel').search.kind, 'parcels');
  assert.equal(answerLocally('what is the weather in goa').unsure, true);
});

test('chat route: answers, searches, logs, falls back honestly and takes feedback', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const ask = async (messages, user) => {
    const r = await fetch(srv.url + '/a/chat', { method: 'POST', headers: { 'content-type': 'application/json', ...(user ? { 'x-user': user } : {}) }, body: JSON.stringify({ messages, page: 'home' }) });
    return { status: r.status, body: await r.json() };
  };

  assert.equal((await ask([])).status, 400);
  assert.equal((await ask([{ role: 'assistant', content: 'hello' }])).status, 400, 'must end with the person');

  const faq = await ask([{ role: 'user', content: 'How do I get my ID verified?' }]);
  assert.equal(faq.status, 200);
  assert.match(faq.body.reply, /Identity verification/);
  assert.equal(faq.body.unsure, false);

  const route = await ask([{ role: 'user', content: 'any trips from Delhi to Patna?' }], 'u1');
  assert.equal(route.body.cards.length, 1);
  assert.match(route.body.reply, /1 upcoming trip from Delhi to Patna/);
  assert.deepEqual(searches[0], ['trips', { from: 'delhi', to: 'patna', date: undefined }]);

  const taught = await ask([{ role: 'user', content: 'can I send my pet dog?' }]);
  assert.match(taught.body.reply, /does not carry pets/, 'admin-taught answers are used');

  const unknown = await ask([{ role: 'user', content: 'what is the weather in goa' }]);
  assert.equal(unknown.body.unsure, true);
  assert.match(unknown.body.reply, /passed your question/);
  assert.equal(logged[logged.length - 1].answered, false, 'unanswered questions reach the admin inbox');

  const link = await ask([{ role: 'user', content: 'how do referrals work' }]);
  assert.ok(!/https?:\/\//.test(link.body.reply));

  const fb = (id, user, helpful = true) => fetch(srv.url + '/a/feedback', { method: 'POST', headers: { 'content-type': 'application/json', ...(user ? { 'x-user': user } : {}) }, body: JSON.stringify({ id, helpful }) });
  assert.equal((await fb(route.body.id, 'someone-else')).status, 403, "only the asker rates a signed-in answer");
  assert.equal((await fb(route.body.id, 'u1', false)).status, 200);
  assert.equal(logged.find(q => q._id === route.body.id).helpful, false);
});

test('guests: after 3 questions Kabu asks them to log in', async (t) => {
  const srv = await serve(app);
  t.after(srv.close);
  const turns = (n) => Array.from({ length: n * 2 - 1 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: i % 2 ? 'ok' : 'how do pickup codes work' }));
  const ask = async (messages, user) => (await (await fetch(srv.url + '/a/chat', { method: 'POST', headers: { 'content-type': 'application/json', ...(user ? { 'x-user': user } : {}) }, body: JSON.stringify({ messages }) })).json());
  assert.equal((await ask(turns(2))).loginNudge, false);
  assert.equal((await ask(turns(3))).loginNudge, true, 'third question shows the login card');
  const fourth = await ask(turns(4));
  assert.equal(fourth.loginNudge, true);
  assert.match(fourth.reply, /pickup code/i, 'guests still get the free answer');
  assert.equal((await ask(turns(5), 'u9')).loginNudge, false, 'signed-in people are never nudged');
});

test('AI reply clean-up: unknown tag flags the question and cards are de-duplicated', () => {
  const { finish } = load('src/utils/assistant/ai.js');
  const out = finish('Not sure about that. [[unknown]]', [{ id: 'a' }, { id: 'a' }, { id: 'b' }]);
  assert.equal(out.unsure, true);
  assert.equal(out.reply, 'Not sure about that.');
  assert.equal(out.cards.length, 2);
  assert.equal(finish('', []).unsure, true);
});
