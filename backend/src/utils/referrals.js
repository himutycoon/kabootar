const crypto = require('crypto');
const User = require('../models/User');
const Referral = require('../models/Referral');
const PointsLedger = require('../models/PointsLedger');
const Parcel = require('../models/Parcel');
const { notify } = require('./notifications');

// Programme settings (points have no cash value; see the Terms)
const CONFIG = {
  referrerPoints: 100,        // to the person who shared their code
  refereePoints: 25,          // welcome points for the new person
  maxQualifiedPer30Days: 20,  // per referrer
  pendingExpiryDays: 90,      // a referral that never completes a delivery lapses
  newAccountWindowDays: 7,    // a code can only be used by an account this new
};
const DAY = 24 * 60 * 60 * 1000;

// No 0/O or 1/I/L, so a code read aloud or typed from a screenshot is not mistaken
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomCode = () => 'KB-' + Array.from({ length: 6 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
const normaliseCode = (raw) => {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 8 && s.startsWith('KB') ? s.slice(2) : ''; // the six characters after "KB-"
};
const formatCode = (core) => `KB-${core}`;
const firstName = (u) => String(u?.name || '').trim().split(/\s+/)[0] || 'A friend';

// ── Pure rules (tested without a database) ────────────────────────────────────

// May this user use this code right now? Same generic answer for every refusal, so the
// responses never reveal whether a code exists.
function checkApply({ user, referrer, existing, now = Date.now() }) {
  if (!referrer) return { ok: false, reason: 'unknown_code' };
  if (String(referrer._id) === String(user._id)) return { ok: false, reason: 'self' };
  if (user.referredBy || existing) return { ok: false, reason: 'already_referred' };
  if (referrer.banned || referrer.pendingDeletion) return { ok: false, reason: 'referrer_unavailable' };
  const age = now - new Date(user.createdAt || 0).getTime();
  if (!(age >= 0 && age <= CONFIG.newAccountWindowDays * DAY)) return { ok: false, reason: 'not_new_account' };
  return { ok: true };
}

// Has this referral earned its points? `completedCount` is how many completed deliveries the
// new person has (counting the one just finished); `counterpartyId` is who they delivered with.
function checkQualify({ referral, referee, counterpartyId, completedCount, qualifiedLast30d, now = Date.now() }) {
  if (!referral || referral.status !== 'pending') return { ok: false, reason: 'not_pending', final: false };
  if (now - new Date(referral.createdAt).getTime() > CONFIG.pendingExpiryDays * DAY) return { ok: false, reason: 'expired', final: true };
  if (!referee?.isPhoneVerified) return { ok: false, reason: 'phone_not_verified', final: false };
  if (completedCount !== 1) return { ok: false, reason: 'not_first_delivery', final: false };
  if (String(counterpartyId) === String(referral.referrerId)) return { ok: false, reason: 'delivery_with_referrer', final: true };
  if (qualifiedLast30d >= CONFIG.maxQualifiedPer30Days) return { ok: false, reason: 'referrer_monthly_cap', final: true };
  return { ok: true };
}

// ── Points ────────────────────────────────────────────────────────────────────

// Adds a ledger row and the cached balance together. A repeated idempotencyKey does nothing.
async function awardPoints({ userId, delta, reason, refId = null, key, note = '' }) {
  try {
    await PointsLedger.create({ userId, delta, reason, refId, idempotencyKey: key, note });
  } catch (err) {
    if (err?.code === 11000) return false; // already given
    throw err;
  }
  await User.updateOne({ _id: userId }, { $inc: { points: delta } });
  return true;
}

// ── Codes ─────────────────────────────────────────────────────────────────────

async function ensureReferralCode(user) {
  if (user.referralCode) return user.referralCode;
  for (let i = 0; i < 8; i++) {
    const code = randomCode();
    try {
      const r = await User.updateOne({ _id: user._id, referralCode: { $in: [null, ''] } }, { referralCode: code });
      if (r.modifiedCount === 0) { // someone else set it first
        const fresh = await User.findById(user._id).select('referralCode').lean();
        if (fresh?.referralCode) { user.referralCode = fresh.referralCode; return fresh.referralCode; }
      }
      user.referralCode = code;
      return code;
    } catch (err) {
      if (err?.code !== 11000) throw err; // unlucky collision: try another code
    }
  }
  throw new Error('Could not create a referral code');
}

async function findReferrerByCode(raw) {
  const core = normaliseCode(raw);
  if (core.length !== 6) return null;
  return User.findOne({ referralCode: formatCode(core) }).select('name banned pendingDeletion referralCode');
}

// Use a friend's code (new accounts only)
async function applyReferral(user, rawCode) {
  const referrer = await findReferrerByCode(rawCode);
  const existing = referrer ? await Referral.findOne({ refereeId: user._id }) : null;
  const verdict = checkApply({ user, referrer, existing });
  if (!verdict.ok) return verdict;
  try {
    await Referral.create({ referrerId: referrer._id, refereeId: user._id, codeUsed: referrer.referralCode });
  } catch (err) {
    if (err?.code === 11000) return { ok: false, reason: 'already_referred' };
    throw err;
  }
  await User.updateOne({ _id: user._id }, { referredBy: referrer._id });
  notify(referrer._id, {
    title: 'A friend joined with your code',
    body: `${firstName(user)} joined Kabutar. You earn ${CONFIG.referrerPoints} points when they complete their first delivery.`,
    type: 'referral_joined', data: { type: 'referral_joined', screen: '/refer' },
  }).catch(() => {});
  return { ok: true, referrerName: firstName(referrer) };
}

// Called after a delivery completes: each person's FIRST completed delivery may qualify their referral
async function qualifyReferralsFor(parcel) {
  const people = [[parcel.userId, parcel.travelerId], [parcel.travelerId, parcel.userId]];
  for (const [rawMe, rawOther] of people) {
    const me = String(rawMe?._id || rawMe || ''), other = String(rawOther?._id || rawOther || '');
    if (!me || !other) continue;
    try {
      const referral = await Referral.findOne({ refereeId: me, status: 'pending' });
      if (!referral) continue;
      const [referee, completedCount, qualifiedLast30d] = await Promise.all([
        User.findById(me).select('name isPhoneVerified'),
        Parcel.countDocuments({ status: 'completed', $or: [{ userId: me }, { travelerId: me }] }),
        Referral.countDocuments({ referrerId: referral.referrerId, status: 'qualified', qualifiedAt: { $gte: new Date(Date.now() - 30 * DAY) } }),
      ]);
      const v = checkQualify({ referral, referee, counterpartyId: other, completedCount, qualifiedLast30d });
      if (!v.ok) {
        if (v.final) await Referral.updateOne({ _id: referral._id, status: 'pending' }, { status: 'rejected', rejectReason: v.reason });
        continue;
      }
      // Claim it first, so two deliveries finishing at once can award only once
      const claimed = await Referral.findOneAndUpdate({ _id: referral._id, status: 'pending' }, { status: 'qualified', qualifiedAt: new Date() });
      if (!claimed) continue;
      const a = await awardPoints({ userId: referral.referrerId, delta: CONFIG.referrerPoints, reason: 'referral_referrer', refId: referral._id, key: `referral:${referral._id}:referrer` });
      const b = await awardPoints({ userId: referral.refereeId, delta: CONFIG.refereePoints, reason: 'referral_welcome', refId: referral._id, key: `referral:${referral._id}:referee` });
      if (a) notify(referral.referrerId, { title: 'You earned reward points', body: `${firstName(referee)} completed their first delivery. +${CONFIG.referrerPoints} points.`, type: 'points_awarded', data: { type: 'points_awarded', screen: '/refer' } }).catch(() => {});
      if (b) notify(referral.refereeId, { title: 'Welcome points added', body: `+${CONFIG.refereePoints} points for completing your first delivery.`, type: 'points_awarded', data: { type: 'points_awarded', screen: '/refer' } }).catch(() => {});
    } catch (err) {
      console.warn('[referrals] qualify failed:', err.message); // never break a delivery
    }
  }
}

// Take back points for a referral an admin rejects after it was qualified
async function reverseReferral(referral, adminNote = '') {
  const rows = await PointsLedger.find({ refId: referral._id, reason: { $in: ['referral_referrer', 'referral_welcome'] } });
  for (const r of rows) {
    await awardPoints({ userId: r.userId, delta: -r.delta, reason: 'reversal', refId: referral._id, key: `reverse:${r._id}`, note: adminNote });
  }
}

module.exports = {
  CONFIG, randomCode, normaliseCode, formatCode, firstName,
  checkApply, checkQualify, awardPoints, ensureReferralCode, findReferrerByCode,
  applyReferral, qualifyReferralsFor, reverseReferral,
};
