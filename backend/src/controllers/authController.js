const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const Provider = require('../models/Provider');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { toUserDto, toProviderDto } = require('../utils/dto');
const { generateCode, hashCode, verifyCode } = require('../utils/resetCode');
const mailer = require('../services/mailer');

const RESEND_COOLDOWN_MS = 60 * 1000;

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

// Compared against when the email is unknown so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone } = req.body;
  const exists = await User.exists({ email });
  if (exists) throw ApiError.conflict('An account with this email already exists', 'EMAIL_TAKEN');

  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  // role is limited to customer/provider by validation; it is never an admin-style value.
  const user = await User.create({ name, email, passwordHash, role, phone });
  res.status(201).json({ data: { user: toUserDto(user), token: signToken(user) }, message: 'Account created' });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw ApiError.unauthorized('Incorrect email or password', 'INVALID_CREDENTIALS');
  res.json({ data: { user: toUserDto(user), token: signToken(user) }, message: 'Signed in' });
});

const me = asyncHandler(async (req, res) => {
  let provider = null;
  if (req.user.role === 'provider') {
    const doc = await Provider.findOne({ ownerUserId: req.user._id });
    provider = doc ? toProviderDto(doc) : null;
  }
  res.json({ data: { user: toUserDto(req.user), provider } });
});

const updateMe = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  await req.user.save();
  res.json({ data: { user: toUserDto(req.user) }, message: 'Profile updated' });
});

// Always answers the same way, so the endpoint cannot be used to discover which emails have accounts.
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const ttlMs = env.resetCodeMinutes * 60 * 1000;
  const user = await User.findOne({ email });
  if (user) {
    const issuedAt = user.passwordResetExpiresAt ? user.passwordResetExpiresAt.getTime() - ttlMs : 0;
    // A short cooldown stops someone from flooding a person's inbox.
    if (Date.now() - issuedAt >= RESEND_COOLDOWN_MS) {
      const code = generateCode();
      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            passwordResetCodeHash: hashCode(code, email, env.jwtSecret),
            passwordResetExpiresAt: new Date(Date.now() + ttlMs),
            passwordResetAttempts: 0,
          },
        }
      );
      // Not awaited, so response time does not depend on the mail server.
      mailer.sendResetCode(email, code, env.resetCodeMinutes).catch((err) => console.error('Reset email failed:', err.message));
    }
  }
  res.json({ data: { sent: true }, message: 'If an account exists for that email, a reset code has been sent.' });
});

const INVALID_CODE = () => ApiError.badRequest('That code is invalid or has expired. Request a new one.', undefined, 'INVALID_RESET_CODE');

const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;

  // Every guess is counted before it is checked, and the code stops working after too many tries.
  const user = await User.findOneAndUpdate(
    { email, passwordResetExpiresAt: { $gt: new Date() }, passwordResetAttempts: { $lt: env.resetMaxAttempts } },
    { $inc: { passwordResetAttempts: 1 } },
    { new: true }
  ).select('+passwordResetCodeHash');
  if (!user || !user.passwordResetCodeHash || !verifyCode(code, email, env.jwtSecret, user.passwordResetCodeHash)) {
    throw INVALID_CODE();
  }

  const passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  // Conditional on the same code hash, so one code can only ever be used once even if two requests race.
  const updated = await User.findOneAndUpdate(
    { _id: user._id, passwordResetCodeHash: user.passwordResetCodeHash },
    {
      $set: { passwordHash, passwordChangedAt: new Date(), passwordResetAttempts: 0 },
      $unset: { passwordResetCodeHash: 1, passwordResetExpiresAt: 1 },
    },
    { new: true }
  );
  if (!updated) throw INVALID_CODE();

  res.json({ data: { reset: true }, message: 'Password updated. Sign in with your new password.' });
});

module.exports = { register, login, me, updateMe, forgotPassword, resetPassword };
