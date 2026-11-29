const mongoose = require('mongoose');

// One row per person who joined with a referral code. It stays "pending" until the new
// person completes their first delivery, then becomes "qualified" and points are awarded.
const referralSchema = new mongoose.Schema({
  referrerId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  refereeId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true }, // a person can be referred only once
  codeUsed:     { type: String, required: true },
  status:       { type: String, enum: ['pending', 'qualified', 'rejected'], default: 'pending', index: true },
  qualifiedAt:  { type: Date, default: null },
  rejectReason: { type: String, default: '' },
}, { timestamps: true });

referralSchema.index({ referrerId: 1, status: 1, qualifiedAt: -1 });

module.exports = mongoose.model('Referral', referralSchema);
