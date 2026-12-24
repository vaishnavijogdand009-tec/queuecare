const { Server } = require('socket.io');
const env = require('../config/env');
const Provider = require('../models/Provider');
const Token = require('../models/Token');
const { userFromToken } = require('../middleware/auth');
const { queueDateFor } = require('../utils/queueDate');
const { ACTIVE_TOKEN_STATUS } = require('../utils/constants');

let io = null;

const userRoom = (userId) => `user:${userId}`;
const providerRoom = (providerId) => `provider:${providerId}`;
const queueRoom = (serviceId, queueDate) => `queue:${serviceId}:${queueDate}`;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',') },
  });

  // Authenticate the handshake. Unauthenticated sockets are rejected.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('UNAUTHORIZED'));
      socket.data.user = await userFromToken(token);
      return next();
    } catch (err) {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user;
    socket.join(userRoom(user._id));

    // Room names are derived on the server. Client-supplied names are never trusted.
    if (user.role === 'provider') {
      const provider = await Provider.findOne({ ownerUserId: user._id }).select('_id');
      if (provider) socket.join(providerRoom(provider._id));
    }

    // A customer may follow a queue only while holding an active token in it.
    socket.on('queue:join', async (payload, ack) => {
      try {
        const serviceId = payload && payload.serviceId;
        if (!/^[a-f\d]{24}$/i.test(String(serviceId))) throw new Error('INVALID_SERVICE');
        const queueDate = queueDateFor(new Date(), env.queueTimezone);
        const hasToken = await Token.exists({
          customerId: user._id,
          serviceId,
          queueDate,
          status: { $in: ACTIVE_TOKEN_STATUS },
        });
        if (!hasToken) throw new Error('FORBIDDEN');
        socket.join(queueRoom(serviceId, queueDate));
        if (typeof ack === 'function') ack({ ok: true });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('queue:leave', (payload) => {
      const serviceId = payload && payload.serviceId;
      if (!/^[a-f\d]{24}$/i.test(String(serviceId))) return;
      socket.leave(queueRoom(serviceId, queueDateFor(new Date(), env.queueTimezone)));
    });
  });

  return io;
}

// Emit helpers are safe to call even when sockets are not initialised (tests, scripts).
const emit = (room, event, payload) => {
  if (io) io.to(room).emit(event, payload);
};

module.exports = {
  initSocket,
  queueRoom,
  emitToUser: (userId, event, payload) => emit(userRoom(userId), event, payload),
  emitToProvider: (providerId, event, payload) => emit(providerRoom(providerId), event, payload),
  emitToQueue: (serviceId, queueDate, event, payload) => emit(queueRoom(serviceId, queueDate), event, payload),
};
