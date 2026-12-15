// Business logic for food/menu items.
//
// Note on ingredients: they are stored as a single comma-separated string
// (see prisma/schema.prisma). Normalisation and parsing happen HERE, in
// one place, so the future AI ingredient-matching feature can reuse
// `parseIngredients` / `listFoodsForCafe` instead of re-implementing them
// — see docs/ai-ingredient-feature.md.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

/** "Chicken, RICE ,  onions" -> ["chicken", "rice", "onions"] */
function parseIngredients(raw) {
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

/** Canonical stored form: trimmed, lowercased, de-duplicated, comma-joined. */
function normalizeIngredients(raw) {
  const parsed = parseIngredients(raw);
  return parsed.length ? [...new Set(parsed)].join(', ') : null;
}

function parseCustomizationConfig(rawConfig) {
  const empty = { spiceLevels: [], extras: [], removals: [] };
  if (!rawConfig) return empty;
  let parsed = rawConfig;
  if (typeof rawConfig === 'string') {
    try {
      parsed = JSON.parse(rawConfig);
    } catch {
      return empty;
    }
  }
  if (!parsed || typeof parsed !== 'object') return empty;
  return {
    spiceLevels: Array.isArray(parsed.spiceLevels)
      ? parsed.spiceLevels.map((s) => String(s).trim()).filter(Boolean)
      : [],
    extras: Array.isArray(parsed.extras)
      ? parsed.extras
          .filter((ex) => ex && ex.label)
          .map((ex, idx) => ({
            id: String(ex.id || `extra-${idx}`),
            label: String(ex.label).trim(),
            priceDelta: Math.max(0, Math.round(Number(ex.priceDelta || 0) * 100) / 100),
          }))
      : [],
    removals: Array.isArray(parsed.removals)
      ? parsed.removals.map((r) => String(r).trim()).filter(Boolean)
      : [],
  };
}

function serializeCustomizationConfig(input) {
  if (input === undefined) return undefined;
  if (input === null || input === '') return null;
  const parsed = parseCustomizationConfig(input);
  const hasAny =
    parsed.spiceLevels.length > 0 || parsed.extras.length > 0 || parsed.removals.length > 0;
  return hasAny ? JSON.stringify(parsed) : null;
}

function computeFoodPricing(food, now = new Date()) {
  const originalPrice = food?.price != null ? Number(food.price) : null;
  if (originalPrice === null) {
    return {
      originalPrice: null,
      effectivePrice: null,
      isSurplusActive: false,
      surplusDiscountPercent: null,
      surplusExpiresAt: null,
    };
  }

  const pct = Number(food.surplusDiscountPercent || 0);
  const expiresAt = food.surplusExpiresAt ? new Date(food.surplusExpiresAt) : null;
  const isSurplusActive = Boolean(
    pct >= 10 && pct <= 70 && expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt > now
  );
  const effectivePrice = isSurplusActive
    ? Math.max(1, Math.round(originalPrice * (1 - pct / 100) * 100) / 100)
    : originalPrice;

  return {
    originalPrice,
    effectivePrice,
    isSurplusActive,
    surplusDiscountPercent: isSurplusActive ? pct : null,
    surplusExpiresAt: isSurplusActive ? expiresAt : null,
  };
}

function toPublicFood(food) {
  if (!food) return null;
  const availableQty = Number(food.availableQuantity ?? 0);
  const dailyCapacity =
    food.dailyCapacity != null
      ? Math.max(Number(food.dailyCapacity), availableQty)
      : Math.max(availableQty, 12);
  const customizationOptions = parseCustomizationConfig(food.customizationConfig);
  const pricing = computeFoodPricing(food);
  return {
    id: food.id,
    cafeId: food.cafeId,
    categoryId: food.categoryId,
    categoryName: food.category?.name ?? null,
    name: food.name,
    description: food.description,
    imageUrl: food.imageUrl,
    // Exposed both ways: the raw string for edit forms, the array for display.
    ingredients: food.ingredients,
    ingredientList: parseIngredients(food.ingredients),
    // Prisma Decimal serialises to a string; hand the client a number so it
    // doesn't have to special-case money fields.
    price: pricing.originalPrice,
    originalPrice: pricing.originalPrice,
    effectivePrice: pricing.effectivePrice,
    isSurplusActive: pricing.isSurplusActive,
    surplusDiscountPercent: pricing.surplusDiscountPercent,
    surplusExpiresAt: pricing.surplusExpiresAt,
    preparationTimeMinutes: food.preparationTimeMinutes,
    availableQuantity: availableQty,
    dailyCapacity,
    customizationOptions,
    isEnabled: food.isEnabled,
    // Convenience flag — the same rule the ordering flow enforces.
    isOrderable: food.isEnabled && availableQty > 0,
    createdAt: food.createdAt,
  };
}

/**
 * Menu listing for one café.
 * `publicOnly` hides disabled dishes — used for the customer-facing view,
 * while owners see their full menu including disabled items.
 */
async function listFoodsForCafe(cafeId, { publicOnly = false, categoryId } = {}) {
  const foods = await prisma.food.findMany({
    where: {
      cafeId,
      ...(publicOnly ? { isEnabled: true } : {}),
      ...(categoryId ? { categoryId } : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
    include: { category: { select: { name: true } } },
  });
  return foods.map(toPublicFood);
}

async function getFoodById(foodId, { publicOnly = false } = {}) {
  const food = await prisma.food.findUnique({
    where: { id: foodId },
    include: {
      category: { select: { name: true } },
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          profileImageUrl: true,
          isActive: true,
          supportsDelivery: true,
          supportsPickup: true,
        },
      },
    },
  });

  if (!food) throw ApiError.notFound('Food item not found');

  // A disabled dish, or one belonging to a closed café, shouldn't be
  // reachable from the customer side.
  if (publicOnly && (!food.isEnabled || !food.cafe.isActive)) {
    throw ApiError.notFound('Food item not found');
  }

  const foodReviews = await prisma.review.findMany({ where: { foodId } });
  const reviewCount = foodReviews.length;
  const avgRating = reviewCount
    ? Math.round((foodReviews.reduce((s, r) => s + Number(r.rating), 0) / reviewCount) * 10) / 10
    : null;

  // The detail page needs to link back to the café it came from.
  return {
    ...toPublicFood(food),
    avgRating,
    reviewCount,
    cafe: food.cafe,
  };
}

/** Confirms a category (if given) belongs to the same café before linking. */
async function assertCategoryBelongsToCafe(cafeId, categoryId) {
  if (!categoryId) return;
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category || category.cafeId !== cafeId) {
    throw ApiError.badRequest('That category does not belong to this café');
  }
}

