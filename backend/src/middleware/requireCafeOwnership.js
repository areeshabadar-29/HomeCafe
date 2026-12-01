// Ownership gate for café-scoped routes.
// Verifies the authenticated user owns :cafeId (or is SUPER_ADMIN) and
// attaches `req.cafe`. Also provides `requireUnsuspendedCafe` for write routes.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { CAFE_STATUS } = require('../constants/plans');

async function requireCafeOwnership(req, res, next) {
  try {
    const { cafeId } = req.params;

    const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
    if (!cafe) {
      return next(ApiError.notFound('Café not found'));
    }

    const isOwner = cafe.ownerId === req.user.id;
    const isAdmin = req.user.role === ROLES.SUPER_ADMIN;

    if (!isOwner && !isAdmin) {
      return next(ApiError.forbidden('You do not have permission to manage this café'));
    }

    req.cafe = cafe;
    next();
  } catch (err) {
    next(err);
  }
}

function requireUnsuspendedCafe(req, res, next) {
  if (req.cafe?.status === CAFE_STATUS.SUSPENDED && req.user?.role !== ROLES.SUPER_ADMIN) {
    return next(
      ApiError.forbidden('This café is suspended by platform administration and cannot make changes.')
    );
  }
  next();
}

module.exports = requireCafeOwnership;
module.exports.requireUnsuspendedCafe = requireUnsuspendedCafe;
