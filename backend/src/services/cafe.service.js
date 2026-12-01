// Business logic for cafés. No req/res here.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');

// Shape sent to clients. Public café views should not expose the owner's
// email/phone — only their display name.
function toPublicCafe(cafe) {
  if (!cafe) return null;
  return {
    id: cafe.id,
    ownerId: cafe.ownerId,
    name: cafe.name,
    description: cafe.description,
    profileImageUrl: cafe.profileImageUrl,
    bannerImageUrl: cafe.bannerImageUrl,
    locationText: cafe.locationText,
    latitude: cafe.latitude,
    longitude: cafe.longitude,
    openingTime: cafe.openingTime,
    closingTime: cafe.closingTime,
    supportsDelivery: cafe.supportsDelivery,
    supportsPickup: cafe.supportsPickup,
    isActive: cafe.isActive,
    createdAt: cafe.createdAt,
    owner: cafe.owner ? { id: cafe.owner.id, name: cafe.owner.name } : undefined,
  };
}

/**
 * Creates a café for an existing user and promotes them to CAFE_OWNER on
 * the SAME account — this is the "become a café owner without a separate
 * account" requirement. Both writes happen in one transaction so a user can
 * never end up promoted without a café, or with a café but no permissions.
 *
 * Returns { cafe, user } — the controller re-issues an access token from
 * the updated user, because the old JWT still carries role: CUSTOMER.
 */
async function createCafe(userId, data) {
  const existing = await prisma.cafe.findUnique({ where: { ownerId: userId } });
  if (existing) {
    throw ApiError.conflict('You already have a café. Each account can own one café.');
  }

  const [cafe, user] = await prisma.$transaction([
    prisma.cafe.create({
      data: { ...data, ownerId: userId },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { role: ROLES.CAFE_OWNER },
    }),
  ]);

  return { cafe: toPublicCafe(cafe), user };
}

async function getCafeById(cafeId) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    include: { owner: { select: { id: true, name: true } } },
  });

  if (!cafe) {
    throw ApiError.notFound('Café not found');
  }

  return toPublicCafe(cafe);
}

/** The café belonging to the logged-in owner, or null if they have none. */
async function getMyCafe(userId) {
  const cafe = await prisma.cafe.findUnique({ where: { ownerId: userId } });
  return toPublicCafe(cafe);
}

async function updateCafe(cafeId, data) {
  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data,
  });
  return toPublicCafe(cafe);
}

/**
 * Soft-deactivate rather than delete: orders, reviews and revenue history
 * reference this café, so removing the row would orphan real records.
 * Deactivated cafés are hidden from customer browsing (Phase 5).
 */
async function setActiveState(cafeId, isActive) {
  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data: { isActive },
  });
  return toPublicCafe(cafe);
}

module.exports = {
  createCafe,
  getCafeById,
  getMyCafe,
  updateCafe,
  setActiveState,
  toPublicCafe,
};
