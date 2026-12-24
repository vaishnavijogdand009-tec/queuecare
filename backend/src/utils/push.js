// Expo push helpers. Pure functions only: the network call lives in services/push.js.
const EXPO_TOKEN_RE = /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/;
const MAX_PER_REQUEST = 100; // Expo's documented batch limit

const isValidExpoPushToken = (token) => typeof token === 'string' && token.length <= 200 && EXPO_TOKEN_RE.test(token);

function buildMessages(tokens, { title, body, data }) {
  return tokens.filter(isValidExpoPushToken).map((to) => ({
    to,
    title: String(title).slice(0, 120),
    body: String(body).slice(0, 300),
    data: data || {},
    sound: 'default',
    priority: 'high',
    channelId: 'default',
  }));
}

function chunk(list, size = MAX_PER_REQUEST) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// Expo returns one ticket per message, in order. A DeviceNotRegistered error means the app was
// uninstalled or the token rotated, so that token should be deleted.
function tokensToRemove(messages, tickets) {
  if (!Array.isArray(tickets)) return [];
  const remove = [];
  tickets.forEach((ticket, i) => {
    if (ticket && ticket.status === 'error' && ticket.details && ticket.details.error === 'DeviceNotRegistered' && messages[i]) {
      remove.push(messages[i].to);
    }
  });
  return remove;
}

module.exports = { isValidExpoPushToken, buildMessages, chunk, tokensToRemove, MAX_PER_REQUEST };
