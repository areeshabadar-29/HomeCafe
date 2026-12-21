// Builds and configures the Express app. Kept separate from server.js
// so the app instance can be imported directly in tests without
// binding a real port.

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const env = require('./config/env');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const {
  sanitizeInput,
  noStorePrivateResponses,
  extraSecurityHeaders,
} = require('./middleware/security');
const authRoutes = require('./routes/auth.routes');
const cafeRoutes = require('./routes/cafe.routes');
const publicFoodRoutes = require('./routes/publicFood.routes');
const orderRoutes = require('./routes/order.routes');
const adminRoutes = require('./routes/admin.routes');
const feedbackRoutes = require('./routes/feedback.routes');
const addressRoutes = require('./routes/address.routes');
const driverRoutes = require('./routes/driver.routes');
const notificationRoutes = require('./routes/notification.routes');
const chatRoutes = require('./routes/chat.routes');
const aiRoutes = require('./routes/ai.routes');
const communityRoutes = require('./routes/community.routes');
const { UPLOAD_ROOT } = require('./middleware/upload');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

// --- Security & parsing middleware ---
app.use(
  helmet({
    frameguard: { action: 'deny' },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts:
      env.nodeEnv === 'production'
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.tile.openstreetmap.org'],
        connectSrc: ["'self'", 'ws:', 'wss:', 'http://localhost:*', 'http://127.0.0.1:*'],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
  })
);
app.use(extraSecurityHeaders);

function isOriginAllowed(origin) {
  if (!origin) return true;
  const currentEnv = process.env.NODE_ENV || env.nodeEnv;
  const origins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (origins.includes(origin)) {
    return true;
  }

  // Fail closed in production: if CLIENT_URL is empty or origin is unlisted, reject.
  if (currentEnv === 'production') {
    return false;
  }

  // Allow local dev/test origins cleanly when CLIENT_URL is unset or using local ports.
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return true;
  }

  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      return callback(null, isOriginAllowed(origin));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(cookieParser());
app.use(sanitizeInput);
app.use(noStorePrivateResponses);

if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

app.use(
  rateLimit({
    windowMs: env.rateLimit.windowMs,
    max: env.nodeEnv === 'development' ? Math.max(env.rateLimit.max, 3000) : env.rateLimit.max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests in a short time. Please wait a moment and try again.',
    },
  })
);

// --- Health check ---
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'HomeCafe API is running' });
});

// --- Uploaded images ---
app.use(
  `/${env.uploadDir}`,
  helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }),
  express.static(UPLOAD_ROOT)
);

// --- Feature routes ---
app.use('/api/auth', authRoutes);
app.use('/api/cafes', cafeRoutes);
app.use('/api/foods', publicFoodRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/drivers', driverRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/community', communityRoutes);

// --- Serve built React frontend + SPA fallback ---
const frontendDist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith(`/${env.uploadDir}/`)) {
      return next();
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// --- 404 + error handling (always last) ---
app.use(notFound);
app.use(errorHandler);

module.exports = app;
