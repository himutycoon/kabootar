// Make an existing user an admin from the command line.
//   node scripts/make-admin.js +919680739559
// Uses MONGO_URI from backend/.env. The person must have logged in to Kabutar once
// (so their account exists). Add --remove to take admin access away.
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

(async () => {
  const [, , raw, flag] = process.argv;
  if (!raw) { console.error('Usage: node scripts/make-admin.js <+91XXXXXXXXXX | email> [--remove]'); process.exit(1); }
  if (!process.env.MONGO_URI) { console.error('MONGO_URI is not set in backend/.env'); process.exit(1); }

  const id = raw.trim();
  const query = id.includes('@') ? { email: id.toLowerCase() } : { phone: id.startsWith('+') ? id : `+91${id.replace(/\D/g, '').slice(-10)}` };
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne(query);
  if (!user) {
    console.error(`No account found for ${id}. Log in to the app with it once, then run this again.`);
    await mongoose.disconnect(); process.exit(1);
  }
  user.role = flag === '--remove' ? 'user' : 'admin';
  await user.save();
  console.log(`${user.name} (${id}) is now ${user.role}.`);
  await mongoose.disconnect();
})().catch(e => { console.error(e.message); process.exit(1); });
