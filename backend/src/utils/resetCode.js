// Password-reset codes: 6 digits, stored only as an HMAC so a database leak does not reveal them.
const crypto = require('crypto');

function generateCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

// Bound to the email so a code cannot be replayed against another account.
function hashCode(code, email, secret) {
  return crypto.createHmac('sha256', secret).update(`${String(email).toLowerCase()}:${code}`).digest('hex');
}

function verifyCode(code, email, secret, expectedHash) {
  if (typeof code !== 'string' || typeof expectedHash !== 'string') return false;
  const actual = Buffer.from(hashCode(code, email, secret), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

module.exports = { generateCode, hashCode, verifyCode };
