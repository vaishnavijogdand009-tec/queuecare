const Notification = require('../models/Notification');
const { toNotificationDto } = require('../utils/dto');
const { emitToUser } = require('../socket');
const { pushToUser } = require('./push');

// Stores an in-app notification, pushes it to the user's live sockets, and sends a push
// notification to their phone. Failures here must never break the main operation.
async function notifyUser({ userId, type, title, body, relatedEntityId }) {
  try {
    const doc = await Notification.create({ userId, type, title, body, relatedEntityId });
    emitToUser(userId, 'notification:new', toNotificationDto(doc));
    // Not awaited: the HTTP request should not wait for the push service.
    pushToUser(userId, { title, body, data: { type, relatedEntityId: relatedEntityId ? String(relatedEntityId) : null } });
  } catch (err) {
    console.error('Failed to create notification', err.message);
  }
}

module.exports = { notifyUser };
