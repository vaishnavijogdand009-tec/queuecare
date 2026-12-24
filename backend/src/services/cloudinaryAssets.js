const env = require('../config/env');
const { cloudinary, isConfigured } = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');
const { ALLOWED_IMAGE_FORMATS } = require('../utils/constants');

function requireCloudinary() {
  if (!isConfigured) {
    throw ApiError.unavailable('Image storage is not configured on the server', 'STORAGE_NOT_CONFIGURED');
  }
}

const folderFor = (providerId, purpose) =>
  `queuecare/providers/${providerId}/${purpose === 'profile' ? 'profile' : 'services'}`;

// Short-lived signed upload parameters. The API secret never leaves the server.
function createUploadSignature(providerId, purpose) {
  requireCloudinary();
  const timestamp = Math.floor(Date.now() / 1000);
  const params = {
    folder: folderFor(providerId, purpose),
    timestamp,
    allowed_formats: ALLOWED_IMAGE_FORMATS.join(','),
  };
  const signature = cloudinary.utils.api_sign_request(params, env.cloudinary.apiSecret);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/image/upload`,
    fields: { ...params, api_key: env.cloudinary.apiKey, signature },
    maxBytes: env.maxImageBytes,
  };
}

// Never trust a URL or public ID sent by the client. Check the folder (ownership) and ask
// Cloudinary for the real asset: format, size and delivery URL.
async function verifyUploadedAsset(providerId, purpose, publicId) {
  requireCloudinary();
  const folder = folderFor(providerId, purpose);
  if (typeof publicId !== 'string' || !publicId.startsWith(`${folder}/`)) {
    throw ApiError.badRequest('Image does not belong to this provider', undefined, 'INVALID_IMAGE');
  }
  let resource;
  try {
    resource = await cloudinary.api.resource(publicId);
  } catch (err) {
    throw ApiError.badRequest('Uploaded image could not be found', undefined, 'INVALID_IMAGE');
  }
  if (!ALLOWED_IMAGE_FORMATS.includes(String(resource.format).toLowerCase())) {
    throw ApiError.badRequest('Unsupported image format', undefined, 'INVALID_IMAGE');
  }
  if (resource.bytes > env.maxImageBytes) {
    throw ApiError.badRequest('Image is too large', undefined, 'INVALID_IMAGE');
  }
  return { imageUrl: resource.secure_url, imagePublicId: resource.public_id };
}

// Best effort: a failed cleanup must not fail the request. Orphans are logged for later cleanup.
async function deleteAsset(publicId) {
  if (!publicId || !isConfigured || publicId.startsWith('seed/')) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Cloudinary cleanup failed for', publicId, err.message);
  }
}

module.exports = { createUploadSignature, verifyUploadedAsset, deleteAsset, folderFor };
