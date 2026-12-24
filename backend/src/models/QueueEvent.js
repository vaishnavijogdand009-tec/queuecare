const mongoose = require('mongoose');

const queueEventSchema = new mongoose.Schema({
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  tokenId: { type: mongoose.Schema.Types.ObjectId, ref: 'Token' },
  eventType: { type: String, required: true },
  actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  occurredAt: { type: Date, default: Date.now },
  metadata: { type: mongoose.Schema.Types.Mixed },
});

queueEventSchema.index({ providerId: 1, occurredAt: -1 });
queueEventSchema.index({ tokenId: 1, occurredAt: -1 });

module.exports = mongoose.model('QueueEvent', queueEventSchema);
