const mongoose = require('mongoose');

const parcelSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    travelerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    fromCity: { type: String, required: true, trim: true },
    toCity: { type: String, required: true, trim: true },
    fromKey: { type: String, default: '' },
    toKey: { type: String, default: '' },
    weight: { type: Number, required: true, min: 0.1 },
    itemType: {
      type: String,
      enum: ['documents', 'electronics', 'clothes', 'others'],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['open', 'matched', 'requested', 'accepted', 'picked', 'in_transit', 'delivered', 'completed', 'cancelled'],
      default: 'open',
    },
    offeredPrice:  { type: Number, default: null },
    matchedTripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
    acceptedAt:    { type: Date, default: null },
    pickedAt:      { type: Date, default: null },
    deliveredAt:   { type: Date, default: null },
    completedAt:   { type: Date, default: null }, // set when sender confirms receipt
    pickupOtp: { type: String, default: null },
    pickupOtpExpiry: { type: Date, default: null },
    deliveryOtp: { type: String, default: null },
    deliveryOtpExpiry: { type: Date, default: null },
    neededBy: { type: Date, default: null },     // sender's preferred delivery date (optional)
    photos:   { type: [String], default: [] },   // up to 3 photos of the parcel (Firebase Storage URLs)
    // Wrong-guess counters — a code is cancelled after too many failed attempts
    pickupOtpAttempts:   { type: Number, default: 0 },
    deliveryOtpAttempts: { type: Number, default: 0 },
    pickupStation: { type: String, default: '' },
    dropStation: { type: String, default: '' },
    pickupPhotoUrl: { type: String, default: '' },
    deliveryPhotoUrl: { type: String, default: '' },
    senderReviewed:   { type: Boolean, default: false },
    travelerReviewed: { type: Boolean, default: false },
    // Traveller's live status after pickup: departed -> reached -> out_for_delivery
    tracking: {
      type: [{ stage: { type: String, enum: ['departed', 'reached', 'out_for_delivery'] }, at: { type: Date, default: Date.now }, _id: false }],
      default: [],
    },
  },
  { timestamps: true }
);

parcelSchema.pre('validate', function () {
  if (this.isNew || this.isModified('fromCity') || !this.fromKey) this.fromKey = require('../utils/cityKey').cityKey(this.fromCity);
  if (this.isNew || this.isModified('toCity') || !this.toKey) this.toKey = require('../utils/cityKey').cityKey(this.toCity);
});

parcelSchema.index({ fromCity: 1, toCity: 1, status: 1 });
parcelSchema.index({ status: 1, fromKey: 1, toKey: 1, createdAt: -1 }); // search and matching
parcelSchema.index({ status: 1, createdAt: -1 });                       // home feed
parcelSchema.index({ tripId: 1, status: 1 });                           // trip capacity
parcelSchema.index({ userId: 1, createdAt: -1 });                       // my parcels (sender)
parcelSchema.index({ travelerId: 1, status: 1 });                       // my parcels (traveller)

// Handover codes must never leave the server inside a parcel: the traveller would
// see the code they are supposed to get from the sender in person. The sender reads
// it only through GET /api/otp/:type/active/:parcelId.
const hideCodes = (_doc, ret) => {
  delete ret.pickupOtp;
  delete ret.deliveryOtp;
  delete ret.pickupOtpAttempts;
  delete ret.deliveryOtpAttempts;
  return ret;
};
parcelSchema.set('toJSON', { transform: hideCodes });

module.exports = mongoose.model('Parcel', parcelSchema);
