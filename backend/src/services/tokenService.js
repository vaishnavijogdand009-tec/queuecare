const env = require('../config/env');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const Token = require('../models/Token');
const Counter = require('../models/Counter');
const QueueEvent = require('../models/QueueEvent');
const ApiError = require('../utils/ApiError');
const { ACTIVE_TOKEN_STATUS } = require('../utils/constants');
const { queueDateFor } = require('../utils/queueDate');
const { isOpenAt } = require('../utils/availability');
const { canTokenTransition } = require('../utils/transitions');
const { toTokenDto } = require('../utils/dto');
const { notifyUser } = require('./notify');
const { emitToUser, emitToProvider, emitToQueue } = require('../socket');

const todayQueueDate = () => queueDateFor(new Date(), env.queueTimezone);

// Atomic sequence per provider/service/day. A concurrent first insert can hit a duplicate key
// on the counter document, so retry once.
async function nextTokenNumber(providerId, serviceId, queueDate) {
  const key = `${providerId}:${serviceId}:${queueDate}`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { _id: key },
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      return counter.seq;
    } catch (err) {
      if (err.code !== 11000 || attempt === 2) throw err;
    }
  }
  throw new Error('Could not allocate token number');
}

async function logEvent({ token, eventType, actorUserId, metadata }) {
  try {
    await QueueEvent.create({
      providerId: token.providerId,
      serviceId: token.serviceId,
      tokenId: token._id,
      eventType,
      actorUserId,
      metadata,
    });
  } catch (err) {
    console.error('Failed to write queue event', err.message);
  }
}

// Queue position and an honest, approximate wait estimate. The estimate is null when the
// provider has not supplied a service duration, so the app never shows false precision.
async function queueInfo(token, service) {
  const base = { providerId: token.providerId, serviceId: token.serviceId, queueDate: token.queueDate };
  const [lastCalled, waitingCount] = await Promise.all([
    Token.findOne({ ...base, calledAt: { $ne: null } }).sort({ tokenNumber: -1 }).select('tokenNumber'),
    Token.countDocuments({ ...base, status: 'Waiting' }),
  ]);

  let position = null;
  let estimatedWaitMinutes = null;
  if (token.status === 'Waiting') {
    const [ahead, inProgress] = await Promise.all([
      Token.countDocuments({ ...base, status: 'Waiting', tokenNumber: { $lt: token.tokenNumber } }),
      Token.countDocuments({ ...base, status: { $in: ['Called', 'Serving'] } }),
    ]);
    position = ahead + 1;
    if (service && service.estimatedDurationMinutes) {
      estimatedWaitMinutes = (ahead + inProgress) * service.estimatedDurationMinutes;
    }
  } else if (token.status === 'Called' || token.status === 'Serving') {
    position = 0;
    estimatedWaitMinutes = 0;
  }

  return {
    position,
    estimatedWaitMinutes,
    estimateIsApproximate: true,
    nowServing: lastCalled ? lastCalled.tokenNumber : null,
    waitingCount,
  };
}

async function buildTokenDto(token) {
  const [provider, service] = await Promise.all([
    Provider.findById(token.providerId).select('organisationName category'),
    Service.findById(token.serviceId).select('name estimatedDurationMinutes imageUrl'),
  ]);
  const info = await queueInfo(token, service);
  return toTokenDto(token, {
    providerName: provider ? provider.organisationName : null,
    serviceName: service ? service.name : null,
    ...info,
  });
}

async function broadcast(token, { notify } = {}) {
  const dto = await buildTokenDto(token);
  emitToUser(token.customerId, 'token:updated', dto);
  emitToProvider(token.providerId, 'queue:changed', {
    serviceId: String(token.serviceId),
    tokenId: String(token._id),
  });
  emitToQueue(token.serviceId, token.queueDate, 'queue:updated', {
    serviceId: String(token.serviceId),
    nowServing: dto.nowServing,
    waitingCount: dto.waitingCount,
  });
  if (notify) await notifyUser({ userId: token.customerId, relatedEntityId: token._id, type: 'token', ...notify });
  return dto;
}

