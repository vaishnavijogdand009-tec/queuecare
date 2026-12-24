const mongoose = require('mongoose');
const env = require('../config/env');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const Token = require('../models/Token');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const escapeRegex = require('../utils/escapeRegex');
const { isValidCoordinate, toGeoPoint } = require('../utils/geo');
const { toProviderDto, toServiceDto, toAppointmentDto, toSlotDto } = require('../utils/dto');
const { loadOwnedProvider } = require('../middleware/auth');
const { verifyUploadedAsset, deleteAsset } = require('../services/cloudinaryAssets');
const tokenService = require('../services/tokenService');

const isOwner = (req, provider) => req.user && String(provider.ownerUserId) === String(req.user._id);

async function withServiceNames(providers) {
  if (providers.length === 0) return [];
  const services = await Service.find({ providerId: { $in: providers.map((p) => p._id) }, isActive: true })
    .select('providerId name')
    .limit(500);
  const byProvider = new Map();
  services.forEach((s) => {
    const key = String(s.providerId);
    byProvider.set(key, [...(byProvider.get(key) || []), s.name]);
  });
  return providers.map((p) => ({ provider: p, serviceNames: (byProvider.get(String(p._id)) || []).slice(0, 3) }));
}

const create = asyncHandler(async (req, res) => {
  const existing = await Provider.exists({ ownerUserId: req.user._id });
  if (existing) throw ApiError.conflict('You already have an organisation profile', 'PROVIDER_EXISTS');
  const { organisationName, category, description, phone, address } = req.body;
  const provider = await Provider.create({
    ownerUserId: req.user._id,
    organisationName,
    category,
    description,
    phone,
    address,
  });
  res.status(201).json({ data: toProviderDto(provider), message: 'Organisation profile created' });
});

const mine = asyncHandler(async (req, res) => {
  const provider = await Provider.findOne({ ownerUserId: req.user._id });
  if (!provider) throw ApiError.notFound('You have not created an organisation profile yet', 'PROVIDER_NOT_FOUND');
  res.json({ data: toProviderDto(provider) });
});

const getOne = asyncHandler(async (req, res) => {
  const provider = await Provider.findById(req.params.providerId);
  const visible = provider && (isOwner(req, provider) || (provider.isActive && provider.location && provider.location.coordinates));
  if (!visible) throw ApiError.notFound('Provider not found');
  res.json({ data: toProviderDto(provider) });
});

const update = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const { profileImagePublicId, ...fields } = req.body;
  Object.assign(provider, fields);

  let oldPublicId = null;
  if (profileImagePublicId) {
    const asset = await verifyUploadedAsset(provider._id, 'profile', profileImagePublicId);
    oldPublicId = provider.profileImagePublicId;
    provider.profileImageUrl = asset.imageUrl;
    provider.profileImagePublicId = asset.imagePublicId;
  }
  await provider.save();
  // Replace safely: the new image is stored first, the old asset is removed afterwards.
  if (oldPublicId && oldPublicId !== provider.profileImagePublicId) await deleteAsset(oldPublicId);
  res.json({ data: toProviderDto(provider), message: 'Profile updated' });
});

const updateLocation = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const { longitude, latitude, address } = req.body;
  if (!isValidCoordinate(longitude, latitude)) throw ApiError.badRequest('Invalid coordinates', undefined, 'INVALID_COORDINATES');
  provider.location = toGeoPoint(longitude, latitude);
  if (address) provider.address = { ...(provider.address ? provider.address.toObject() : {}), ...address };
  await provider.save();
  res.json({ data: toProviderDto(provider), message: 'Location saved' });
});

const search = asyncHandler(async (req, res) => {
  const { q, category, area, page, limit } = req.query;
  const filter = { isActive: true, 'location.coordinates': { $exists: true } };
  if (category) filter.category = category;
  if (area) {
    const rx = new RegExp(escapeRegex(area), 'i');
    filter.$and = [{ $or: [{ 'address.area': rx }, { 'address.city': rx }, { 'address.postalCode': rx }, { 'address.line1': rx }] }];
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const serviceProviderIds = await Service.distinct('providerId', { isActive: true, name: rx });
    filter.$or = [{ organisationName: rx }, { _id: { $in: serviceProviderIds } }];
  }
  const [providers, total] = await Promise.all([
    Provider.find(filter).sort({ organisationName: 1 }).skip((page - 1) * limit).limit(limit),
    Provider.countDocuments(filter),
  ]);
  const items = (await withServiceNames(providers)).map((i) => toProviderDto(i.provider, { serviceNames: i.serviceNames }));
  res.json({ data: items, meta: { page, limit, total, hasMore: page * limit < total } });
});

const nearby = asyncHandler(async (req, res) => {
  const { lng, lat, radius, limit, category } = req.query;
  if (!isValidCoordinate(lng, lat)) throw ApiError.badRequest('Invalid coordinates', undefined, 'INVALID_COORDINATES');
  const maxDistance = Math.min(radius, env.maxNearbyRadius);
  const query = { isActive: true };
  if (category) query.category = category;
  // $geoNear returns straight-line distance, not road distance.
  const docs = await Provider.aggregate([
    {
      $geoNear: {
        near: toGeoPoint(lng, lat),
        distanceField: 'distanceMeters',
        maxDistance,
        spherical: true,
        query,
      },
    },
    { $limit: limit },
  ]);
  const withNames = await withServiceNames(docs);
  const items = withNames.map((i) =>
    toProviderDto(i.provider, { serviceNames: i.serviceNames, distanceMeters: Math.round(i.provider.distanceMeters) })
  );
  res.json({ data: items, meta: { radius: maxDistance, count: items.length, distanceType: 'straight-line' } });
});

