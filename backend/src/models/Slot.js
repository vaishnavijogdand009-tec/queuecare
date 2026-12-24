const mongoose = require('mongoose');

// Each bookable slot is its own document. Booking flips status open -> booked with an atomic
// conditional update, so two customers can never reserve the same slot.
const slotSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    start: { type: Date, required: true },
    end: { type: Date, required: true },
    status: { type: String, enum: ['open', 'booked'], default: 'open' },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null },
  },
  { timestamps: true }
);

slotSchema.index({ serviceId: 1, start: 1 }, { unique: true });
slotSchema.index({ providerId: 1, start: 1 });
slotSchema.index({ serviceId: 1, status: 1, start: 1 });

module.exports = mongoose.model('Slot', slotSchema);
