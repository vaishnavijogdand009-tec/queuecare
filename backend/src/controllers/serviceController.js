const Service = require('../models/Service');
const Provider = require('../models/Provider');
const Token = require('../models/Token');
const Appointment = require('../models/Appointment');
const Slot = require('../models/Slot');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { toServiceDto, toProviderDto, toSlotDto } = require('../utils/dto');
const { loadOwnedProvider } = require('../middleware/auth');
const { verifyUploadedAsset, deleteAsset } = require('../services/cloudinaryAssets');
const appointmentService = require('../services/appointmentService');

async function loadOwnedService(user, serviceId) {
  const service = await Service.findById(serviceId);
  if (!service) throw ApiError.notFound('Service not found');
  const provider = await loadOwnedProvider(user, service.providerId);
  return { service, provider };
}

const getOne = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.serviceId);
  if (!service) throw ApiError.notFound('Service not found');
  const provider = await Provider.findById(service.providerId);
  const owner = req.user && provider && String(provider.ownerUserId) === String(req.user._id);
  if (!owner && (!service.isActive || !provider || !provider.isActive)) throw ApiError.notFound('Service not found');
  res.json({ data: { service: toServiceDto(service), provider: toProviderDto(provider) } });
});

const update = asyncHandler(async (req, res) => {
  const { service } = await loadOwnedService(req.user, req.params.serviceId);
  const { imagePublicId, ...fields } = req.body;
  Object.assign(service, fields);

  let oldPublicId = null;
  if (imagePublicId) {
    const asset = await verifyUploadedAsset(service.providerId, 'service', imagePublicId);
    oldPublicId = service.imagePublicId;
    service.imageUrl = asset.imageUrl;
    service.imagePublicId = asset.imagePublicId;
  }
  if (service.isActive && !service.imageUrl) {
    throw ApiError.badRequest('Upload a service image before publishing', undefined, 'IMAGE_REQUIRED');
  }
  await service.save();
  if (oldPublicId && oldPublicId !== service.imagePublicId) await deleteAsset(oldPublicId);
  res.json({ data: toServiceDto(service), message: 'Service updated' });
});

const remove = asyncHandler(async (req, res) => {
  const { service } = await loadOwnedService(req.user, req.params.serviceId);
  const [tokens, appointments] = await Promise.all([
    Token.exists({ serviceId: service._id }),
    Appointment.exists({ serviceId: service._id }),
  ]);
  // History references this service, so deactivate instead of deleting.
  if (tokens || appointments) {
    service.isActive = false;
    await service.save();
    return res.json({ data: { deactivated: true }, message: 'Service has history, so it was deactivated instead of deleted' });
  }
  await Slot.deleteMany({ serviceId: service._id });
  await service.deleteOne();
  await deleteAsset(service.imagePublicId);
  return res.json({ data: { deleted: true }, message: 'Service deleted' });
});

const listSlots = asyncHandler(async (req, res) => {
  const { date, from, to } = req.query;
  let start = from;
  let end = to;
  if (!start || !end) {
    if (date) {
      start = new Date(`${date}T00:00:00.000Z`);
      end = new Date(start.getTime() + 24 * 3600 * 1000);
    } else {
      start = new Date();
      end = new Date(start.getTime() + 7 * 24 * 3600 * 1000);
    }
  }
  if (end <= start || end.getTime() - start.getTime() > 14 * 24 * 3600 * 1000) {
    throw ApiError.badRequest('Invalid date range (maximum 14 days)');
  }
  const slots = await appointmentService.listOpenSlots({ serviceId: req.params.serviceId, from: start, to: end });
  res.json({ data: slots.map(toSlotDto) });
});

const createSlots = asyncHandler(async (req, res) => {
  const { service, provider } = await loadOwnedService(req.user, req.params.serviceId);
  const { start, end, slotMinutes } = req.body;
  const result = await appointmentService.createSlots({ provider, serviceId: service._id, start, end, slotMinutes });
  res.status(201).json({ data: result, message: `${result.created} slot(s) created` });
});

module.exports = { getOne, update, remove, listSlots, createSlots };
