const mongoose = require('mongoose');

// Answers the team taught the assistant from the unanswered-questions inbox
const schema = new mongoose.Schema({
  title:    { type: String, required: true, trim: true, maxlength: 120 },
  keywords: { type: [String], default: [] },
  content:  { type: String, required: true, trim: true, maxlength: 1500 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('AssistantAnswer', schema);
