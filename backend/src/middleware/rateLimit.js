const rateLimit = require('express-rate-limit');

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message } },
  });

module.exports = {
  globalLimiter: make(60 * 1000, 300, 'Too many requests. Please slow down.'),
  authLimiter: make(15 * 60 * 1000, 30, 'Too many sign-in attempts. Try again in a few minutes.'),
  tokenLimiter: make(60 * 1000, 20, 'Too many token requests. Please wait a moment.'),
  uploadLimiter: make(60 * 1000, 20, 'Too many upload requests. Please wait a moment.'),
  forgotLimiter: make(15 * 60 * 1000, 5, 'Too many reset requests. Try again in a few minutes.'),
  resetLimiter: make(15 * 60 * 1000, 20, 'Too many attempts. Try again in a few minutes.'),
  publicLimiter: make(60 * 1000, 120, 'Too many searches. Please slow down.'),
};
