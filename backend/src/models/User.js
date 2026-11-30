const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    // unique enforced via partial index below (excludes google_ placeholders)
    phone: { type: String, required: true },
    email: { type: String, default: '', lowercase: true, trim: true }, // from Google sign-in
    rating: { type: Number, default: 5.0, min: 1, max: 5 },
    totalRatings: { type: Number, default: 0 },
    ratingSum: { type: Number, default: 0 },
    avatar: { type: String, default: '' },
    bio: { type: String, default: '' },
    city: { type: String, default: '' },
    frequentRoute: {
      from: { type: String, default: '' },
      to: { type: String, default: '' },
    },
    profileImage: { type: String, default: '' },
    tripsCompleted: { type: Number, default: 0 },
    kycStatus: {
      type: String,
      enum: ['none', 'pending', 'verified', 'rejected'],
      default: 'none',
    },
    kycDocumentUrl:     { type: String, default: '' },
    kycDocumentBackUrl: { type: String, default: '' },
    kycSubmittedAt: { type: Date, default: null },
    selfieUrl: { type: String, default: '' },
    faceVerified: { type: Boolean, default: false },
    reviews: [
      {
        from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        parcelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Parcel' },
        rating: Number,
        comment: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isPhoneVerified:   { type: Boolean, default: false },
    role:              { type: String, enum: ['user', 'admin'], default: 'user' },
    kycRejectedReason: { type: String, default: '' },
    kycApprovedAt:     { type: Date },
    kycRejectedAt:     { type: Date },
    fcmToken:            { type: String, default: '' },
    blockedUsers:        [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    // Push-notification settings (in-app Alerts always keep everything)
    notificationPrefs: {
      messages:      { type: Boolean, default: true },
      parcelUpdates: { type: Boolean, default: true },
      routeAlerts:   { type: Boolean, default: true },
      announcements: { type: Boolean, default: true },
      rewards:       { type: Boolean, default: true },
    },
    // Optional workplace / college badge: only org and kind are ever shown to other users
    work: {
      email:      { type: String, select: false },
      domain:     { type: String },
      org:        { type: String },
      kind:       { type: String, enum: ['work', 'education'] },
      verifiedAt: { type: Date },
    },
    workPending: { type: mongoose.Schema.Types.Mixed, select: false },
    // Referral programme
    referralCode: { type: String, unique: true, sparse: true },
    referredBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    points:       { type: Number, default: 0 },
    pendingDeletion:     { type: Boolean, default: false },
    deletionRequestedAt: { type: Date, default: null },
    banned:       { type: Boolean, default: false },
    bannedReason: { type: String, default: '' },
    bannedAt:     { type: Date },
  },
  { timestamps: true }
);

// One account per email (blank emails are not indexed)
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $gt: '' } }, name: 'email_unique' });

// Sparse unique index — excludes google_ placeholder phones
userSchema.index(
  { phone: 1 },
  {
    unique: true,
    sparse: true,
    partialFilterExpression: { phone: { $not: { $regex: '^google_' } } },
    name: 'phone_real_unique',
  }
);

// Virtual: profile is usable when name + real phone + photo all present
userSchema.virtual('isProfileComplete').get(function () {
  return !!(
    this.name?.trim() &&
    this.phone &&
    !this.phone.startsWith('google_') &&
    this.profileImage
  );
});

// Virtual: masked phone for public display e.g. +91XXXXX43210
userSchema.virtual('maskedPhone').get(function () {
  if (!this.phone || this.phone.startsWith('google_')) return null;
  return this.phone.slice(0, -5).replace(/\d/g, 'X') + this.phone.slice(-5);
});

// Top badges for cards, chat and profiles. Uses only the fields that were loaded, so it never needs
// extra queries; the full list with progress comes from GET /api/users/me/badges.
userSchema.virtual('badges').get(function () {
  const { computeBadges, topBadges } = require('../utils/badges');
  return topBadges(computeBadges(this));
});

userSchema.set('toJSON',   { virtuals: true });
userSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('User', userSchema);
