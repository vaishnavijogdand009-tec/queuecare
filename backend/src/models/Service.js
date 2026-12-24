const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 1000 },
    fee: { type: Number, min: 0 },
    estimatedDurationMinutes: { type: Number, min: 1, max: 1440 },
    imageUrl: { type: String },
    imagePublicId: { type: String },
    availability: {
      days: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] },
      opensAt: { type: String, default: '09:00' },
      closesAt: { type: String, default: '18:00' },
    },
    supportsTokens: { type: Boolean, default: true },
    supportsAppointments: { type: Boolean, default: false },
    // A service is published (isActive) only with a valid image. Enforced here and in the controller.
    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

serviceSchema.pre('validate', function enforceImage(next) {
  if (this.isActive && (!this.imageUrl || !this.imagePublicId)) {
    this.invalidate('imageUrl', 'A service image is required before the service can be published');
  }
  next();
});

serviceSchema.index({ providerId: 1, isActive: 1 });
serviceSchema.index({ name: 1 });

module.exports = mongoose.model('Service', serviceSchema);
