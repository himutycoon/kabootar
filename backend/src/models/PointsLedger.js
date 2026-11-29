const mongoose = require('mongoose');

// Every change to a person's reward points. The balance on the user is a cached total of
// these rows; the unique idempotencyKey means the same award can never be given twice.
const pointsLedgerSchema = new mongoose.Schema({
  userId:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  delta:          { type: Number, required: true },           // positive = earned, negative = removed
  reason:         { type: String, required: true },           // referral_referrer | referral_welcome | reversal | admin_adjustment
  note:           { type: String, default: '' },
  refId:          { type: mongoose.Schema.Types.ObjectId, default: null },
  idempotencyKey: { type: String, required: true, unique: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

module.exports = mongoose.model('PointsLedger', pointsLedgerSchema);
