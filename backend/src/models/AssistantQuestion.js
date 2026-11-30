const mongoose = require('mongoose');

// Every question asked to the in-app assistant, so the team can see what people ask and teach
// it the ones it could not answer. Kept for 90 days.
const schema = new mongoose.Schema({
  userId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  question: { type: String, required: true },
  reply:    { type: String, default: '' },
  answered: { type: Boolean, default: true },
  source:   { type: String, default: '' }, // knowledge id, 'search', 'ai', 'fallback', 'error'
  page:     { type: String, default: '' },
  helpful:  { type: Boolean, default: null }, // thumbs up / down from the user
  resolved: { type: Boolean, default: false }, // admin dealt with it
}, { timestamps: true });

schema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
schema.index({ answered: 1, resolved: 1, createdAt: -1 });
schema.index({ userId: 1, source: 1, createdAt: -1 });

module.exports = mongoose.model('AssistantQuestion', schema);
