const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Provider = require('../models/Provider');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isTokenStale } = require('../utils/authTokens');

function readBearer(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

async function userFromToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired token', 'INVALID_TOKEN');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists', 'INVALID_TOKEN');
  if (isTokenStale(payload.iat, user.passwordChangedAt)) {
    throw ApiError.unauthorized('Your password changed. Please sign in again.', 'INVALID_TOKEN');
  }
  return user;
}

const authenticate = asyncHandler(async (req, res, next) => {
  const token = readBearer(req);
  if (!token) throw ApiError.unauthorized();
  req.user = await userFromToken(token);
  next();
});

// For public routes that show extra data to the owner.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readBearer(req);
  if (token) {
    try {
      req.user = await userFromToken(token);
    } catch (err) {
      req.user = undefined;
    }
  }
  next();
});

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(ApiError.forbidden('This action is not available for your account type'));
  }
  return next();
};

// Loads a provider and checks that the authenticated user owns it.
async function loadOwnedProvider(user, providerId) {
  const provider = await Provider.findById(providerId);
  if (!provider) throw ApiError.notFound('Provider not found');
  if (String(provider.ownerUserId) !== String(user._id)) {
    throw ApiError.forbidden('You do not own this provider');
  }
  return provider;
}

module.exports = { authenticate, optionalAuth, requireRole, loadOwnedProvider, userFromToken };
