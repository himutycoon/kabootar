const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const Referral = require('../models/Referral');
const PointsLedger = require('../models/PointsLedger');
const User = require('../models/User');
const { adminOnly } = require('../middleware/admin');
const { awardPoints, reverseReferral } = require('../utils/referrals');

// GET /api/admin/referrals?status=&page=
router.get('/referrals', adminOnly, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1, limit = 30;
    const filter = ['pending', 'qualified', 'rejected'].includes(req.query.status) ? { status: req.query.status } : {};
    const [rows, total, counts] = await Promise.all([
      Referral.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate('referrerId', 'name phone points').populate('refereeId', 'name phone').lean(),
      Referral.countDocuments(filter),
      Referral.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    res.json({ referrals: rows, total, page, pages: Math.ceil(total / limit), counts: Object.fromEntries(counts.map(c => [c._id, c.n])) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/referrals/:id/reject — { reason }: refuse a referral, taking back any points already given
router.post('/referrals/:id/reject', adminOnly, async (req, res) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) return res.status(400).json({ message: 'Give a short reason' });
    const referral = await Referral.findById(req.params.id);
    if (!referral) return res.status(404).json({ message: 'Referral not found' });
    if (referral.status === 'rejected') return res.status(400).json({ message: 'Already rejected' });
    if (referral.status === 'qualified') await reverseReferral(referral, reason);
    referral.status = 'rejected';
    referral.rejectReason = `admin: ${reason}`.slice(0, 200);
    await referral.save();
    res.json({ referral });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/users/:id/points — balance and recent history
router.get('/users/:id/points', adminOnly, async (req, res) => {
  try {
    const [user, ledger] = await Promise.all([
      User.findById(req.params.id).select('name points referralCode').lean(),
      PointsLedger.find({ userId: req.params.id }).sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user, ledger });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/users/:id/points — { delta, reason }: a manual correction, always with a reason
router.post('/users/:id/points', adminOnly, async (req, res) => {
  try {
    const delta = Number(req.body?.delta);
    const reason = String(req.body?.reason || '').trim();
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 10000) return res.status(400).json({ message: 'Enter a whole number between -10000 and 10000' });
    if (reason.length < 3) return res.status(400).json({ message: 'A reason is required' });
    const user = await User.findById(req.params.id).select('points');
    if (!user) return res.status(404).json({ message: 'User not found' });
    await awardPoints({ userId: user._id, delta, reason: 'admin_adjustment', key: `admin:${crypto.randomUUID()}`, note: `${req.user.name}: ${reason}`.slice(0, 200) });
    const fresh = await User.findById(user._id).select('points').lean();
    res.json({ points: fresh.points });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
