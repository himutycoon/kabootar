// Optional workplace or college badge: verify a work/college email with a 6-digit code and show
// "Works at Infosys" / "Studies at IIT Delhi" on your profile. Only the organisation name is public;
// the email address itself is never shown to other users.
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { parseEmail, orgFromDomain } = require('../utils/workDomain');
const { mailerReady, sendMail } = require('../utils/mailer');

const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_AFTER_MS = 60 * 1000;
const MAX_SENDS_PER_DAY = 5;
const MAX_ATTEMPTS = 5;
const hash = (code, userId) => crypto.createHash('sha256').update(`${code}:${userId}:${process.env.JWT_SECRET || ''}`).digest('hex');
const publicBadge = (w) => (w?.org ? { org: w.org, kind: w.kind, domain: w.domain, verifiedAt: w.verifiedAt } : null);

// GET /api/work-badge — is it available, and my current badge
router.get('/', protect, async (req, res) => {
  res.json({ enabled: mailerReady(), badge: publicBadge(req.user.work) });
});

// POST /api/work-badge/send { email }
router.post('/send', protect, async (req, res) => {
  try {
    if (!mailerReady()) return res.status(503).json({ message: 'Workplace verification is being set up. Please try again later.' });
    const parsed = parseEmail(req.body?.email);
    if (!parsed) return res.status(400).json({ message: 'Enter a valid email address' });
    const org = orgFromDomain(parsed.domain);
    if (!org) return res.status(400).json({ message: 'Use your work or college email. Personal addresses like Gmail or Yahoo do not count.' });

    const user = await User.findById(req.user._id).select('+workPending');
    const p = user.workPending || {};
    const now = Date.now();
    if (p.sentAt && now - new Date(p.sentAt).getTime() < RESEND_AFTER_MS) {
      return res.status(429).json({ message: 'A code was just sent. Wait a minute before asking for another.' });
    }
    const today = p.dayStart && now - new Date(p.dayStart).getTime() < 86400000;
    const sends = today ? (p.sends || 0) : 0;
    if (sends >= MAX_SENDS_PER_DAY) return res.status(429).json({ message: 'Too many codes today. Try again tomorrow.' });

    const code = crypto.randomInt(100000, 1000000).toString();
    user.workPending = {
      email: parsed.email, codeHash: hash(code, user._id), expiresAt: new Date(now + CODE_TTL_MS), attempts: 0,
      sentAt: new Date(now), sends: sends + 1, dayStart: today ? p.dayStart : new Date(now),
    };
    await user.save();

    await sendMail({
      to: parsed.email,
      subject: `${code} is your Kabutar verification code`,
      text: `Hi ${user.name?.split(' ')[0] || ''},\n\nYour Kabutar code is ${code}. It is valid for 15 minutes.\n\nEnter it in the app to add your ${org.kind === 'education' ? 'college' : 'workplace'} badge (${org.org}). Only the name ${org.org} is shown on your profile, never this email address.\n\nIf you did not ask for this, ignore this email.\n\nKabutar`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;color:#0f172a"><p style="font-size:15px">Hi ${String(user.name || '').split(' ')[0].replace(/[<>&"]/g, '')},</p><p style="font-size:15px">Your Kabutar verification code is</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;color:#ea580c;margin:12px 0">${code}</p><p style="font-size:14px;color:#475569">Valid for 15 minutes. Enter it in the app to add your ${org.kind === 'education' ? 'college' : 'workplace'} badge (<b>${org.org}</b>). Only the name ${org.org} is shown on your profile, never this email address.</p><p style="font-size:13px;color:#94a3b8">If you did not ask for this, ignore this email.</p></div>`,
    });
    res.json({ sent: true, org: org.org, kind: org.kind, expiresAt: user.workPending.expiresAt });
  } catch (err) {
    console.error("[work-badge] send failed:", err.message);
    res.status(err.status || 500).json({ message: err.status === 503 ? err.message : 'Could not send the code. Check the address and try again.' });
  }
});

// POST /api/work-badge/verify { code }
router.post('/verify', protect, async (req, res) => {
  try {
    const code = String(req.body?.code || '').replace(/\D/g, '');
    const user = await User.findById(req.user._id).select('+workPending');
    const p = user.workPending;
    if (!p?.codeHash) return res.status(400).json({ message: 'Ask for a code first' });
    if (new Date(p.expiresAt).getTime() < Date.now()) return res.status(400).json({ message: 'That code has expired. Ask for a new one.' });
    if ((p.attempts || 0) >= MAX_ATTEMPTS) return res.status(429).json({ message: 'Too many wrong tries. Ask for a new code.' });
    if (hash(code, user._id) !== p.codeHash) {
      user.workPending.attempts = (p.attempts || 0) + 1;
      user.markModified('workPending');
      await user.save();
      return res.status(400).json({ message: 'That code is not right' });
    }
    const domain = p.email.split('@')[1];
    const org = orgFromDomain(domain);
    user.work = { email: p.email, domain, org: org.org, kind: org.kind, verifiedAt: new Date() };
    user.workPending = undefined;
    await user.save();
    res.json({ badge: publicBadge(user.work) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// DELETE /api/work-badge — remove the badge
router.delete('/', protect, async (req, res) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $unset: { work: 1, workPending: 1 } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
