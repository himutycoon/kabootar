const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const User = require('../models/User');
const Referral = require('../models/Referral');
const PointsLedger = require('../models/PointsLedger');
const { protect } = require('../middleware/auth');
const { CONFIG, ensureReferralCode, applyReferral, firstName } = require('../utils/referrals');

const DAY = 24 * 60 * 60 * 1000;

// Trying codes is limited per signed-in person, so codes can't be guessed in bulk
const applyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id || 'anon'),
  message: { message: 'Too many tries. Please wait an hour and try again.' },
});

// GET /api/referrals/me — my code, points and the people I referred
router.get('/me', protect, async (req, res) => {
  try {
    const me = req.user._id;
    const code = await ensureReferralCode(req.user);
    const [referrals, ledger, counts, earned, referredBy] = await Promise.all([
      Referral.find({ referrerId: me }).sort({ createdAt: -1 }).limit(100).populate('refereeId', 'name').lean(),
      PointsLedger.find({ userId: me }).sort({ createdAt: -1 }).limit(50).lean(),
      Referral.aggregate([{ $match: { referrerId: me } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      PointsLedger.aggregate([{ $match: { userId: me, reason: 'referral_referrer' } }, { $group: { _id: null, total: { $sum: '$delta' } } }]),
      req.user.referredBy ? User.findById(req.user.referredBy).select('name').lean() : null,
    ]);
    const by = Object.fromEntries(counts.map(c => [c._id, c.n]));
    const accountAge = Date.now() - new Date(req.user.createdAt || 0).getTime();
    res.json({
      code,
      shareUrl: `https://www.kabutar.in/r/${code}`,
      points: req.user.points || 0,
      stats: { joined: (by.pending || 0) + (by.qualified || 0) + (by.rejected || 0), qualified: by.qualified || 0, pending: by.pending || 0, pointsEarned: earned[0]?.total || 0 },
      referrals: referrals.map(r => ({ _id: r._id, name: firstName(r.refereeId), status: r.status, createdAt: r.createdAt, qualifiedAt: r.qualifiedAt })),
      ledger: ledger.map(l => ({ _id: l._id, delta: l.delta, reason: l.reason, createdAt: l.createdAt })),
      canApply: !req.user.referredBy && accountAge >= 0 && accountAge <= CONFIG.newAccountWindowDays * DAY,
      referredBy: referredBy ? firstName(referredBy) : null,
      config: { referrerPoints: CONFIG.referrerPoints, refereePoints: CONFIG.refereePoints },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/referrals/apply — { code }: join with a friend's code (new accounts only)
router.post('/apply', protect, applyLimiter, async (req, res) => {
  try {
    const result = await applyReferral(req.user, req.body?.code);
    // One answer for every refusal, so nobody can tell whether a code exists
    if (!result.ok) return res.status(400).json({ message: "That code can't be used on this account." });
    res.json({ ok: true, referrerName: result.referrerName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
