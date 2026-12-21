// Centralized, validated access to process.env.
// Uses crypto.randomBytes fallback for runtime JWT secrets when unset.

const crypto = require('crypto');
require('dotenv').config();

const fallbackAccessSecret = crypto.randomBytes(32).toString('hex');
const fallbackRefreshSecret = crypto.randomBytes(32).toString('hex');

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',

  databaseUrl: process.env.DATABASE_URL || '',
  useMockDb: process.env.USE_MOCK_DB === 'true',

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || fallbackAccessSecret,
    refreshSecret: process.env.JWT_REFRESH_SECRET || fallbackRefreshSecret,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  uploadDir: process.env.UPLOAD_DIR || 'uploads',

  refreshCookie: {
    name: process.env.REFRESH_COOKIE_NAME || 'hc_refresh',
    secure: process.env.COOKIE_SECURE === 'true',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX || '300', 10),
  },

  superAdmin: {
    email: process.env.SUPER_ADMIN_EMAIL || '',
    passcode: process.env.SUPER_ADMIN_PASSCODE || '',
    setupSecret: process.env.SUPER_ADMIN_SETUP_SECRET || '',
  },

  ai: {
    provider: (process.env.AI_PROVIDER || 'mock').toLowerCase(),
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'gpt-4o-mini',
  },

  payment: {
    provider: (process.env.PAYMENT_PROVIDER || 'sandbox').toLowerCase(),
  },
};

module.exports = env;
