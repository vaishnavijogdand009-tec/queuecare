// A JWT issued before the password last changed must stop working (for example after a reset).
// `iat` is in seconds. A token issued in the same second as the change is still accepted.
function isTokenStale(iatSeconds, passwordChangedAt) {
  if (!passwordChangedAt) return false;
  if (typeof iatSeconds !== 'number') return true;
  return iatSeconds < Math.floor(new Date(passwordChangedAt).getTime() / 1000);
}

module.exports = { isTokenStale };
