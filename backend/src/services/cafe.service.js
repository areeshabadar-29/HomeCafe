// Business logic for cafés with slug routing, tenant status, and initial Free plan.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { PLAN_TIERS, PLAN_CATALOG, CAFE_STATUS } = require('../constants/plans');
const { PRO_ONLY_DECORATIONS, DEFAULT_SCENE_CONFIG } = require('../constants/cafeScene');
const subscriptionService = require('./subscription.service');
const { generateUniqueSlug } = require('../utils/slug');

function parseSceneConfig(rawConfig, planTier, includeDisabled = false) {
  if (!rawConfig) return null;
  let parsed = null;
  try {
    parsed = typeof rawConfig === 'string' ? JSON.parse(rawConfig) : rawConfig;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const isSubscribed = planTier === PLAN_TIERS.BASIC || planTier === PLAN_TIERS.PRO;
  if (!isSubscribed && !includeDisabled) {
    return null;
  }
  if (parsed.enabled === false && !includeDisabled) {
    return null;
  }

  return {
    enabled: parsed.enabled !== false,
    theme: parsed.theme || DEFAULT_SCENE_CONFIG.theme,
    skyMood: parsed.skyMood || DEFAULT_SCENE_CONFIG.skyMood,
    signSubtitle: parsed.signSubtitle || '',
    decorations: Array.isArray(parsed.decorations) ? parsed.decorations : [],
  };
}

function toPublicCafe(cafe) {
  if (!cafe) return null;
  const planTier = cafe.subscription?.plan || PLAN_TIERS.FREE;
  return {
    id: cafe.id,
    ownerId: cafe.ownerId,
    name: cafe.name,
    slug: cafe.slug,
    description: cafe.description,
    cuisineTags: cafe.cuisineTags,
    awningColor: cafe.awningColor || '#C84B31',
    popupNote: cafe.popupNote || null,
    popupNoteUpdatedAt: cafe.popupNoteUpdatedAt || null,
    scene: parseSceneConfig(cafe.sceneConfig, planTier, false),
    savedScene: parseSceneConfig(cafe.sceneConfig, planTier, true),
    profileImageUrl: cafe.profileImageUrl,
    bannerImageUrl: cafe.bannerImageUrl,
    locationText: cafe.locationText,
    latitude: cafe.latitude,
    longitude: cafe.longitude,
    openingTime: cafe.openingTime,
    closingTime: cafe.closingTime,
    cutoffTime: cafe.cutoffTime || null,
    supportsDelivery: cafe.supportsDelivery,
    supportsPickup: cafe.supportsPickup,
    defaultPrepTimeMinutes: cafe.defaultPrepTimeMinutes ?? null,
    defaultQuantity: cafe.defaultQuantity ?? null,
    defaultDeliveryFee:
      cafe.defaultDeliveryFee != null ? Number(cafe.defaultDeliveryFee) : 0,
    autoAcceptOrders: Boolean(cafe.autoAcceptOrders),
    dailyOrderLimit: cafe.dailyOrderLimit ?? null,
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
  if ('popupNote' in updates) {
    updates.popupNote = updates.popupNote ? String(updates.popupNote).trim() : null;
    updates.popupNoteUpdatedAt = updates.popupNote ? new Date() : null;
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

async function setPopupNote(cafeId, popupNote) {
  const cleanNote = popupNote && String(popupNote).trim() ? String(popupNote).trim() : null;
  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data: {
      popupNote: cleanNote,
      popupNoteUpdatedAt: cleanNote ? new Date() : null,
    },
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

async function updateCafeScene(cafeId, payload) {
  const sub = await subscriptionService.getOrCreateSubscription(cafeId);
  const planTier = sub.plan || PLAN_TIERS.FREE;
  const planInfo = PLAN_CATALOG[planTier] || PLAN_CATALOG[PLAN_TIERS.FREE];

  if (!planInfo.studio3dEnabled) {
    throw ApiError.forbidden(
      'Upgrade to the Basic or Pro plan to unlock the 3D Animated Café Studio and decorations.'
    );
  }

  const decorations = payload.decorations || [];
  if (decorations.length > planInfo.maxDecorations) {
    throw ApiError.forbidden(
      `Your ${planInfo.name} plan allows up to ${planInfo.maxDecorations} decorations. Upgrade to Pro for up to 16 props and animated stickers.`
    );
  }

  if (!planInfo.proStickersEnabled) {
    const proItem = decorations.find((d) => PRO_ONLY_DECORATIONS.has(d.type));
    if (proItem) {
      throw ApiError.forbidden(
        'Neon storefront signs and animated stickers require the Pro plan.'
      );
    }
  }

  const normalizedConfig = {
    enabled: payload.enabled !== false,
    theme: payload.theme,
    skyMood: payload.skyMood || 'GOLDEN_HOUR',
    signSubtitle: (payload.signSubtitle || '').trim(),
    decorations: decorations.map((d) => ({
      id: d.id,
      type: d.type,
      x: Number(d.x.toFixed(2)),
      y: Number(d.y.toFixed(2)),
      z: Number(d.z.toFixed(2)),
      scale: Number((d.scale || 1).toFixed(2)),
      ...(d.color ? { color: d.color } : {}),
      ...(d.label ? { label: d.label.trim() } : {}),
    })),
  };

  const serialized = JSON.stringify(normalizedConfig);
  if (serialized.length > 3950) {
    throw ApiError.badRequest('Decoration configuration is too large; remove a few items.');
  }

  const cafe = await prisma.cafe.update({
    where: { id: cafeId },
    data: {
      sceneConfig: serialized,
      ...(payload.awningColor ? { awningColor: payload.awningColor } : {}),
    },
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
  setPopupNote,
  setActiveState,
  updateCafeScene,
  toPublicCafe,
};
