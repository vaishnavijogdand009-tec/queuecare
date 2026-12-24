const router = require('express').Router();
const { validate, objectId, z } = require('../middleware/validate');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { publicLimiter } = require('../middleware/rateLimit');
const { CATEGORIES, APPOINTMENT_STATUS } = require('../utils/constants');
const ctrl = require('../controllers/providerController');

const providerOnly = [authenticate, requireRole('provider')];
const params = z.object({ providerId: objectId });

const address = z.object({
  line1: z.string().trim().min(1).max(200),
  area: z.string().trim().max(100).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(100).optional(),
  postalCode: z.string().trim().max(20).optional(),
});

const createSchema = z.object({
  organisationName: z.string().trim().min(2).max(120),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(1000).optional(),
  phone: z.string().trim().max(20).optional(),
  address,
});

const updateSchema = z.object({
  organisationName: z.string().trim().min(2).max(120).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().trim().max(1000).optional(),
  phone: z.string().trim().max(20).optional(),
  address: address.optional(),
  isActive: z.boolean().optional(),
  profileImagePublicId: z.string().max(300).optional(),
});

const locationSchema = z.object({
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
  address: address.partial().optional(),
});

const pagination = {
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

const searchQuery = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORIES).optional(),
  area: z.string().trim().max(80).optional(),
  ...pagination,
});

const nearbyQuery = z.object({
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  radius: z.coerce.number().int().min(100).default(5000),
  limit: z.coerce.number().int().min(1).max(50).default(30),
  category: z.enum(CATEGORIES).optional(),
});

const serviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  fee: z.number().min(0).max(10000000).optional(),
  estimatedDurationMinutes: z.number().int().min(1).max(1440).optional(),
  availability: z
    .object({
      days: z.array(z.number().int().min(0).max(6)).max(7),
      opensAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      closesAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    })
    .optional(),
  supportsTokens: z.boolean().default(true),
  supportsAppointments: z.boolean().default(false),
});

const dateTime = z.coerce.date();

// Static routes first so they are not captured by /:providerId
router.get('/search', publicLimiter, validate({ query: searchQuery }), ctrl.search);
router.get('/nearby', publicLimiter, validate({ query: nearbyQuery }), ctrl.nearby);
router.get('/mine', ...providerOnly, ctrl.mine);
router.post('/', ...providerOnly, validate({ body: createSchema }), ctrl.create);

router.get('/:providerId', optionalAuth, validate({ params }), ctrl.getOne);
router.patch('/:providerId', ...providerOnly, validate({ params, body: updateSchema }), ctrl.update);
router.patch('/:providerId/location', ...providerOnly, validate({ params, body: locationSchema }), ctrl.updateLocation);

router.get(
  '/:providerId/services',
  optionalAuth,
  validate({ params, query: z.object({ includeInactive: z.enum(['true']).optional().transform((v) => v === 'true') }) }),
  ctrl.listServices
);
router.post('/:providerId/services', ...providerOnly, validate({ params, body: serviceSchema }), ctrl.createService);

router.get('/:providerId/queue', ...providerOnly, validate({ params, query: z.object({ serviceId: objectId }) }), ctrl.queue);
router.post('/:providerId/queue/call-next', ...providerOnly, validate({ params, body: z.object({ serviceId: objectId }) }), ctrl.callNext);

router.get(
  '/:providerId/appointments',
  ...providerOnly,
  validate({
    params,
    query: z.object({
      from: dateTime.optional(),
      to: dateTime.optional(),
      status: z.enum(APPOINTMENT_STATUS).optional(),
      serviceId: objectId.optional(),
      ...pagination,
    }),
  }),
  ctrl.appointments
);
router.get(
  '/:providerId/slots',
  ...providerOnly,
  validate({ params, query: z.object({ serviceId: objectId.optional(), from: dateTime, to: dateTime }) }),
  ctrl.slots
);
router.get('/:providerId/dashboard', ...providerOnly, validate({ params }), ctrl.dashboard);
router.get(
  '/:providerId/reports/summary',
  ...providerOnly,
  validate({ params, query: z.object({ from: dateTime.optional(), to: dateTime.optional() }) }),
  ctrl.reportSummary
);

module.exports = router;
