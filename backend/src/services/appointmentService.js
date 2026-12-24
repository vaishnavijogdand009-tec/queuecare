const env = require('../config/env');
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const ApiError = require('../utils/ApiError');
const { ACTIVE_APPOINTMENT_STATUS } = require('../utils/constants');
const { canAppointmentTransition } = require('../utils/transitions');
const { generateSlots } = require('../utils/slots');
const { toAppointmentDto } = require('../utils/dto');
const { notifyUser } = require('./notify');
const { pushToUser } = require('./push');
const { emitToUser, emitToProvider } = require('../socket');

async function createSlots({ provider, serviceId, start, end, slotMinutes }) {
  const service = await Service.findOne({ _id: serviceId, providerId: provider._id });
  if (!service) throw ApiError.notFound('Service not found');
  if (!service.supportsAppointments) {
    throw ApiError.badRequest('Enable appointments on this service first', undefined, 'APPOINTMENTS_NOT_SUPPORTED');
  }
  if (start.getTime() <= Date.now()) throw ApiError.badRequest('Slots must start in the future');
  if (end <= start) throw ApiError.badRequest('End time must be after start time');

  const generated = generateSlots(start, end, slotMinutes);
  if (generated.length === 0) throw ApiError.badRequest('The time range is shorter than one slot');

  let created = 0;
  try {
    const result = await Slot.insertMany(
      generated.map((s) => ({ serviceId: service._id, providerId: provider._id, start: s.start, end: s.end })),
      { ordered: false }
    );
    created = result.length;
  } catch (err) {
    // Duplicate slots (unique serviceId + start) are skipped; everything else is a real error.
    if (err.code === 11000 || (err.writeErrors && err.writeErrors.every((e) => e.code === 11000))) {
      created = err.insertedDocs ? err.insertedDocs.length : (err.result && err.result.insertedCount) || 0;
    } else {
      throw err;
    }
  }
  return { requested: generated.length, created };
}

async function listOpenSlots({ serviceId, from, to }) {
  const service = await Service.findById(serviceId);
  if (!service || !service.isActive || !service.supportsAppointments) {
    throw ApiError.notFound('This service is not available for appointments', 'SERVICE_UNAVAILABLE');
  }
  const provider = await Provider.findById(service.providerId).select('isActive');
  if (!provider || !provider.isActive) throw ApiError.notFound('This provider is not available', 'PROVIDER_UNAVAILABLE');

  const lowerBound = new Date(Math.max(from.getTime(), Date.now()));
  return Slot.find({ serviceId, status: 'open', start: { $gte: lowerBound, $lt: to } })
    .sort({ start: 1 })
    .limit(200);
}

async function book({ customer, serviceId, slotId, idempotencyKey }) {
  if (idempotencyKey) {
    const existing = await Appointment.findOne({ customerId: customer._id, idempotencyKey });
    if (existing) return { appointment: existing, created: false };
  }

  const service = await Service.findById(serviceId);
  if (!service || !service.isActive || !service.supportsAppointments) {
    throw ApiError.notFound('This service is not available for appointments', 'SERVICE_UNAVAILABLE');
  }
  const provider = await Provider.findById(service.providerId);
  if (!provider || !provider.isActive) throw ApiError.notFound('This provider is not available', 'PROVIDER_UNAVAILABLE');

  // Atomic reservation: only one concurrent request can flip open -> booked.
  const slot = await Slot.findOneAndUpdate(
    { _id: slotId, serviceId: service._id, status: 'open', start: { $gt: new Date() } },
    { $set: { status: 'booked' } },
    { new: true }
  );
  if (!slot) throw ApiError.conflict('That slot is no longer available. Please pick another.', 'SLOT_UNAVAILABLE');

  let appointment;
  try {
    appointment = await Appointment.create({
      customerId: customer._id,
      providerId: provider._id,
      serviceId: service._id,
      slotId: slot._id,
      slotStart: slot.start,
      slotEnd: slot.end,
      status: 'Booked',
      idempotencyKey,
    });
  } catch (err) {
    // Release the slot if the appointment could not be stored.
    await Slot.updateOne({ _id: slot._id, appointmentId: null }, { $set: { status: 'open' } });
    if (err.code === 11000 && idempotencyKey) {
      const existing = await Appointment.findOne({ customerId: customer._id, idempotencyKey });
      if (existing) return { appointment: existing, created: false };
    }
    throw err;
  }

  await Slot.updateOne({ _id: slot._id }, { $set: { appointmentId: appointment._id } });
  emitToProvider(provider._id, 'appointment:changed', { appointmentId: String(appointment._id) });
  emitToUser(customer._id, 'appointment:updated', toAppointmentDto(appointment));
  await notifyUser({
    userId: customer._id,
    type: 'appointment',
    relatedEntityId: appointment._id,
    title: 'Appointment booked',
    body: `${service.name} at ${provider.organisationName} is booked.`,
  });
  // Let the provider know. Push only (no stored notification), and without customer details.
  pushToUser(provider.ownerUserId, {
    title: 'New appointment booked',
    body: `${service.name}: ${appointment.slotStart.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    data: { type: 'appointment-provider', relatedEntityId: String(appointment._id) },
  });
  return { appointment, created: true };
}

async function releaseSlot(appointment) {
  await Slot.updateOne({ _id: appointment.slotId }, { $set: { status: 'open', appointmentId: null } });
}

async function cancelByCustomer({ customer, appointmentId }) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment || String(appointment.customerId) !== String(customer._id)) {
    throw ApiError.notFound('Appointment not found');
  }
  if (!ACTIVE_APPOINTMENT_STATUS.includes(appointment.status)) {
    throw ApiError.conflict('This appointment can no longer be cancelled', 'INVALID_TRANSITION');
  }
  const hoursAway = (appointment.slotStart.getTime() - Date.now()) / 3600000;
  if (hoursAway < env.cancelMinHours) {
    throw ApiError.conflict(
      `Appointments can be cancelled up to ${env.cancelMinHours} hours before the start time`,
      'CANCELLATION_WINDOW_CLOSED'
    );
  }
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: { $in: ACTIVE_APPOINTMENT_STATUS } },
    { $set: { status: 'Cancelled' } },
    { new: true }
  );
  if (!updated) throw ApiError.conflict('This appointment was already changed', 'STALE_STATE');
  await releaseSlot(updated);
  emitToProvider(updated.providerId, 'appointment:changed', { appointmentId: String(updated._id) });
  return updated;
}

async function updateStatusByProvider({ provider, appointmentId, status }) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) throw ApiError.notFound('Appointment not found');
  if (String(appointment.providerId) !== String(provider._id)) throw ApiError.forbidden('This appointment is not yours');
  if (!canAppointmentTransition(appointment.status, status)) {
    throw ApiError.conflict(`A ${appointment.status} appointment cannot be changed to ${status}`, 'INVALID_TRANSITION');
  }
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: appointment.status },
    { $set: { status } },
    { new: true }
  );
  if (!updated) throw ApiError.conflict('This appointment was already changed', 'STALE_STATE');
  if (status === 'Cancelled') await releaseSlot(updated);

  emitToUser(updated.customerId, 'appointment:updated', toAppointmentDto(updated));
  await notifyUser({
    userId: updated.customerId,
    type: 'appointment',
    relatedEntityId: updated._id,
    title: `Appointment ${status.toLowerCase()}`,
    body: `Your appointment at ${provider.organisationName} is now ${status}.`,
  });
  return updated;
}

module.exports = { createSlots, listOpenSlots, book, cancelByCustomer, updateStatusByProvider };
