// Batch helpers that attach human-readable provider/service names to tokens and appointments
// without issuing one query per row.
const Provider = require('../models/Provider');
const Service = require('../models/Service');
const { toTokenDto, toAppointmentDto } = require('../utils/dto');
const { buildTokenDto } = require('./tokenService');
const { ACTIVE_TOKEN_STATUS } = require('../utils/constants');

async function namesFor(items) {
  const providerIds = [...new Set(items.map((i) => String(i.providerId)))];
  const serviceIds = [...new Set(items.map((i) => String(i.serviceId)))];
  const [providers, services] = await Promise.all([
    Provider.find({ _id: { $in: providerIds } }).select('organisationName category'),
    Service.find({ _id: { $in: serviceIds } }).select('name imageUrl'),
  ]);
  return {
    providers: new Map(providers.map((p) => [String(p._id), p])),
    services: new Map(services.map((s) => [String(s._id), s])),
  };
}

async function decorateTokens(tokens) {
  const { providers, services } = await namesFor(tokens);
  return Promise.all(
    tokens.map(async (t) => {
      if (ACTIVE_TOKEN_STATUS.includes(t.status)) return buildTokenDto(t);
      const provider = providers.get(String(t.providerId));
      const service = services.get(String(t.serviceId));
      return toTokenDto(t, {
        providerName: provider ? provider.organisationName : null,
        serviceName: service ? service.name : null,
      });
    })
  );
}

async function decorateAppointments(appointments) {
  const { providers, services } = await namesFor(appointments);
  return appointments.map((a) => {
    const provider = providers.get(String(a.providerId));
    const service = services.get(String(a.serviceId));
    return toAppointmentDto(a, {
      providerName: provider ? provider.organisationName : null,
      serviceName: service ? service.name : null,
    });
  });
}

module.exports = { decorateTokens, decorateAppointments };
