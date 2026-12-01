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

function toPublicFood(food) {
  if (!food) return null;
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
    price: food.price != null ? Number(food.price) : null,
    preparationTimeMinutes: food.preparationTimeMinutes,
    availableQuantity: food.availableQuantity,
    isEnabled: food.isEnabled,
    // Convenience flag — the same rule the ordering flow enforces in Phase 6.
    isOrderable: food.isEnabled && food.availableQuantity > 0,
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

  // The detail page needs to link back to the café it came from.
  return { ...toPublicFood(food), cafe: food.cafe };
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

  const food = await prisma.food.create({
    data: {
      ...data,
      // cafeId always comes from the authenticated route, never the body.
      cafeId,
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
  await getOwnedFood(cafeId, foodId);

  if (data.categoryId !== undefined) {
    await assertCategoryBelongsToCafe(cafeId, data.categoryId);
  }

  const food = await prisma.food.update({
    where: { id: foodId },
    data: {
      ...data,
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
  await getOwnedFood(cafeId, foodId);
  const food = await prisma.food.update({
    where: { id: foodId },
    data: { availableQuantity },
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
  deleteFood,
  getOwnedFood,
  parseIngredients,
  normalizeIngredients,
  toPublicFood,
};
