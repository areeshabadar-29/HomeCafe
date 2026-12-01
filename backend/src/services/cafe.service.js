// Business logic for cafés with slug routing, tenant status, and initial Free plan.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { PLAN_TIERS, PLAN_CATALOG, CAFE_STATUS } = require('../constants/plans');
const { generateUniqueSlug } = require('../utils/slug');

function toPublicCafe(cafe) {
  if (!cafe) return null;
  return {
    id: cafe.id,
    ownerId: cafe.ownerId,
    name: cafe.name,
    slug: cafe.slug,
    description: cafe.description,
    cuisineTags: cafe.cuisineTags,
    awningColor: cafe.awningColor || '#C84B31',
    profileImageUrl: cafe.profileImageUrl,
    bannerImageUrl: cafe.bannerImageUrl,
    locationText: cafe.locationText,
    latitude: cafe.latitude,
    longitude: cafe.longitude,
    openingTime: cafe.openingTime,
    closingTime: cafe.closingTime,
    supportsDelivery: cafe.supportsDelivery,
    supportsPickup: cafe.supportsPickup,
    status: cafe.status || CAFE_STATUS.APPROVED,
    isActive: cafe.isActive,
    createdAt: cafe.createdAt,
    owner: cafe.owner ? { id: cafe.owner.id, name: cafe.owner.name } : undefined,
    plan: cafe.subscription?.plan || undefined,
  };
}

async function createCafe(userId, data) {
  const existing = await prisma.cafe.findUnique({ where: { ownerId: userId } });
  if (existing) {
    throw ApiError.conflict('You already have a café. Each account can own one café.');
  }

  const slug = await generateUniqueSlug(data.slug || data.name);
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const freePlan = PLAN_CATALOG[PLAN_TIERS.FREE];

  const { cafe, user } = await prisma.$transaction(async (tx) => {
    const createdCafe = await tx.cafe.create({
      data: {
        ...data,
        ownerId: userId,
        slug,
        awningColor: data.awningColor || '#C84B31',
        status: CAFE_STATUS.APPROVED,
      },
    });

    await tx.subscription.create({
      data: {
        cafeId: createdCafe.id,
        plan: PLAN_TIERS.FREE,
        monthlyOrderLimit: freePlan.monthlyOrderLimit,
        pricePerMonth: freePlan.pricePerMonth,
        status: 'ACTIVE',
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      },
    });

    const currentUser = await tx.user.findUnique({ where: { id: userId } });
    const nextRole =
      currentUser?.role === ROLES.SUPER_ADMIN ? ROLES.SUPER_ADMIN : ROLES.CAFE_OWNER;

    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: { role: nextRole },
    });

    return { cafe: createdCafe, user: updatedUser };
  });

  return { cafe: toPublicCafe(cafe), user };
}

async function getCafeById(cafeId) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
    },
  });

  if (!cafe) {
    throw ApiError.notFound('Café not found');
  }

  return toPublicCafe(cafe);
}

async function getMyCafe(userId) {
  const cafe = await prisma.cafe.findUnique({
    where: { ownerId: userId },
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
    },
  });
  return toPublicCafe(cafe);
}

async function updateCafe(cafeId, data) {
  const updates = { ...data };
  if (updates.slug) {
    updates.slug = await generateUniqueSlug(updates.slug, cafeId);
  }
  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data: updates,
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
    },
  });
  return toPublicCafe(cafe);
}

async function setActiveState(cafeId, isActive) {
  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data: { isActive },
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
    },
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
