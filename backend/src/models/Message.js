const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  senderId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiverId:{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text:      { type: String, default: '', trim: true },
  imageUrl:  { type: String, default: null },
  read:      { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
  type:      { type: String, enum: ['text', 'offer', 'image'], default: 'text' },
  amount:    { type: Number, default: null },
  // Offers belong to one parcel and can be accepted or declined by the other person
  parcelId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Parcel', default: null },
  offerStatus: { type: String, enum: ['pending', 'accepted', 'declined', 'cancelled', null], default: null },
});

messageSchema.index({ senderId: 1, receiverId: 1, timestamp: -1 });
// The conversation list searches by either side; the second branch had no index to start from
messageSchema.index({ receiverId: 1, timestamp: -1 });
messageSchema.index({ senderId: 1, timestamp: -1 });
messageSchema.index({ receiverId: 1, senderId: 1, read: 1 }); // unread counts

module.exports = mongoose.model('Message', messageSchema);
