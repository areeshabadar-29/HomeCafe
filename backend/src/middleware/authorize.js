// Role gate — used after `authenticate` on routes that only certain roles
// may call, e.g. `router.post('/cafes', authenticate, authorize(ROLES.CAFE_OWNER, ROLES.ADMIN), ...)`.
// Deliberately separate from `authenticate`: some routes need "logged in,
// any role" (authenticate only) while others need "logged in AND has role X".

const ApiError = require('../utils/ApiError');

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      // authorize() used without authenticate() first — a wiring bug, not
      // a client error, but still fail closed.
      return next(ApiError.unauthorized('Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }

    next();
  };
}

module.exports = authorize;
