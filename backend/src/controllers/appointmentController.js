const Appointment = require('../models/Appointment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { toAppointmentDto } = require('../utils/dto');
const { loadOwnedProvider } = require('../middleware/auth');
const appointmentService = require('../services/appointmentService');

const create = asyncHandler(async (req, res) => {
  const { serviceId, slotId, idempotencyKey } = req.body;
  const { appointment, created } = await appointmentService.book({ customer: req.user, serviceId, slotId, idempotencyKey });
  res.status(created ? 201 : 200).json({ data: toAppointmentDto(appointment), message: created ? 'Appointment booked' : 'Appointment already booked' });
});

const updateStatus = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.appointmentId).select('providerId');
  if (!appointment) throw ApiError.notFound('Appointment not found');
  const provider = await loadOwnedProvider(req.user, appointment.providerId);
  const updated = await appointmentService.updateStatusByProvider({
    provider,
    appointmentId: req.params.appointmentId,
    status: req.body.status,
  });
  res.json({ data: toAppointmentDto(updated), message: `Appointment marked ${updated.status}` });
});

const cancel = asyncHandler(async (req, res) => {
  const updated = await appointmentService.cancelByCustomer({ customer: req.user, appointmentId: req.params.appointmentId });
  res.json({ data: toAppointmentDto(updated), message: 'Appointment cancelled' });
});

module.exports = { create, updateStatus, cancel };
