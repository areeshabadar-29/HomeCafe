// Protects a route: requires a valid `Authorization: Bearer <token>`
// header. On success, attaches a minimal `req.user = { id, email, role }`
// taken from the token payload — no database hit on every request. Routes
// that need the full up-to-date user record should fetch it explicitly
// (e.g. GET /api/auth/me).

const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../services/token.service');

function authenticate(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing or malformed Authorization header'));
  }

  const token = header.slice('Bearer '.length);

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    next();
  } catch {
    next(ApiError.unauthorized('Invalid or expired access token'));
  }
}

module.exports = authenticate;
