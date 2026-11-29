const mongoose = require('mongoose');

// Who changed what in the admin panel. Kept for 180 days.
const adminLogSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action:  { type: String, required: true },   // e.g. "POST /users/:id/ban"
  summary: { type: String, default: '' },      // short, human-readable detail
  at:      { type: Date, default: Date.now },
});

adminLogSchema.index({ at: -1 });
adminLogSchema.index({ at: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

module.exports = mongoose.model('AdminLog', adminLogSchema);