async function createFood(cafeId, data) {
  await assertCategoryBelongsToCafe(cafeId, data.categoryId);

  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    select: { defaultPrepTimeMinutes: true, defaultQuantity: true },
  });

  const resolvedPrepTime =
    data.preparationTimeMinutes !== undefined
      ? data.preparationTimeMinutes
      : cafe?.defaultPrepTimeMinutes ?? null;
  const qty =
    data.availableQuantity !== undefined
      ? Number(data.availableQuantity)
      : Number(cafe?.defaultQuantity ?? 10);
  const dailyCapacity =
    data.dailyCapacity !== undefined ? Math.max(Number(data.dailyCapacity), qty) : qty;
  const serializedCustom = serializeCustomizationConfig(data.customizationConfig);

  const food = await prisma.food.create({
    data: {
      ...data,
      // cafeId always comes from the authenticated route, never the body.
      cafeId,
      preparationTimeMinutes: resolvedPrepTime,
      availableQuantity: qty,
      dailyCapacity,
      ...(serializedCustom !== undefined ? { customizationConfig: serializedCustom } : {}),
      ingredients: normalizeIngredients(data.ingredients),
    },
    include: { category: { select: { name: true } } },
  });

  return toPublicFood(food);
}

/** Loads a food and confirms it belongs to the café in the route. */
async function getOwnedFood(cafeId, foodId) {
  const food = await prisma.food.findUnique({ where: { id: foodId } });
  if (!food || food.cafeId !== cafeId) {
    throw ApiError.notFound('Food item not found');
  }
  return food;
}

async function updateFood(cafeId, foodId, data) {
  const existing = await getOwnedFood(cafeId, foodId);

  if (data.categoryId !== undefined) {
    await assertCategoryBelongsToCafe(cafeId, data.categoryId);
  }

  const serializedCustom = serializeCustomizationConfig(data.customizationConfig);
  const nextQty =
    data.availableQuantity !== undefined
      ? Number(data.availableQuantity)
      : Number(existing.availableQuantity ?? 0);
  const nextCap =
    data.dailyCapacity !== undefined
      ? Math.max(Number(data.dailyCapacity), nextQty)
      : data.availableQuantity !== undefined && nextQty > (existing.dailyCapacity || 0)
        ? nextQty
        : undefined;

  const food = await prisma.food.update({
    where: { id: foodId },
    data: {
      ...data,
      ...(nextCap !== undefined ? { dailyCapacity: nextCap } : {}),
      ...(serializedCustom !== undefined ? { customizationConfig: serializedCustom } : {}),
      ...(data.ingredients !== undefined
        ? { ingredients: normalizeIngredients(data.ingredients) }
        : {}),
    },
    include: { category: { select: { name: true } } },
  });

  return toPublicFood(food);
}

