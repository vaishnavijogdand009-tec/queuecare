const router = require('express').Router();
const { validate, z } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { authLimiter, forgotLimiter, resetLimiter } = require('../middleware/rateLimit');
const { ROLES } = require('../utils/constants');
const ctrl = require('../controllers/authController');

const email = z.string().trim().toLowerCase().email().max(120);

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: passwordRule,
  role: z.enum(ROLES),
  phone: z.string().trim().max(20).optional(),
});

const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({
  email,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  newPassword: passwordRule,
});
const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional(),
});

router.post('/register', authLimiter, validate({ body: registerSchema }), ctrl.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), ctrl.login);
router.post('/forgot-password', forgotLimiter, validate({ body: forgotSchema }), ctrl.forgotPassword);
router.post('/reset-password', resetLimiter, validate({ body: resetSchema }), ctrl.resetPassword);
router.get('/me', authenticate, ctrl.me);
router.patch('/me', authenticate, validate({ body: updateSchema }), ctrl.updateMe);

module.exports = router;
