// Lightweight, O(n) single-pass security middleware:
// - Blocks HTTP Parameter Pollution (HPP) on query strings
// - Strips prototype-pollution keys (__proto__, constructor, prototype)
// - Strips NoSQL query operator keys starting with '$' or containing '.'
// - Strips NUL bytes (\0) from incoming string inputs
// - Sets no-store cache headers on private/authenticated API routes
// - Adds Permissions-Policy & cross-domain policy headers

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isUnsafeKey(key) {
  return FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.');
}

function cleanValue(value, depth = 0) {
  if (depth > 12 || value == null) return value;

  if (typeof value === 'string') {
    return value.includes('\0') ? value.replace(/\0/g, '') : value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => cleanValue(item, depth + 1));
  }

  if (typeof value === 'object') {
    // Use a normal plain object (never Object.create(null)) so downstream
    // helpers like String()/Zod/Express never throw TypeError on prototype-less objects.
    const cleaned = {};
    for (const [key, val] of Object.entries(value)) {
      if (isUnsafeKey(key)) continue;
      cleaned[key] = cleanValue(val, depth + 1);
    }
    return cleaned;
  }

  return value;
}

function sanitizeInput(req, res, next) {
  // 1) Normalize HTTP Parameter Pollution on req.query (collapse array params to last scalar)
  if (req.query && typeof req.query === 'object') {
    const safeQuery = {};
    for (const [key, rawVal] of Object.entries(req.query)) {
      if (isUnsafeKey(key)) continue;
      const scalar = Array.isArray(rawVal) ? rawVal[rawVal.length - 1] : rawVal;
      safeQuery[key] =
        typeof scalar === 'string'
          ? scalar.replace(/\0/g, '')
          : typeof scalar === 'object'
            ? cleanValue(scalar, 1)
            : scalar;
    }
    req.query = safeQuery;
  }

  // 2) Strip prototype-pollution keys, NoSQL operators ($ / .), & NUL bytes from req.body
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = cleanValue(req.body, 0);
  }

  next();
}

const PRIVATE_API_PREFIXES = [
  '/api/auth',
  '/api/orders',
  '/api/chat',
  '/api/admin',
  '/api/drivers',
  '/api/addresses',
  '/api/notifications',
  '/api/ai',
];

function noStorePrivateResponses(req, res, next) {
  const isPrivatePath =
    PRIVATE_API_PREFIXES.some((prefix) => req.path.startsWith(prefix)) ||
    Boolean(req.headers.authorization);

  if (isPrivatePath) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }

  next();
}

function extraSecurityHeaders(req, res, next) {
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(self), payment=()'
  );
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
}

module.exports = {
  sanitizeInput,
  noStorePrivateResponses,
  extraSecurityHeaders,
};