async function setEnabledState(cafeId, foodId, isEnabled) {
  await getOwnedFood(cafeId, foodId);
  const food = await prisma.food.update({
    where: { id: foodId },
    data: { isEnabled },
    include: { category: { select: { name: true } } },
  });
  return toPublicFood(food);
}

/**
 * Daily-menu helper: set today's available quantity for a dish. Kept as its
 * own operation because owners do this far more often than a full edit.
 */
async function setAvailableQuantity(cafeId, foodId, availableQuantity) {
  const existing = await getOwnedFood(cafeId, foodId);
  const nextCap = Math.max(Number(existing.dailyCapacity || 0), availableQuantity);
  const food = await prisma.food.update({
    where: { id: foodId },
    data: { availableQuantity, dailyCapacity: nextCap },
    include: { category: { select: { name: true } } },
  });
  return toPublicFood(food);
}

/**
 * One-tap daily toggle for saved menu-library dishes:
 * - available=true: enables dish and restores plates to dailyCapacity (or cafe defaultQuantity / 10).
 * - available=false: marks dish sold out (availableQuantity=0) while keeping it in the menu library.
 */
async function setAvailableToday(cafeId, foodId, available) {
  const [existing, cafe] = await Promise.all([
    getOwnedFood(cafeId, foodId),
    prisma.cafe.findUnique({
      where: { id: cafeId },
      select: { defaultQuantity: true },
    }),
  ]);

  if (!available) {
    const food = await prisma.food.update({
      where: { id: foodId },
      data: { availableQuantity: 0 },
      include: { category: { select: { name: true } } },
    });
    return toPublicFood(food);
  }

  const fallbackQty = Math.max(
    1,
    Number(existing.dailyCapacity || 0) || Number(cafe?.defaultQuantity || 0) || 10
  );
  const nextQty = Number(existing.availableQuantity || 0) > 0 ? existing.availableQuantity : fallbackQty;
  const nextCap = Math.max(Number(existing.dailyCapacity || 0), nextQty);

  const food = await prisma.food.update({
    where: { id: foodId },
    data: {
      isEnabled: true,
      availableQuantity: nextQty,
      dailyCapacity: nextCap,
    },
    include: { category: { select: { name: true } } },
  });
  return toPublicFood(food);
}

/** Duplicates an owned dish inside the same café so owners can create variations in one tap. */
async function duplicateFood(cafeId, foodId) {
  const [existing, cafe] = await Promise.all([
    getOwnedFood(cafeId, foodId),
    prisma.cafe.findUnique({
      where: { id: cafeId },
      select: { defaultQuantity: true },
    }),
  ]);

  const baseName = `${existing.name} (Copy)`.slice(0, 120);
  const initialQty =
    Number(existing.dailyCapacity || 0) ||
    Number(existing.availableQuantity || 0) ||
    Number(cafe?.defaultQuantity || 0) ||
    10;

  const cloned = await prisma.food.create({
    data: {
      cafeId,
      categoryId: existing.categoryId,
      name: baseName,
      description: existing.description,
      imageUrl: existing.imageUrl,
      ingredients: existing.ingredients,
      price: existing.price,
      preparationTimeMinutes: existing.preparationTimeMinutes,
      availableQuantity: initialQty,
      dailyCapacity: initialQty,
      customizationConfig: existing.customizationConfig,
      isEnabled: true,
    },
    include: { category: { select: { name: true } } },
  });

  return toPublicFood(cloned);
}

/**
 * Repeats yesterday's menu by restoring dishes ordered or updated yesterday to available today.
 * If yesterday had no recorded activity, falls back to the most recent active dishes or library.
 */
