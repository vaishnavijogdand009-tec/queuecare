const router = require('express').Router();
const { validate, objectId, z } = require('../middleware/validate');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { publicLimiter } = require('../middleware/rateLimit');
const ctrl = require('../controllers/serviceController');

const params = z.object({ serviceId: objectId });
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  fee: z.number().min(0).max(10000000).optional(),
  estimatedDurationMinutes: z.number().int().min(1).max(1440).optional(),
  availability: z.object({ days: z.array(z.number().int().min(0).max(6)).max(7), opensAt: time, closesAt: time }).optional(),
  supportsTokens: z.boolean().optional(),
  supportsAppointments: z.boolean().optional(),
  isActive: z.boolean().optional(),
  imagePublicId: z.string().max(300).optional(),
});

const slotsQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

const createSlotsSchema = z.object({
  start: z.coerce.date(),
  end: z.coerce.date(),
  slotMinutes: z.number().int().min(5).max(240),
});

router.get('/:serviceId', optionalAuth, validate({ params }), ctrl.getOne);
router.patch('/:serviceId', authenticate, requireRole('provider'), validate({ params, body: updateSchema }), ctrl.update);
router.delete('/:serviceId', authenticate, requireRole('provider'), validate({ params }), ctrl.remove);
router.get('/:serviceId/slots', publicLimiter, validate({ params, query: slotsQuery }), ctrl.listSlots);
router.post('/:serviceId/slots', authenticate, requireRole('provider'), validate({ params, body: createSlotsSchema }), ctrl.createSlots);

module.exports = router;
