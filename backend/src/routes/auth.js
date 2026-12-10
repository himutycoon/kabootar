const express = require('express');
const { isTrustedImageUrl } = require('../utils/safeUrl');
const router = express.Router();
const jwt   = require('jsonwebtoken');
const admin = require('firebase-admin');
const User  = require('../models/User');

// Initialize firebase admin lazily
let firebaseInitialized = false;
const initFirebase = () => {
  if (!firebaseInitialized && !admin.apps.length) {
    try {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
        ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
        : null;
      if (serviceAccount) {
        admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
        firebaseInitialized = true;
      }
    } catch (e) {
      console.warn('Firebase init warning:', e.message);
    }
  }
};

// Owner accounts: a Firebase-verified phone or email listed in ADMIN_PHONES / ADMIN_EMAILS
// (comma-separated, set in the server settings) is an admin.
// Settings may be written as +919680739559, 9680739559, +91 96807 39559 or with quotes. Entries are
// separated by commas, semicolons or new lines. Phones match on their last 10 digits.
const entries = (v) => String(v || '').split(/[,;\n]+/).map(x => x.replace(/["']/g, '').trim()).filter(Boolean);
const last10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);
function adminListing(verifiedPhone, verifiedEmail) {
  const phones = entries(process.env.ADMIN_PHONES).map(last10).filter(p => p.length === 10);
  const emails = entries(process.env.ADMIN_EMAILS).map(e => e.toLowerCase());
  const p = last10(verifiedPhone);
  return {
    allowlistConfigured: phones.length + emails.length > 0,
    phoneListed: p.length === 10 && phones.includes(p),
    emailListed: !!verifiedEmail && emails.includes(String(verifiedEmail).toLowerCase()),
  };
}
// Owner accounts: a Firebase-verified phone or email on the admin list is an admin.
async function grantAdminIfListed(user, verifiedPhone, verifiedEmail) {
  const l = adminListing(verifiedPhone, verifiedEmail);
  if ((l.phoneListed || l.emailListed) && user.role !== 'admin') {
    user.role = 'admin';
    await User.updateOne({ _id: user._id }, { role: 'admin' });
    console.log(`Admin access granted to user ${user._id}`);
  }
}

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

// Turn a Mongo duplicate-key error into a message a person can act on
function duplicateMessage(err) {
  if (err?.code !== 11000) return null;
  const key = Object.keys(err.keyPattern || err.keyValue || {})[0];
  if (key === 'phone') return 'This phone number is already registered to another account.';
  if (key === 'email') return 'This email is already registered to another account.';
  return 'An account with these details already exists.';
}

// POST /api/auth/verify
// Verify Firebase ID token and create/login user
router.post('/verify', async (req, res) => {
  const body = req.body || {};
  const { idToken, name } = body;
  if (!idToken) return res.status(400).json({ message: 'idToken required' });

  try {
    initFirebase();

    let firebaseUid, phone, email = '', emailVerified = false;

    // Try real firebase verification
    if (admin.apps.length) {
      const decoded = await admin.auth().verifyIdToken(idToken);
      firebaseUid = decoded.uid;
      phone = decoded.phone_number;
      email = decoded.email || '';
      emailVerified = decoded.email_verified === true;
    } else if (process.env.ALLOW_DEV_AUTH !== 'true') {
      // Fail closed: without Firebase we cannot verify who this is, so never log anyone in
      console.error('Firebase Admin is not configured; refusing to authenticate');
      return res.status(503).json({ message: 'Sign-in is temporarily unavailable' });
    } else {
      // Local development only: decode the token without verifying it
      const parts = idToken.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
        firebaseUid = payload.user_id || payload.sub || 'dev_uid';
        phone = payload.phone_number || '+910000000000';
        email = payload.email || '';
        emailVerified = payload.email_verified === true;
      } else {
        return res.status(400).json({ message: 'Invalid token format' });
      }
    }

    // Find or create user
    const verifiedEmail = emailVerified && email ? email.trim().toLowerCase() : '';
    let user = await User.findOne({ firebaseUid });

    // The same Firebase-verified phone but a new login id (the Firebase user was recreated, or the
    // project changed): this is the same person, so reconnect their existing account instead of
    // trying to create a second one with a phone number that is already taken.
    if (!user && phone) {
      user = await User.findOne({ phone });
      if (user) {
        await User.updateOne({ _id: user._id }, { firebaseUid });
        user.firebaseUid = firebaseUid;
      }
    }

    if (!user) {
      const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
      if (!cleanName) return res.status(400).json({ message: 'Name required for new users', newUser: true });
      if (cleanName.length > 60) return res.status(400).json({ message: 'Name is too long (60 characters max)' });
      if (verifiedEmail && await User.exists({ email: verifiedEmail })) {
        return res.status(409).json({ message: 'This email is already registered. Sign in with the phone number or Google account you used before.' });
      }
      // Google users may not have a phone number
      const resolvedPhone = phone || `google_${firebaseUid.slice(0, 10)}`;
      user = await User.create({ firebaseUid, name: cleanName, phone: resolvedPhone, email: verifiedEmail });
    } else if (verifiedEmail && !user.email && !(await User.exists({ email: verifiedEmail, _id: { $ne: user._id } }))) {
      user.email = verifiedEmail;
      await User.updateOne({ _id: user._id }, { email: verifiedEmail });
    }

    await grantAdminIfListed(user, phone, emailVerified ? email : '');

    // Phone OTP sign-in → phone is already verified by Firebase, mark it
    if (phone && !user.isPhoneVerified) {
      await User.findByIdAndUpdate(user._id, {
        phone,
        isPhoneVerified: true,
      });
      user.phone           = phone;
      user.isPhoneVerified = true;
    }

    const token = generateToken(user._id);
    res.json({
      token,
      user,
      requiresProfileCompletion: !user.isProfileComplete,
    });
  } catch (err) {
    console.error('Auth error:', err);
    const dup = duplicateMessage(err);
    if (dup) return res.status(409).json({ message: dup });
    // A bad or expired Firebase token is the caller's problem; anything else is ours
    if (String(err.code || '').startsWith('auth/')) {
      return res.status(401).json({ message: 'Your sign-in expired. Please request a new code and try again.' });
    }
    res.status(500).json({ message: 'We could not sign you in right now. Please try again in a moment.' });
  }
});

// POST /api/auth/profile - Update profile
router.post('/profile', async (req, res) => {
  const { idToken } = req.body;
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  if (!idToken || !name) return res.status(400).json({ message: 'idToken and name required' });
  if (name.length > 60) return res.status(400).json({ message: 'Name is too long (60 characters max)' });

  try {
    initFirebase();
    let firebaseUid;
    if (admin.apps.length) {
      const decoded = await admin.auth().verifyIdToken(idToken);
      firebaseUid = decoded.uid;
    } else if (process.env.ALLOW_DEV_AUTH !== 'true') {
      return res.status(503).json({ message: 'Sign-in is temporarily unavailable' });
    } else {
      const parts = idToken.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      firebaseUid = payload.user_id || payload.sub;
    }

    const user = await User.findOneAndUpdate({ firebaseUid }, { name }, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found' });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/auth/me
const { protect } = require('../middleware/auth');
// GET /api/auth/me/admin-status — why this account is or isn't an admin (about the caller only)
router.get('/me/admin-status', protect, async (req, res) => {
  const l = adminListing(req.user.isPhoneVerified ? req.user.phone : '', req.user.email);
  res.json({ role: req.user.role, ...l, phoneVerified: !!req.user.isPhoneVerified, hasEmail: !!req.user.email });
});

router.get('/me', protect, async (req, res) => {
  // Phone counts only once verified by OTP; email is only ever stored from a verified Google sign-in
  await grantAdminIfListed(req.user, req.user.isPhoneVerified ? req.user.phone : '', req.user.email).catch(() => {});
  res.json({ user: req.user });
});

// PATCH /api/auth/me — update profile fields
router.patch('/me', protect, async (req, res) => {
  try {
    const allowed = ['name', 'bio', 'city', 'frequentRoute', 'profileImage'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    for (const key of Object.keys(updates)) {
      if (updates[key] !== null && typeof updates[key] !== 'string')
        return res.status(400).json({ message: `Invalid ${key}` });
    }
    if (updates.name !== undefined && !String(updates.name || '').trim())
      return res.status(400).json({ message: 'Name cannot be empty' });
    if (updates.name) {
      updates.name = updates.name.trim().replace(/\s+/g, ' ');
      if (updates.name.length > 60) return res.status(400).json({ message: 'Name is too long (60 characters max)' });
    }
    if (updates.bio) updates.bio = updates.bio.slice(0, 160);
    if (updates.city) updates.city = updates.city.trim().slice(0, 80);
    if (updates.frequentRoute) updates.frequentRoute = updates.frequentRoute.trim().slice(0, 120);
    // Only photos stored in our own storage — no arbitrary third-party links/trackers
    if (updates.profileImage && !isTrustedImageUrl(updates.profileImage))
      return res.status(400).json({ message: 'Invalid image link' });

    if (req.body.phone !== undefined) {
      const phoneRegex = /^\+91[6-9]\d{9}$/;
      if (!phoneRegex.test(req.body.phone)) {
        return res.status(400).json({ message: 'Invalid phone. Use format +91XXXXXXXXXX' });
      }
      const taken = await User.findOne({
        phone: req.body.phone,
        _id: { $ne: req.user._id },
      });
      if (taken) {
        return res.status(409).json({ message: 'Phone number already registered to another account' });
      }
      updates.phone = req.body.phone;
      updates.isPhoneVerified = false;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select('-reviews');
    res.json({ user });
  } catch (err) {
    res.status(duplicateMessage(err) ? 409 : 500).json({ message: duplicateMessage(err) || err.message });
  }
});

// POST /api/auth/me/phone — add + mark verified (called after Firebase OTP confirmation).
// The phone is taken from the Firebase ID token of that OTP sign-in, never from the
// request body alone: otherwise anyone could mark any number as verified (and a
// verified number on ADMIN_PHONES is granted admin by /me).
router.post('/me/phone', protect, async (req, res) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ message: 'Please update the app and verify your phone again.' });
    }
    initFirebase();
    if (!admin.apps.length) return res.status(503).json({ message: 'Phone verification is temporarily unavailable' });
    let decoded;
    try {
      decoded = await admin.auth().verifyIdToken(idToken);
    } catch {
      return res.status(401).json({ message: 'Verification expired. Please request a new code.' });
    }
    const phone = decoded.phone_number;
    const phoneRegex = /^\+91[6-9]\d{9}$/;
    if (!phoneRegex.test(phone || '')) {
      return res.status(400).json({ message: 'Please verify an Indian mobile number (+91).' });
    }
    if (req.body.phone && req.body.phone !== phone) {
      return res.status(400).json({ message: 'The verified number does not match the number entered.' });
    }
    const taken = await User.findOne({ phone, _id: { $ne: req.user._id } });
    if (taken) {
      return res.status(409).json({ message: 'Phone number already registered to another account' });
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { phone, isPhoneVerified: true },
      { new: true }
    ).select('-reviews');
    res.json({ user, message: 'Phone verified and saved' });
  } catch (err) {
    res.status(duplicateMessage(err) ? 409 : 500).json({ message: duplicateMessage(err) || err.message });
  }
});

// PATCH /api/auth/me/fcm-token — save push token and subscribe to city topics
router.patch('/me/fcm-token', protect, async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ message: 'token required' });

  const { subscribeTokenToTopics, unsubscribeTokenFromTopics, cityTopic } =
    require('../utils/notifications');

  const user = await User.findById(req.user._id).select('fcmToken city notificationPrefs');

  // Unsubscribe old token from topics before replacing it
  if (user?.fcmToken && user.fcmToken !== token) {
    const oldTopics = ['kabutar_all'];
    if (user.city) oldTopics.push(cityTopic(user.city));
    await unsubscribeTokenFromTopics(user.fcmToken, oldTopics).catch(() => {});
  }

  await User.findByIdAndUpdate(req.user._id, { fcmToken: token });

  // Subscribe new token to: global topic + user's city (if set), respecting notification settings
  const prefs = user?.notificationPrefs || {};
  const topics = [];
  if (prefs.announcements !== false) topics.push('kabutar_all');
  if (user?.city && prefs.routeAlerts !== false) topics.push(cityTopic(user.city));
  await subscribeTokenToTopics(token, topics);

  res.json({ ok: true });
});