async function repeatYesterdaysMenu(cafeId) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    select: { defaultQuantity: true },
  });
  const defaultQty = Math.max(1, Number(cafe?.defaultQuantity || 0) || 10);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const [allFoods, yesterdayOrderItems] = await Promise.all([
    prisma.food.findMany({ where: { cafeId } }),
    prisma.orderItem.findMany({
      where: {
        order: {
          cafeId,
          createdAt: { gte: yesterdayStart, lt: todayStart },
        },
      },
      select: { foodId: true },
    }),
  ]);

  if (allFoods.length === 0) {
    return { restoredCount: 0, source: 'empty', foods: [] };
  }

  const yesterdayIds = new Set(yesterdayOrderItems.map((i) => i.foodId));
  for (const f of allFoods) {
    const updated = new Date(f.updatedAt);
    if (f.isEnabled && updated >= yesterdayStart && updated < todayStart) {
      yesterdayIds.add(f.id);
    }
  }

  let targetFoods = allFoods.filter((f) => yesterdayIds.has(f.id));
  let source = 'yesterday';

  if (targetFoods.length === 0) {
    const recentOrderItems = await prisma.orderItem.findMany({
      where: { order: { cafeId, createdAt: { lt: todayStart } } },
      orderBy: [{ order: { createdAt: 'desc' } }],
      take: 30,
      select: { foodId: true },
    });
    const recentIds = new Set(recentOrderItems.map((i) => i.foodId));
    targetFoods = allFoods.filter((f) => recentIds.has(f.id));
    source = 'recent_orders';
  }

  if (targetFoods.length === 0) {
    targetFoods = allFoods.filter((f) => f.isEnabled);
    if (targetFoods.length === 0) {
      targetFoods = allFoods;
    }
    source = 'library';
  }

  const updates = targetFoods.map((f) => {
    const restoreQty = Math.max(1, Number(f.dailyCapacity || 0) || defaultQty);
    return prisma.food.update({
      where: { id: f.id },
      data: {
        isEnabled: true,
        availableQuantity: restoreQty,
        dailyCapacity: Math.max(Number(f.dailyCapacity || 0), restoreQty),
      },
    });
  });

  if (updates.length > 0) {
    await prisma.$transaction(updates);
  }

  const foods = await listFoodsForCafe(cafeId, { publicOnly: false });
  return { restoredCount: targetFoods.length, source, foods };
}

/**
 * Kitchen start-of-day tool: restores availableQuantity back to each dish's
 * configured dailyCapacity (where dailyCapacity > 0).
 */
async function resetDailyStock(cafeId) {
  const foods = await prisma.food.findMany({ where: { cafeId } });
  const updates = foods
    .filter(
      (f) =>
        Number(f.dailyCapacity ?? 0) > 0 &&
        Number(f.availableQuantity ?? 0) !== Number(f.dailyCapacity)
    )
    .map((f) =>
      prisma.food.update({
        where: { id: f.id },
        data: { availableQuantity: Number(f.dailyCapacity) },
      })
    );

  if (updates.length > 0) {
    await prisma.$transaction(updates);
  }

  return listFoodsForCafe(cafeId, { publicOnly: false });
}

async function setSurplusDeal(cafeId, foodId, { discountPercent, durationHours = 3 }) {
  await getOwnedFood(cafeId, foodId);
  const isClearing = Number(discountPercent) === 0;
  const food = await prisma.food.update({
    where: { id: foodId },
    data: {
      surplusDiscountPercent: isClearing ? null : Number(discountPercent),
      surplusExpiresAt: isClearing
        ? null
        : new Date(Date.now() + Number(durationHours || 3) * 60 * 60 * 1000),
    },
    include: { category: { select: { name: true } } },
  });
  return toPublicFood(food);
}

/**
 * Soft-disables instead of deleting when the dish has order history —
 * OrderItem rows reference it, and deleting would break past orders and
 * revenue reporting.
 */
async function deleteFood(cafeId, foodId) {
  await getOwnedFood(cafeId, foodId);

  const orderItemCount = await prisma.orderItem.count({ where: { foodId } });
  if (orderItemCount > 0) {
    const food = await prisma.food.update({
      where: { id: foodId },
      data: { isEnabled: false, availableQuantity: 0 },
      include: { category: { select: { name: true } } },
    });
    return { deleted: false, food: toPublicFood(food) };
  }

  await prisma.food.delete({ where: { id: foodId } });
  return { deleted: true, food: null };
}

module.exports = {
  listFoodsForCafe,
  getFoodById,
  createFood,
  updateFood,
  setEnabledState,
  setAvailableQuantity,
  setAvailableToday,
  setSurplusDeal,
  duplicateFood,
  repeatYesterdaysMenu,
  resetDailyStock,
  deleteFood,
  getOwnedFood,
  parseIngredients,
  normalizeIngredients,
  parseCustomizationConfig,
  computeFoodPricing,
  toPublicFood,
};
