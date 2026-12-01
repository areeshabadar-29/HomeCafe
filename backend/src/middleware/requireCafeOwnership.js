// Ownership gate for café-scoped routes. `authorize(ROLES.CAFE_OWNER)`
// only proves the user is *an* owner — this proves they own *this* café.
// Admins are allowed through so the Phase 10 admin dashboard can moderate
// any café without a parallel set of routes.
//
// On success, attaches `req.cafe` so the controller doesn't re-query.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');

async function requireCafeOwnership(req, res, next) {
  try {
    const { cafeId } = req.params;

    const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
    if (!cafe) {
      return next(ApiError.notFound('Café not found'));
    }

    const isOwner = cafe.ownerId === req.user.id;
    const isAdmin = req.user.role === ROLES.ADMIN;

    if (!isOwner && !isAdmin) {
      return next(ApiError.forbidden('You do not have permission to manage this café'));
    }

    req.cafe = cafe;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireCafeOwnership;
