const Token = require('../models/Token');
const Appointment = require('../models/Appointment');
const Notification = require('../models/Notification');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ACTIVE_TOKEN_STATUS, ACTIVE_APPOINTMENT_STATUS } = require('../utils/constants');
const { toNotificationDto } = require('../utils/dto');
const { decorateTokens, decorateAppointments } = require('../services/decorate');

const meta = (page, limit, total) => ({ page, limit, total, hasMore: page * limit < total });

const tokens = asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const filter = { customerId: req.user._id };
  if (status === 'active') filter.status = { $in: ACTIVE_TOKEN_STATUS };
  const [items, total] = await Promise.all([
    Token.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Token.countDocuments(filter),
  ]);
  res.json({ data: await decorateTokens(items), meta: meta(page, limit, total) });
});

const appointments = asyncHandler(async (req, res) => {
  const { upcoming, page, limit } = req.query;
  const filter = { customerId: req.user._id };
  if (upcoming) {
    filter.status = { $in: ACTIVE_APPOINTMENT_STATUS };
    filter.slotStart = { $gte: new Date() };
  }
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort({ slotStart: upcoming ? 1 : -1 }).skip((page - 1) * limit).limit(limit),
    Appointment.countDocuments(filter),
  ]);
  res.json({ data: await decorateAppointments(items), meta: meta(page, limit, total) });
});

// Only the current customer's records are ever queried, so history cannot leak other users' data.
const history = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const take = page * limit;
  const [tokenDocs, apptDocs, tokenTotal, apptTotal] = await Promise.all([
    Token.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(take),
    Appointment.find({ customerId: req.user._id }).sort({ createdAt: -1 }).limit(take),
    Token.countDocuments({ customerId: req.user._id }),
    Appointment.countDocuments({ customerId: req.user._id }),
  ]);
  const [tokenDtos, apptDtos] = await Promise.all([decorateTokens(tokenDocs), decorateAppointments(apptDocs)]);
  const merged = [
    ...tokenDtos.map((t) => ({ type: 'token', date: t.createdAt, item: t })),
    ...apptDtos.map((a) => ({ type: 'appointment', date: a.createdAt, item: a })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));
  const total = tokenTotal + apptTotal;
  res.json({ data: merged.slice((page - 1) * limit, page * limit), meta: meta(page, limit, total) });
});

const notifications = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const filter = { userId: req.user._id };
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: { $exists: false } }),
  ]);
  res.json({ data: items.map(toNotificationDto), meta: { ...meta(page, limit, total), unreadCount } });
});

const markRead = asyncHandler(async (req, res) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, userId: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!updated) throw ApiError.notFound('Notification not found');
  res.json({ data: toNotificationDto(updated) });
});

const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ userId: req.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } });
  res.json({ data: { updated: result.modifiedCount }, message: 'All notifications marked as read' });
});

const MAX_DEVICES = 5;

// A phone belongs to whoever signed in last, so the same token is removed from any other account.
const registerPushToken = asyncHandler(async (req, res) => {
  const { token, platform } = req.body;
  await User.updateMany({ 'pushTokens.token': token, _id: { $ne: req.user._id } }, { $pull: { pushTokens: { token } } });
  const others = (req.user.pushTokens || []).filter((t) => t.token !== token);
  req.user.pushTokens = [...others, { token, platform, updatedAt: new Date() }].slice(-MAX_DEVICES);
  await req.user.save();
  res.json({ data: { registered: true }, message: 'Push notifications enabled on this device' });
});

const unregisterPushToken = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { pushTokens: { token: req.body.token } } });
  res.json({ data: { unregistered: true } });
});

module.exports = { tokens, appointments, history, notifications, markRead, markAllRead, registerPushToken, unregisterPushToken };
