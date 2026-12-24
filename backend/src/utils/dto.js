// Safe response shapes. Never return raw documents: they contain internal fields.

const id = (value) => (value ? String(value) : undefined);

function toUserDto(user) {
  return {
    id: id(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || null,
    createdAt: user.createdAt,
  };
}

function toProviderDto(provider, extra = {}) {
  const coords = provider.location && provider.location.coordinates;
  const hasLocation = Array.isArray(coords) && coords.length === 2;
  return {
    id: id(provider._id),
    organisationName: provider.organisationName,
    category: provider.category,
    description: provider.description || '',
    phone: provider.phone || null,
    address: provider.address || {},
    location: hasLocation ? { longitude: coords[0], latitude: coords[1] } : null,
    profileImageUrl: provider.profileImageUrl || null,
    isActive: provider.isActive,
    isDiscoverable: Boolean(provider.isActive && hasLocation),
    ...extra,
  };
}

function toServiceDto(service, extra = {}) {
  return {
    id: id(service._id),
    providerId: id(service.providerId),
    name: service.name,
    description: service.description || '',
    fee: service.fee ?? null,
    estimatedDurationMinutes: service.estimatedDurationMinutes ?? null,
    imageUrl: service.imageUrl || null,
    availability: service.availability || {},
    supportsTokens: service.supportsTokens,
    supportsAppointments: service.supportsAppointments,
    isActive: service.isActive,
    ...extra,
  };
}

function toTokenDto(token, extra = {}) {
  return {
    id: id(token._id),
    customerId: id(token.customerId),
    providerId: id(token.providerId),
    serviceId: id(token.serviceId),
    queueDate: token.queueDate,
    tokenNumber: token.tokenNumber,
    status: token.status,
    createdAt: token.createdAt,
    calledAt: token.calledAt || null,
    completedAt: token.completedAt || null,
    ...extra,
  };
}

function toAppointmentDto(appointment, extra = {}) {
  return {
    id: id(appointment._id),
    customerId: id(appointment.customerId),
    providerId: id(appointment.providerId),
    serviceId: id(appointment.serviceId),
    slotStart: appointment.slotStart,
    slotEnd: appointment.slotEnd,
    status: appointment.status,
    createdAt: appointment.createdAt,
    ...extra,
  };
}

function toSlotDto(slot) {
  return {
    id: id(slot._id),
    serviceId: id(slot.serviceId),
    start: slot.start,
    end: slot.end,
    status: slot.status,
  };
}

function toNotificationDto(n) {
  return {
    id: id(n._id),
    type: n.type,
    title: n.title,
    body: n.body,
    relatedEntityId: id(n.relatedEntityId) || null,
    readAt: n.readAt || null,
    createdAt: n.createdAt,
  };
}

module.exports = {
  toUserDto,
  toProviderDto,
  toServiceDto,
  toTokenDto,
  toAppointmentDto,
  toSlotDto,
  toNotificationDto,
};
