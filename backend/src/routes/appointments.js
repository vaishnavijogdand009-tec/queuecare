const router = require('express').Router();
const { validate, objectId, z } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { tokenLimiter } = require('../middleware/rateLimit');
const { APPOINTMENT_STATUS } = require('../utils/constants');
const ctrl = require('../controllers/appointmentController');

const params = z.object({ appointmentId: objectId });

router.post(
  '/',
  authenticate,
  requireRole('customer'),
  tokenLimiter,
  validate({
    body: z.object({
      serviceId: objectId,
      slotId: objectId,
      idempotencyKey: z.string().trim().min(8).max(100).optional(),
    }),
  }),
  ctrl.create
);
router.patch(
  '/:appointmentId/status',
  authenticate,
  requireRole('provider'),
  validate({ params, body: z.object({ status: z.enum(APPOINTMENT_STATUS) }) }),
  ctrl.updateStatus
);
router.post('/:appointmentId/cancel', authenticate, requireRole('customer'), validate({ params }), ctrl.cancel);

module.exports = router;
