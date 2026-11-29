// Gives every existing user a referral code. Safe to run more than once.
//   node scripts/backfill-referral-codes.js
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');
const { ensureReferralCode } = require('../src/utils/referrals');

(async () => {
  if (!process.env.MONGO_URI) { console.error('MONGO_URI is not set in backend/.env'); process.exit(1); }
  await mongoose.connect(process.env.MONGO_URI);
  const users = await User.find({ $or: [{ referralCode: null }, { referralCode: '' }, { referralCode: { $exists: false } }] }).select('_id referralCode');
  let n = 0;
  for (const u of users) { await ensureReferralCode(u); n++; }
  console.log(`Referral codes created for ${n} user${n === 1 ? '' : 's'}.`);
  await mongoose.disconnect();
})().catch(e => { console.error(e.message); process.exit(1); });