async function createToken({ customer, providerId, serviceId, idempotencyKey }) {
  if (idempotencyKey) {
    const existing = await Token.findOne({ customerId: customer._id, idempotencyKey });
    if (existing) return { token: existing, created: false };
  }

  const provider = await Provider.findById(providerId);
  if (!provider || !provider.isActive || !provider.location || !provider.location.coordinates) {
    throw ApiError.notFound('This provider is not available', 'PROVIDER_UNAVAILABLE');
  }
  const service = await Service.findOne({ _id: serviceId, providerId: provider._id });
  if (!service || !service.isActive) throw ApiError.notFound('This service is not available', 'SERVICE_UNAVAILABLE');
  if (!service.supportsTokens) throw ApiError.badRequest('This service does not offer tokens', undefined, 'TOKENS_NOT_SUPPORTED');

  if (env.enforceServiceHours && !isOpenAt(service.availability, new Date(), env.queueTimezone)) {
    throw ApiError.conflict('This service is not accepting tokens right now', 'SERVICE_CLOSED');
  }

  const queueDate = todayQueueDate();
  const duplicate = await Token.findOne({
    customerId: customer._id,
    serviceId: service._id,
    queueDate,
    status: { $in: ACTIVE_TOKEN_STATUS },
  });
  if (duplicate) throw ApiError.conflict('You already have an active token for this service', 'DUPLICATE_ACTIVE_TOKEN');

  const tokenNumber = await nextTokenNumber(provider._id, service._id, queueDate);
  let token;
  try {
    token = await Token.create({
      customerId: customer._id,
      providerId: provider._id,
      serviceId: service._id,
      queueDate,
      tokenNumber,
      status: 'Waiting',
      idempotencyKey,
    });
  } catch (err) {
    // Two identical retries raced: return the winner instead of failing.
    if (err.code === 11000 && idempotencyKey) {
      const existing = await Token.findOne({ customerId: customer._id, idempotencyKey });
      if (existing) return { token: existing, created: false };
    }
    throw err;
  }

  await logEvent({ token, eventType: 'TOKEN_CREATED', actorUserId: customer._id });
  await broadcast(token);
  return { token, created: true };
}

async function callNext({ provider, serviceId }) {
  const service = await Service.findOne({ _id: serviceId, providerId: provider._id });
  if (!service) throw ApiError.notFound('Service not found');

  const token = await Token.findOneAndUpdate(
    { providerId: provider._id, serviceId: service._id, queueDate: todayQueueDate(), status: 'Waiting' },
    { $set: { status: 'Called', calledAt: new Date() } },
    { sort: { tokenNumber: 1 }, new: true }
  );
  if (!token) throw ApiError.notFound('No customers are waiting in this queue', 'QUEUE_EMPTY');

  await logEvent({ token, eventType: 'TOKEN_CALLED', actorUserId: provider.ownerUserId });
  await broadcast(token, {
    notify: {
      title: `Token #${token.tokenNumber} is being called`,
      body: `${provider.organisationName} is ready for you for ${service.name}. Please proceed to the counter.`,
    },
  });
  return token;
}

async function updateStatus({ provider, tokenId, status }) {
  const token = await Token.findById(tokenId);
  if (!token) throw ApiError.notFound('Token not found');
  if (String(token.providerId) !== String(provider._id)) throw ApiError.forbidden('This token is not in your queue');
  if (!canTokenTransition(token.status, status)) {
    throw ApiError.conflict(`A ${token.status} token cannot be changed to ${status}`, 'INVALID_TRANSITION');
  }

  const set = { status };
  if (status === 'Called') set.calledAt = new Date();
  if (['Completed', 'Cancelled', 'No-show'].includes(status)) set.completedAt = new Date();

  // Conditional on the status we validated, so a concurrent change cannot be overwritten.
  const updated = await Token.findOneAndUpdate({ _id: token._id, status: token.status }, { $set: set }, { new: true });
  if (!updated) throw ApiError.conflict('The token was changed by someone else. Refresh and try again.', 'STALE_STATE');

  await logEvent({ token: updated, eventType: `TOKEN_${status.toUpperCase().replace('-', '_')}`, actorUserId: provider.ownerUserId });
  await broadcast(updated, {
    notify: { title: `Token #${updated.tokenNumber}: ${status}`, body: `Your token status is now ${status}.` },
  });
  return updated;
}

async function cancelByCustomer({ customer, tokenId }) {
  const token = await Token.findById(tokenId);
  if (!token || String(token.customerId) !== String(customer._id)) throw ApiError.notFound('Token not found');
  const updated = await Token.findOneAndUpdate(
    { _id: token._id, status: 'Waiting' },
    { $set: { status: 'Cancelled', completedAt: new Date() } },
    { new: true }
  );
  if (!updated) throw ApiError.conflict('Only a waiting token can be cancelled', 'INVALID_TRANSITION');
  await logEvent({ token: updated, eventType: 'TOKEN_CANCELLED_BY_CUSTOMER', actorUserId: customer._id });
  await broadcast(updated);
  return updated;
}

async function listQueue({ provider, serviceId }) {
  const service = await Service.findOne({ _id: serviceId, providerId: provider._id });
  if (!service) throw ApiError.notFound('Service not found');
  const queueDate = todayQueueDate();
  const tokens = await Token.find({
    providerId: provider._id,
    serviceId: service._id,
    queueDate,
    status: { $in: ACTIVE_TOKEN_STATUS },
  })
    .sort({ tokenNumber: 1 })
    .limit(200)
    .populate('customerId', 'name');
  return tokens.map((t) =>
    toTokenDto(t, { customerId: String(t.customerId._id), customerName: t.customerId.name })
  );
}

module.exports = {
  createToken,
  callNext,
  updateStatus,
  cancelByCustomer,
  listQueue,
  buildTokenDto,
  todayQueueDate,
};
