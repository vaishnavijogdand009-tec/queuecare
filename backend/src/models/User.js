const mongoose = require('mongoose');
const { ROLES } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, required: true },
    phone: { type: String, trim: true, maxlength: 20 },

    // Tokens issued before this moment are rejected (set when the password is reset).
    passwordChangedAt: { type: Date },
    // Password reset: only an HMAC of the code is stored, never the code itself.
    passwordResetCodeHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date },
    passwordResetAttempts: { type: Number, default: 0 },

    // Expo push tokens for this person's devices (most recent 5).
    pushTokens: {
      type: [
        {
          _id: false,
          token: { type: String, required: true },
          platform: { type: String, enum: ['ios', 'android'] },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

userSchema.index({ 'pushTokens.token': 1 });

module.exports = mongoose.model('User', userSchema);
