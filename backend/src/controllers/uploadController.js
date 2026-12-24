const Provider = require('../models/Provider');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { createUploadSignature } = require('../services/cloudinaryAssets');

const signature = asyncHandler(async (req, res) => {
  const provider = await Provider.findOne({ ownerUserId: req.user._id });
  if (!provider) throw ApiError.notFound('Create your organisation profile before uploading images', 'PROVIDER_NOT_FOUND');
  const data = createUploadSignature(provider._id, req.body.purpose);
  res.json({ data });
});

module.exports = { signature };
