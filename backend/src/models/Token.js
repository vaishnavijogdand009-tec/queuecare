const mongoose = require('mongoose');
const { TOKEN_STATUS } = require('../utils/constants');

const tokenSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    queueDate: { type: String, required: true },
    tokenNumber: { type: Number, required: true },
    status: { type: String, enum: TOKEN_STATUS, default: 'Waiting', required: true },
    calledAt: { type: Date },
    completedAt: { type: Date },
    idempotencyKey: { type: String, maxlength: 100 },
  },
  { timestamps: true }
);

tokenSchema.index({ providerId: 1, serviceId: 1, queueDate: 1, status: 1 });
// Token numbers are unique inside one provider/service/day queue.
tokenSchema.index({ providerId: 1, serviceId: 1, queueDate: 1, tokenNumber: 1 }, { unique: true });
tokenSchema.index({ customerId: 1, createdAt: -1 });
// A retried request with the same key can never create a second token.
tokenSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Token', tokenSchema);
