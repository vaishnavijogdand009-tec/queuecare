const router = require('express').Router();
const { validate, z } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadLimiter } = require('../middleware/rateLimit');
const ctrl = require('../controllers/uploadController');

router.post(
  '/signature',
  authenticate,
  requireRole('provider'),
  uploadLimiter,
  validate({ body: z.object({ purpose: z.enum(['profile', 'service']) }) }),
  ctrl.signature
);

module.exports = router;
