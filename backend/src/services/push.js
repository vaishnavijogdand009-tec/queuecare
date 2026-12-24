const env = require('../config/env');
const User = require('../models/User');
const { buildMessages, chunk, tokensToRemove } = require('../utils/push');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

async function postBatch(messages) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(env.expoAccessToken ? { Authorization: `Bearer ${env.expoAccessToken}` } : {}),
      },
      body: JSON.stringify(messages),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`Expo push responded ${res.status}`);
    return json && json.data;
  } finally {
    clearTimeout(timer);
  }
}

// Best effort. A failed push must never break the request that triggered it, so errors are logged
// and swallowed. Tokens Expo reports as dead are removed.
async function pushToUser(userId, { title, body, data }) {
  if (!env.pushEnabled) return;
  try {
    const user = await User.findById(userId).select('pushTokens');
    if (!user || user.pushTokens.length === 0) return;
    const messages = buildMessages(
      user.pushTokens.map((t) => t.token),
      { title, body, data }
    );
    for (const batch of chunk(messages)) {
      const tickets = await postBatch(batch);
      const dead = tokensToRemove(batch, tickets);
      if (dead.length) await User.updateOne({ _id: user._id }, { $pull: { pushTokens: { token: { $in: dead } } } });
    }
  } catch (err) {
    console.error('Push notification failed:', err.message);
  }
}

module.exports = { pushToUser };
