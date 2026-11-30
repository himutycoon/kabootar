// Outgoing email (currently only workplace badge codes). Off until SMTP settings are set:
//   SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, MAIL_FROM (e.g. "Kabutar <no-reply@kabutar.in>")
// With Gmail, use an App Password (Google Account > Security > App passwords), host smtp.gmail.com, port 465.
let transport = null;

const mailerReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

function getTransport() {
  if (transport) return transport;
  const nodemailer = require('nodemailer');
  const port = Number(process.env.SMTP_PORT || 465);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transport;
}

async function sendMail({ to, subject, text, html }) {
  if (!mailerReady()) throw Object.assign(new Error('Email is not set up yet'), { status: 503 });
  return getTransport().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text, html });
}

module.exports = { mailerReady, sendMail };
