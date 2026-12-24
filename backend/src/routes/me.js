const router = require('express').Router();
const { validate, objectId, z } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { isValidExpoPushToken } = require('../utils/push');
const ctrl = require('../controllers/meController');

const pagination = {
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

router.use(authenticate);

router.get('/tokens', requireRole('customer'), validate({ query: z.object({ status: z.enum(['active', 'all']).default('all'), ...pagination }) }), ctrl.tokens);
router.get(
  '/appointments',
  requireRole('customer'),
  validate({ query: z.object({ upcoming: z.enum(['true']).optional().transform((v) => v === 'true'), ...pagination }) }),
  ctrl.appointments
);
router.get('/history', requireRole('customer'), validate({ query: z.object(pagination) }), ctrl.history);

router.get('/notifications', validate({ query: z.object(pagination) }), ctrl.notifications);
router.post('/notifications/read-all', ctrl.markAllRead);
router.patch('/notifications/:notificationId/read', validate({ params: z.object({ notificationId: objectId }) }), ctrl.markRead);

const pushToken = z.string().refine(isValidExpoPushToken, 'Not a valid Expo push token');
router.post('/push-token', validate({ body: z.object({ token: pushToken, platform: z.enum(['ios', 'android']) }) }), ctrl.registerPushToken);
router.post('/push-token/unregister', validate({ body: z.object({ token: pushToken }) }), ctrl.unregisterPushToken);

module.exports = router;
