const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const User = require('../models/User');
const Trip = require('../models/Trip');
const Parcel = require('../models/Parcel');
const Message = require('../models/Message');
const Referral = require('../models/Referral');
const AdminLog = require('../models/AdminLog');
const { adminOnly } = require('../middleware/admin');

const TZ = 'Asia/Kolkata';
const dayKey = (d) => new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10); // IST calendar day

// GET /api/admin/analytics?days=14 — daily series, totals and top routes for a period
router.get('/analytics', adminOnly, async (req, res) => {
  try {
    const days = [7, 14, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 14;
    const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (days - 1));

    const perDay = (Model, match, field) => Model.aggregate([
      { $match: { [field]: { $gte: since }, ...match } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}`, timezone: TZ } }, n: { $sum: 1 } } },
    ]);
    const routes = (Model) => Model.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { from: '$fromKey', to: '$toKey' }, count: { $sum: 1 }, fromName: { $first: '$fromCity' }, toName: { $first: '$toCity' } } },
      { $sort: { count: -1 } }, { $limit: 5 },
      { $project: { _id: 0, from: '$fromName', to: '$toName', count: 1 } },
    ]);

    const [users, trips, parcels, completed, topTripRoutes, topParcelRoutes, topCities, messages, offers, accepted, speed, referralsJoined, referralsQualified] = await Promise.all([
      perDay(User, {}, 'createdAt'),
      perDay(Trip, {}, 'createdAt'),
      perDay(Parcel, {}, 'createdAt'),
      perDay(Parcel, { status: 'completed' }, 'completedAt'),
      routes(Trip),
      routes(Parcel),
      User.aggregate([
        { $match: { city: { $nin: ['', null] } } },
        { $group: { _id: '$city', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 5 },
        { $project: { _id: 0, city: '$_id', count: 1 } },
      ]),
      Message.countDocuments({ timestamp: { $gte: since } }),
      Message.countDocuments({ timestamp: { $gte: since }, type: 'offer' }),
      Parcel.countDocuments({ acceptedAt: { $gte: since } }),
      Parcel.aggregate([
        { $match: { status: 'completed', completedAt: { $gte: since }, acceptedAt: { $ne: null } } },
        { $group: { _id: null, avgMs: { $avg: { $subtract: ['$completedAt', '$acceptedAt'] } } } },
      ]),
      Referral.countDocuments({ createdAt: { $gte: since } }),
      Referral.countDocuments({ status: 'qualified', qualifiedAt: { $gte: since } }),
    ]);

    const toMap = (rows) => new Map(rows.map(r => [r._id, r.n]));
    const [mu, mt, mp, mc] = [users, trips, parcels, completed].map(toMap);
    const series = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(since); d.setDate(d.getDate() + i);
      const key = dayKey(new Date(d.getTime() + 12 * 3600 * 1000)) ; // noon avoids DST/offset edge cases
      series.push({ date: key, users: mu.get(key) || 0, trips: mt.get(key) || 0, parcels: mp.get(key) || 0, completed: mc.get(key) || 0 });
    }
    const sum = (k) => series.reduce((s, r) => s + r[k], 0);
    const totals = { users: sum('users'), trips: sum('trips'), parcels: sum('parcels'), completed: sum('completed'), messages, offers, accepted, referralsJoined, referralsQualified };
    res.json({
      days, series, totals,
      acceptRate: totals.parcels ? Math.round((accepted / totals.parcels) * 100) : null,
      completionRate: accepted ? Math.round((totals.completed / accepted) * 100) : null,
      avgDeliveryHours: speed[0]?.avgMs ? Math.round((speed[0].avgMs / 3600000) * 10) / 10 : null,
      topTripRoutes, topParcelRoutes, topCities,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/system — is everything up?
router.get('/system', adminOnly, async (req, res) => {
  try {
    const admin = require('firebase-admin');
    const t0 = Date.now();
    let dbOk = false, dbMs = null;
    try { await mongoose.connection.db.admin().ping(); dbOk = true; dbMs = Date.now() - t0; } catch { /* reported below */ }
    res.json({
      server: {
        uptimeSec: Math.round(process.uptime()),
        node: process.version,
        memoryMb: Math.round(process.memoryUsage().rss / 1048576),
        commit: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) || null,
        time: new Date().toISOString(),
      },
      database: { ok: dbOk, state: mongoose.connection.readyState, latencyMs: dbMs, name: mongoose.connection.name || null },
      firebase: { initialised: admin.apps.length > 0 },
      sockets: { connected: req.io?.engine?.clientsCount ?? null },
      config: {
        adminAllowlist: !!(process.env.ADMIN_PHONES || process.env.ADMIN_EMAILS),
        promoteEnabled: process.env.ADMIN_PROMOTE_ENABLED === 'true',
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/activity — recent admin actions
router.get('/activity', adminOnly, async (_req, res) => {
  try {
    const logs = await AdminLog.find().sort({ at: -1 }).limit(100).populate('adminId', 'name').lean();
    res.json({ logs: logs.map(l => ({ _id: l._id, at: l.at, admin: l.adminId?.name || 'Unknown', action: l.action, summary: l.summary })) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── CSV export ────────────────────────────────────────────────────────────────
// Cells that start with = + - @ are prefixed so a spreadsheet never runs them as formulas.
const cell = (v) => {
  if (v === null || v === undefined) return '';
  let s = v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.map(x => (x instanceof Date ? x.toISOString().slice(0, 10) : x)).join('; ') : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const EXPORTS = {
  users: { Model: User, select: 'name phone email city role kycStatus banned isPhoneVerified tripsCompleted rating totalRatings createdAt',
    cols: ['_id', 'name', 'phone', 'email', 'city', 'role', 'kycStatus', 'banned', 'isPhoneVerified', 'tripsCompleted', 'rating', 'totalRatings', 'createdAt'] },
  trips: { Model: Trip, select: 'fromCity toCity transportMode dates availableWeight pricePerKg status userId createdAt',
    cols: ['_id', 'fromCity', 'toCity', 'transportMode', 'dates', 'availableWeight', 'pricePerKg', 'status', 'userId', 'createdAt'] },
  referrals: { Model: Referral, select: 'referrerId refereeId codeUsed status qualifiedAt rejectReason createdAt',
    cols: ['_id', 'referrerId', 'refereeId', 'codeUsed', 'status', 'qualifiedAt', 'rejectReason', 'createdAt'] },
  parcels: { Model: Parcel, select: 'fromCity toCity weight itemType offeredPrice status neededBy userId travelerId createdAt acceptedAt completedAt',
    cols: ['_id', 'fromCity', 'toCity', 'weight', 'itemType', 'offeredPrice', 'status', 'neededBy', 'userId', 'travelerId', 'createdAt', 'acceptedAt', 'completedAt'] },
};

// GET /api/admin/export/:type — users | trips | parcels as CSV (up to 20,000 rows)
router.get('/export/:type', adminOnly, async (req, res) => {
  try {
    const def = EXPORTS[req.params.type];
    if (!def) return res.status(404).json({ message: 'Unknown export' });
    const rows = await def.Model.find({}).select(def.select).sort({ createdAt: -1 }).limit(20000).lean();
    const csv = [def.cols.join(','), ...rows.map(r => def.cols.map(c => cell(r[c])).join(','))].join('\n');
    await AdminLog.create({ adminId: req.user._id, action: `EXPORT ${req.params.type}`, summary: `${rows.length} rows` }).catch(() => {});
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="kabutar-${req.params.type}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
