const router = require('express').Router();
const { validate, objectId, z } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { tokenLimiter } = require('../middleware/rateLimit');
const { TOKEN_STATUS } = require('../utils/constants');
const ctrl = require('../controllers/tokenController');

const params = z.object({ tokenId: objectId });

router.post(
  '/',
  authenticate,
  requireRole('customer'),
  tokenLimiter,
  validate({
    body: z.object({
      providerId: objectId,
      serviceId: objectId,
      idempotencyKey: z.string().trim().min(8).max(100).optional(),
    }),
  }),
  ctrl.create
);
router.get('/:tokenId', authenticate, validate({ params }), ctrl.getOne);
router.patch(
  '/:tokenId/status',
  authenticate,
  requireRole('provider'),
  validate({ params, body: z.object({ status: z.enum(TOKEN_STATUS) }) }),
  ctrl.updateStatus
);
router.post('/:tokenId/cancel', authenticate, requireRole('customer'), validate({ params }), ctrl.cancel);

module.exports = router;
