require('dotenv').config();

const required = ['MONGODB_URI', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}

if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

const toInt = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 4000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, 12),
  queueTimezone: process.env.QUEUE_TIMEZONE || 'UTC',
  enforceServiceHours: process.env.ENFORCE_SERVICE_HOURS !== 'false',
  cancelMinHours: toInt(process.env.CANCEL_MIN_HOURS, 2),
  maxNearbyRadius: toInt(process.env.MAX_NEARBY_RADIUS_METERS, 50000),
  maxImageBytes: toInt(process.env.MAX_IMAGE_BYTES, 5 * 1024 * 1024),
  // Password reset
  resetCodeMinutes: toInt(process.env.RESET_CODE_MINUTES, 15),
  resetMaxAttempts: toInt(process.env.RESET_MAX_ATTEMPTS, 5),
  // Email: 'smtp' when SMTP_HOST is set, otherwise 'console' (development only). 'memory' is for tests.
  mailTransport: process.env.MAIL_TRANSPORT || (process.env.SMTP_HOST ? 'smtp' : 'console'),
  mailFrom: process.env.MAIL_FROM || 'QueueCare <no-reply@queuecare.local>',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: toInt(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
  // Push notifications through the Expo push service
  pushEnabled: process.env.PUSH_ENABLED !== 'false',
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN || '',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
};
