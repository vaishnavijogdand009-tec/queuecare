const Token = require('../models/Token');
const Provider = require('../models/Provider');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { loadOwnedProvider } = require('../middleware/auth');
const tokenService = require('../services/tokenService');

const create = asyncHandler(async (req, res) => {
  // customerId is always taken from the JWT. tokenNumber and position are server-assigned.
  const { providerId, serviceId, idempotencyKey } = req.body;
  const { token, created } = await tokenService.createToken({ customer: req.user, providerId, serviceId, idempotencyKey });
  res.status(created ? 201 : 200).json({
    data: await tokenService.buildTokenDto(token),
    message: created ? 'Token booked' : 'Token already booked',
  });
});

const getOne = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.tokenId);
  if (!token) throw ApiError.notFound('Token not found');
  let allowed = String(token.customerId) === String(req.user._id);
  if (!allowed && req.user.role === 'provider') {
    const provider = await Provider.findOne({ ownerUserId: req.user._id }).select('_id');
    allowed = Boolean(provider) && String(provider._id) === String(token.providerId);
  }
  // Same response for "missing" and "not yours" so private records are not revealed.
  if (!allowed) throw ApiError.notFound('Token not found');
  res.json({ data: await tokenService.buildTokenDto(token) });
});

const updateStatus = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.tokenId).select('providerId');
  if (!token) throw ApiError.notFound('Token not found');
  const provider = await loadOwnedProvider(req.user, token.providerId);
  const updated = await tokenService.updateStatus({ provider, tokenId: req.params.tokenId, status: req.body.status });
  res.json({ data: await tokenService.buildTokenDto(updated), message: `Token marked ${updated.status}` });
});

const cancel = asyncHandler(async (req, res) => {
  const updated = await tokenService.cancelByCustomer({ customer: req.user, tokenId: req.params.tokenId });
  res.json({ data: await tokenService.buildTokenDto(updated), message: 'Token cancelled' });
});

module.exports = { create, getOne, updateStatus, cancel };
