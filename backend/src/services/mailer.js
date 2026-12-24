const env = require('../config/env');

// In-memory mailbox used by tests (MAIL_TRANSPORT=memory).
const outbox = [];
let transporter = null;

async function sendMail({ to, subject, text }) {
  const mode = env.mailTransport;

  if (mode === 'memory') {
    outbox.push({ to, subject, text });
    return;
  }

  if (mode === 'console') {
    if (env.nodeEnv === 'production') {
      // Never print secrets (reset codes) into production logs.
      console.warn('Email not sent: no SMTP server is configured (set SMTP_HOST).');
      return;
    }
    console.log(`\n[mail:console] To: ${to}\n[mail:console] Subject: ${subject}\n${text}\n`);
    return;
  }

  if (!transporter) {
    // Loaded lazily so the rest of the API works without the package being exercised.
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    });
  }
  await transporter.sendMail({ from: env.mailFrom, to, subject, text });
}

async function sendResetCode(to, code, minutes) {
  await sendMail({
    to,
    subject: 'Your QueueCare password reset code',
    text:
      `Your QueueCare password reset code is ${code}.\n\n` +
      `It expires in ${minutes} minutes and can be used once.\n` +
      'If you did not ask to reset your password, you can ignore this email. Your password has not changed.',
  });
}

module.exports = { sendMail, sendResetCode, outbox };
