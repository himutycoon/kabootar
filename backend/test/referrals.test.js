const test = require('node:test');
const assert = require('node:assert');
const { stub, load } = require('./helpers');

const DAY = 24 * 60 * 60 * 1000;
const ledger = [];
const balances = new Map();
const notified = [];
stub('src/models/User.js', { updateOne: async (q, u) => { if (u.$inc) balances.set(String(q._id), (balances.get(String(q._id)) || 0) + u.$inc.points); } });
stub('src/models/Referral.js', {});
stub('src/models/Parcel.js', {});
stub('src/models/PointsLedger.js', {
  create: async (d) => {
    if (ledger.some(l => l.idempotencyKey === d.idempotencyKey)) { const e = new Error('dup'); e.code = 11000; throw e; }
    ledger.push(d);
  },
});
stub('src/utils/notifications.js', { notify: async (u, n) => { notified.push({ u, ...n }); } });
const R = load('src/utils/referrals.js');

const day = (n) => new Date(Date.now() + n * DAY);
const referrer = { _id: 'r1', name: 'Asha Verma', referralCode: 'KB-ABCDEF' };
const newUser = { _id: 'u1', name: 'Ravi', createdAt: day(-1), isPhoneVerified: true };

test('codes look like KB- plus six unambiguous characters, and normalise from what people type', () => {
  for (let i = 0; i < 200; i++) assert.match(R.randomCode(), /^KB-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(R.normaliseCode(' kb-abcdef '), 'ABCDEF');
  assert.equal(R.normaliseCode('KBABCDEF'), 'ABCDEF');
  assert.equal(R.normaliseCode('KB-KBABCD'), 'KBABCD', 'a code whose characters start with KB survives');
  for (const bad of ['', null, 'ABCDEF', 'KB-123', 'KB-ABCDEFG', 'XX-ABCDEF']) assert.equal(R.normaliseCode(bad), '', String(bad));
});

test('who may use a code: new accounts only, once, never their own', () => {
  const ok = R.checkApply({ user: newUser, referrer, existing: null });
  assert.equal(ok.ok, true);
  assert.equal(R.checkApply({ user: newUser, referrer: null, existing: null }).reason, 'unknown_code');
  assert.equal(R.checkApply({ user: referrer, referrer, existing: null }).reason, 'self');
  assert.equal(R.checkApply({ user: { ...newUser, referredBy: 'x' }, referrer, existing: null }).reason, 'already_referred');
  assert.equal(R.checkApply({ user: newUser, referrer, existing: { _id: 'e' } }).reason, 'already_referred');
  assert.equal(R.checkApply({ user: { ...newUser, createdAt: day(-30) }, referrer, existing: null }).reason, 'not_new_account');
  assert.equal(R.checkApply({ user: newUser, referrer: { ...referrer, banned: true }, existing: null }).reason, 'referrer_unavailable');
});

test('a referral qualifies only on the new person\'s first completed delivery with someone else', () => {
  const base = { referral: { status: 'pending', createdAt: day(-5), referrerId: 'r1' }, referee: { isPhoneVerified: true }, counterpartyId: 'x9', completedCount: 1, qualifiedLast30d: 0 };
  assert.equal(R.checkQualify(base).ok, true);
  assert.equal(R.checkQualify({ ...base, completedCount: 2 }).reason, 'not_first_delivery');
  assert.equal(R.checkQualify({ ...base, referee: { isPhoneVerified: false } }).reason, 'phone_not_verified');
  const self = R.checkQualify({ ...base, counterpartyId: 'r1' });
  assert.deepEqual([self.ok, self.reason, self.final], [false, 'delivery_with_referrer', true]);
  const capped = R.checkQualify({ ...base, qualifiedLast30d: 20 });
  assert.deepEqual([capped.reason, capped.final], ['referrer_monthly_cap', true]);
  const old = R.checkQualify({ ...base, referral: { ...base.referral, createdAt: day(-91) } });
  assert.deepEqual([old.reason, old.final], ['expired', true]);
  assert.equal(R.checkQualify({ ...base, referral: { ...base.referral, status: 'qualified' } }).ok, false);
});

test('points are added once per award, however many times it is attempted', async () => {
  const give = () => R.awardPoints({ userId: 'r1', delta: 100, reason: 'referral_referrer', key: 'referral:abc:referrer' });
  assert.equal(await give(), true);
  assert.equal(await give(), false, 'the same award is ignored');
  assert.equal(await give(), false);
  assert.equal(ledger.filter(l => l.idempotencyKey === 'referral:abc:referrer').length, 1);
  assert.equal(balances.get('r1'), 100);
  assert.equal(await R.awardPoints({ userId: 'r1', delta: -100, reason: 'reversal', key: 'reverse:xyz' }), true);
  assert.equal(balances.get('r1'), 0, 'a reversal takes points back');
});

test('first names only are shared between the two people', () => {
  assert.equal(R.firstName({ name: 'Asha Verma' }), 'Asha');
  assert.equal(R.firstName({ name: '  ' }), 'A friend');
  assert.equal(R.firstName(null), 'A friend');
});