const listServices = asyncHandler(async (req, res) => {
  const provider = await Provider.findById(req.params.providerId);
  if (!provider) throw ApiError.notFound('Provider not found');
  const owner = isOwner(req, provider);
  if (!owner && !provider.isActive) throw ApiError.notFound('Provider not found');
  const filter = { providerId: provider._id };
  if (!(owner && req.query.includeInactive)) filter.isActive = true;
  const services = await Service.find(filter).sort({ createdAt: -1 }).limit(200);
  res.json({ data: services.map((s) => toServiceDto(s)) });
});

const createService = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  // New services are always drafts. They are published after an image is attached.
  const service = await Service.create({ ...req.body, providerId: provider._id, isActive: false });
  res.status(201).json({ data: toServiceDto(service), message: 'Service saved as a draft. Add an image to publish it.' });
});

const queue = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const tokens = await tokenService.listQueue({ provider, serviceId: req.query.serviceId });
  res.json({ data: tokens });
});

const callNext = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const token = await tokenService.callNext({ provider, serviceId: req.body.serviceId });
  res.json({ data: await tokenService.buildTokenDto(token), message: `Token #${token.tokenNumber} called` });
});

const appointments = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const { from, to, status, serviceId, page, limit } = req.query;
  const filter = { providerId: provider._id };
  if (status) filter.status = status;
  if (serviceId) filter.serviceId = serviceId;
  if (from || to) filter.slotStart = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort({ slotStart: 1 }).skip((page - 1) * limit).limit(limit).populate('customerId', 'name phone').populate('serviceId', 'name'),
    Appointment.countDocuments(filter),
  ]);
  const data = items.map((a) =>
    toAppointmentDto(a, {
      customerId: String(a.customerId._id),
      serviceId: String(a.serviceId._id),
      customerName: a.customerId.name,
      customerPhone: a.customerId.phone || null,
      serviceName: a.serviceId.name,
    })
  );
  res.json({ data, meta: { page, limit, total, hasMore: page * limit < total } });
});

const slots = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const { serviceId, from, to } = req.query;
  const filter = { providerId: provider._id, start: { $gte: from, $lt: to } };
  if (serviceId) filter.serviceId = serviceId;
  const items = await Slot.find(filter).sort({ start: 1 }).limit(300);
  res.json({ data: items.map(toSlotDto) });
});

const dashboard = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const queueDate = tokenService.todayQueueDate();
  const now = new Date();
  const [tokenAgg, upcomingAppointments, services] = await Promise.all([
    Token.aggregate([
      { $match: { providerId: provider._id, queueDate } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Appointment.countDocuments({ providerId: provider._id, slotStart: { $gte: now }, status: { $in: ['Booked', 'Confirmed'] } }),
    Service.find({ providerId: provider._id }).select('isActive imageUrl'),
  ]);
  const today = { Waiting: 0, Called: 0, Serving: 0, Completed: 0, Cancelled: 0, 'No-show': 0 };
  tokenAgg.forEach((row) => { today[row._id] = row.count; });
  res.json({
    data: {
      queueDate,
      today,
      upcomingAppointments,
      services: {
        active: services.filter((s) => s.isActive).length,
        drafts: services.filter((s) => !s.isActive).length,
        missingImage: services.filter((s) => !s.imageUrl).length,
      },
      setup: { hasLocation: Boolean(provider.location && provider.location.coordinates), isActive: provider.isActive },
    },
  });
});

const reportSummary = asyncHandler(async (req, res) => {
  const provider = await loadOwnedProvider(req.user, req.params.providerId);
  const to = req.query.to || new Date();
  const from = req.query.from || new Date(to.getTime() - 7 * 24 * 3600 * 1000);
  if (from >= to) throw ApiError.badRequest('"from" must be before "to"');
  if (to.getTime() - from.getTime() > 92 * 24 * 3600 * 1000) throw ApiError.badRequest('Date range cannot exceed 92 days');

  const match = { providerId: provider._id, createdAt: { $gte: from, $lt: to } };
  const [byStatus, byService, byDay, waitAgg, apptByStatus] = await Promise.all([
    Token.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Token.aggregate([{ $match: match }, { $group: { _id: '$serviceId', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 20 }]),
    Token.aggregate([{ $match: match }, { $group: { _id: '$queueDate', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Token.aggregate([
      { $match: { ...match, calledAt: { $ne: null } } },
      { $group: { _id: null, avgMs: { $avg: { $subtract: ['$calledAt', '$createdAt'] } } } },
    ]),
    Appointment.aggregate([
      { $match: { providerId: provider._id, slotStart: { $gte: from, $lt: to } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);
  const services = await Service.find({ _id: { $in: byService.map((r) => r._id) } }).select('name');
  const names = new Map(services.map((s) => [String(s._id), s.name]));
  const toMap = (rows) => rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});

  res.json({
    data: {
      range: { from, to },
      tokens: {
        total: byStatus.reduce((n, r) => n + r.count, 0),
        byStatus: toMap(byStatus),
        byService: byService.map((r) => ({ serviceId: String(r._id), name: names.get(String(r._id)) || 'Removed service', count: r.count })),
        byDay: byDay.map((r) => ({ date: r._id, count: r.count })),
        averageWaitMinutes: waitAgg[0] ? Math.round(waitAgg[0].avgMs / 60000) : null,
      },
      appointments: { total: apptByStatus.reduce((n, r) => n + r.count, 0), byStatus: toMap(apptByStatus) },
    },
  });
});

module.exports = {
  create, mine, getOne, update, updateLocation, search, nearby, listServices, createService,
  queue, callNext, appointments, slots, dashboard, reportSummary,
};