// PATCH /api/auth/me/notification-prefs — { messages?, parcelUpdates?, routeAlerts?, announcements? }
router.patch('/me/notification-prefs', protect, async (req, res) => {
  try {
    const KEYS = ['messages', 'parcelUpdates', 'routeAlerts', 'announcements', 'rewards'];
    const user = await User.findById(req.user._id).select('notificationPrefs fcmToken city');
    const before = { ...(user.notificationPrefs?.toObject?.() || user.notificationPrefs || {}) };
    for (const k of KEYS) {
      if (typeof req.body?.[k] === 'boolean') user.notificationPrefs[k] = req.body[k];
    }
    await user.save();

    // Topic pushes can't be filtered per user, so (un)subscribe the device instead
    if (user.fcmToken) {
      const { subscribeTokenToTopics, unsubscribeTokenFromTopics, cityTopic } = require('../utils/notifications');
      const sync = async (on, topics) => (on ? subscribeTokenToTopics : unsubscribeTokenFromTopics)(user.fcmToken, topics).catch(() => {});
      if (before.announcements !== user.notificationPrefs.announcements) await sync(user.notificationPrefs.announcements, ['kabutar_all']);
      if (before.routeAlerts !== user.notificationPrefs.routeAlerts && user.city) await sync(user.notificationPrefs.routeAlerts, [cityTopic(user.city)]);
    }
    res.json({ notificationPrefs: user.notificationPrefs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/me/fcm-subscribe — subscribe device to extra topics (e.g. frequent route)
router.post('/me/fcm-subscribe', protect, async (req, res) => {
  const { topics } = req.body;
  if (!Array.isArray(topics) || !topics.length)
    return res.status(400).json({ message: 'topics array required' });
  const user = await User.findById(req.user._id).select('fcmToken');
  if (!user?.fcmToken) return res.json({ ok: true });
  const { subscribeTokenToTopics } = require('../utils/notifications');
  await subscribeTokenToTopics(user.fcmToken, topics);
  res.json({ ok: true });
});

// POST /api/auth/me/fcm-unsubscribe — remove device from topics
router.post('/me/fcm-unsubscribe', protect, async (req, res) => {
  const { topics } = req.body;
  if (!Array.isArray(topics) || !topics.length)
    return res.status(400).json({ message: 'topics array required' });
  const user = await User.findById(req.user._id).select('fcmToken');
  if (!user?.fcmToken) return res.json({ ok: true });
  const { unsubscribeTokenFromTopics } = require('../utils/notifications');
  await unsubscribeTokenFromTopics(user.fcmToken, topics);
  res.json({ ok: true });
});

// POST /api/auth/me/image — upload profile photo (multer file → stored URL)
// Also accepts legacy { imageUrl } JSON body for backward compat
const { upload, storeUpload } = require('../utils/upload');
router.post('/me/image', protect, upload.single('image'), async (req, res) => {
  try {
    let imageUrl;
    if (req.file) {
      imageUrl = await storeUpload(req.file, `profile-images/${req.user._id}`);
    } else if (isTrustedImageUrl(req.body.imageUrl)) {
      imageUrl = req.body.imageUrl; // photo already uploaded to our storage by the app
    } else if (req.body.imageUrl) {
      return res.status(400).json({ message: 'Invalid image link' });
    } else {
      return res.status(400).json({ message: 'Image file or imageUrl required' });
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profileImage: imageUrl },
      { new: true }
    ).select('-reviews');
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/me/request-delete — schedule account for deletion in 3 days
router.post('/me/request-delete', protect, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      pendingDeletion: true,
      deletionRequestedAt: new Date(),
    });
    res.json({ ok: true, message: 'Account scheduled for deletion in 3 days' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

