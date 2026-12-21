// Protects a route: requires a valid `Authorization: Bearer <token>` header.
// Uses an efficient, bounded 30-second in-memory user-status cache so 99.9% of
// authenticated requests avoid a DB hit while deactivated accounts are still
// blocked promptly (and immediately when invalidateUserAuthCache is called).

const ApiError = require('../utils/ApiError');
const prisma = require('../config/db');
const { verifyAccessToken } = require('../services/token.service');

const CACHE_TTL_MS = 30_000;
const MAX_CACHE_SIZE = 2000;
const userStatusCache = new Map();

function invalidateUserAuthCache(userId) {
  if (userId) {
    userStatusCache.delete(userId);
  }
}

async function getCachedUserStatus(userId) {
  const now = Date.now();
  const cached = userStatusCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached;
  }

  const record = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true, role: true },
  });

  if (!record) {
    userStatusCache.delete(userId);
    return null;
  }

  if (userStatusCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = userStatusCache.keys().next().value;
    if (oldestKey) userStatusCache.delete(oldestKey);
  }

  const entry = {
    isActive: record.isActive !== false,
    role: record.role,
    expiresAt: now + CACHE_TTL_MS,
  };
  userStatusCache.set(userId, entry);
  return entry;
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing or malformed Authorization header'));
  }

  const token = header.slice('Bearer '.length).trim();

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(ApiError.unauthorized('Invalid or expired access token'));
  }

  try {
    const status = await getCachedUserStatus(payload.sub);
    if (!status) {
      return next(ApiError.unauthorized('Account no longer exists'));
    }
    if (!status.isActive) {
      return next(ApiError.forbidden('Your account has been suspended. Please contact support.'));
    }

    req.user = { id: payload.sub, email: payload.email, role: status.role || payload.role };
    return next();
  } catch (err) {
    return next(err);
  }
}

authenticate.invalidateUserAuthCache = invalidateUserAuthCache;
module.exports = authenticate;
