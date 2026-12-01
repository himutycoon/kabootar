// Outgoing email (currently only workplace badge codes). Off until one of these is set:
//
//   1. Brevo (recommended, free 300 emails/day, no domain needed — just verify your sender email):
//        BREVO_API_KEY, MAIL_FROM (e.g. "Kabutar <you@gmail.com>", must be a verified sender in Brevo)
//   2. Resend (needs a verified domain to email anyone other than yourself):
//        RESEND_API_KEY, MAIL_FROM (e.g. "Kabutar <no-reply@kabutar.in>")
//   3. SMTP: SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, MAIL_FROM
//
// Render's free plan blocks outgoing SMTP ports (25, 465, 587), so SMTP times out there.
// Brevo and Resend send over HTTPS and work on any host.
let transport = null;

const provider = () => {
  if (process.env.BREVO_API_KEY) return 'brevo';
  if (process.env.RESEND_API_KEY) return 'resend';
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return 'smtp';
  return null;
};
const mailerReady = () => Boolean(provider());

// "Kabutar <a@b.com>" -> { name: 'Kabutar', email: 'a@b.com' }
function parseFrom(from) {
  const m = String(from || '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || 'Kabutar', email: m[2].trim() } : { name: 'Kabutar', email: String(from || '').trim() };
}

async function postJson(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`${url} responded ${res.status}: ${detail.slice(0, 300)}`);
  }
  return res.json().catch(() => ({}));
}

function getTransport() {
  if (transport) return transport;
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
  });
  return transport;
}

async function sendMail({ to, subject, text, html }) {
  const via = provider();
  if (!via) throw Object.assign(new Error('Email is not set up yet'), { status: 503 });
  const from = process.env.MAIL_FROM || process.env.SMTP_USER || '';

  if (via === 'brevo') {
    const sender = parseFrom(from);
    if (!sender.email) throw new Error('MAIL_FROM is required for Brevo');
    return postJson('https://api.brevo.com/v3/smtp/email', { 'api-key': process.env.BREVO_API_KEY },
      { sender, to: [{ email: to }], subject, textContent: text, htmlContent: html });
  }
  if (via === 'resend') {
    if (!from) throw new Error('MAIL_FROM is required for Resend');
    return postJson('https://api.resend.com/emails', { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      { from, to: [to], subject, text, html });
  }
  return getTransport().sendMail({ from, to, subject, text, html });
}

module.exports = { mailerReady, sendMail, parseFrom };
