const test = require('node:test');
const assert = require('node:assert');
const { cityKey } = require('../src/utils/cityKey');
const { keyPrefix, pageParams, matchScore } = require('../src/utils/search');
const { cached, clearCache } = require('../src/utils/ttlCache');

test('cityKey: spellings of one place share a key', () => {
  for (const v of ['Delhi', ' delhi ', 'New Delhi', 'DELHI Junction']) assert.equal(cityKey(v), 'delhi');
  assert.equal(cityKey('Bangalore'), cityKey('Bengaluru'));
  assert.equal(cityKey('Navi Mumbai'), 'navi mumbai');
  assert.notEqual(cityKey('Navi Mumbai'), cityKey('Mumbai'));
  assert.equal(cityKey(null), '');
});

test('keyPrefix: typed prefixes match, regex characters are literal', () => {
  const q = keyPrefix('Del');
  assert.ok(new RegExp(q.$regex).test('delhi'));
  assert.ok(!new RegExp(q.$regex).test('madurai'));
  assert.equal(keyPrefix('.*'), null, 'punctuation-only input matches nothing');
  assert.ok(!new RegExp(keyPrefix('a.b').$regex).test('axb'));
  assert.equal(keyPrefix('   '), null);
});

test('pageParams: bounded', () => {
  assert.deepEqual(pageParams({}), { page: 1, size: 30, skip: 0 });
  assert.equal(pageParams({ page: '3' }).skip, 60);
  assert.equal(pageParams({ page: '-5' }).page, 1);
  assert.equal(pageParams({ page: '99999' }).page, 50);
});

test('matchScore: sooner, verified, rated trips outrank others and fit the deadline', () => {
  const now = new Date('2026-06-01T10:00:00Z');
  const day = (n) => new Date(now.getTime() + n * 86400000);
  const parcel = { weight: 2 };
  const good = { dates: [day(1)], userId: { kycStatus: 'verified', rating: 5, totalRatings: 4, tripsCompleted: 3 } };
  const weak = { dates: [day(15)], userId: { kycStatus: 'none', totalRatings: 0 } };
  assert.ok(matchScore({ trip: good, parcel, remaining: 5, now }) > matchScore({ trip: weak, parcel, remaining: 5, now }));
  const deadline = { weight: 2, neededBy: day(3) };
  assert.ok(matchScore({ trip: good, parcel: deadline, remaining: 5, now }) > matchScore({ trip: weak, parcel: deadline, remaining: 5, now }));
  const s = matchScore({ trip: good, parcel, remaining: 500, now });
  assert.ok(s >= 0 && s <= 100);
});

test('ttlCache: shares one computation, caches, never keeps a failure', async () => {
  clearCache();
  let calls = 0;
  const slow = async () => { calls++; await new Promise(r => setTimeout(r, 10)); return { n: calls }; };
  const [a, b] = await Promise.all([cached('k', 1000, slow), cached('k', 1000, slow)]);
  assert.equal(calls, 1);
  assert.equal(a, b);
  assert.equal((await cached('k', 1000, slow)).n, 1);
  await assert.rejects(cached('bad', 1000, async () => { throw new Error('x'); }));
  assert.equal(await cached('bad', 1000, async () => 'ok'), 'ok');
});
