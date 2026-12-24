const mongoose = require('mongoose');
const { CATEGORIES } = require('../utils/constants');

const providerSchema = new mongoose.Schema(
  {
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    organisationName: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: CATEGORIES, required: true },
    description: { type: String, trim: true, maxlength: 1000 },
    address: {
      line1: { type: String, trim: true, maxlength: 200 },
      area: { type: String, trim: true, maxlength: 100 },
      city: { type: String, trim: true, maxlength: 100 },
      state: { type: String, trim: true, maxlength: 100 },
      postalCode: { type: String, trim: true, maxlength: 20 },
    },
    // GeoJSON Point: coordinates are [longitude, latitude]. Left undefined until validated,
    // because a provider without a valid location must not be discoverable.
    location: {
      type: { type: String, enum: ['Point'], default: undefined },
      coordinates: { type: [Number], default: undefined },
    },
    phone: { type: String, trim: true, maxlength: 20 },
    profileImageUrl: { type: String },
    profileImagePublicId: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

providerSchema.index({ location: '2dsphere' });
providerSchema.index({ category: 1, isActive: 1 });
providerSchema.index({ organisationName: 1 });

module.exports = mongoose.model('Provider', providerSchema);
