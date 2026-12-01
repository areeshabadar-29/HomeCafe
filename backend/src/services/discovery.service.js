// Customer-facing discovery: café listing, dish search, filters, pagination.
//
// Kept separate from cafe.service.js / food.service.js on purpose. Those
// serve owners managing their own records; this one serves anonymous
// customers browsing the catalogue, and has different rules: it only ever
// returns ACTIVE cafés and ENABLED dishes, and it deals in pages rather
// than whole collections.
//
// IMPORTANT (SQL Server): do NOT add `mode: 'insensitive'` to the
// `contains` filters below. Prisma does not support that option on SQL
// Server and will throw. SQL Server's default collation
// (SQL_Latin1_General_CP1_CI_AS) is already case-insensitive, so `contains`
// matches regardless of case without it.

const prisma = require('../config/db');
const { toPublicCafe } = require('./cafe.service');
const { toPublicFood } = require('./food.service');

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;

function buildPagination({ page, pageSize, totalItems }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * Café listing with keyword search and filters.
 *
 * `search` matches café name, description or location. `minPrice`/`maxPrice`
 * and `categoryName` are dish-level filters expressed as a relation filter —
 * a café is included when it has at least one enabled dish matching, which
 * is what a customer means by "cafés with desserts under 500".
 */
async function listCafes({
  search,
  categoryName,
  minPrice,
  maxPrice,
  supportsDelivery,
  supportsPickup,
  openNow,
  availableOnly,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
} = {}) {
  const take = Math.min(pageSize, MAX_PAGE_SIZE);
  const skip = (page - 1) * take;

  // Dish-level conditions, applied via the `foods` relation.
  const foodConditions = {
    isEnabled: true,
    ...(availableOnly ? { availableQuantity: { gt: 0 } } : {}),
    ...(categoryName ? { category: { name: { contains: categoryName } } } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          price: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
  };

  const hasFoodFilter =
    availableOnly || categoryName || minPrice !== undefined || maxPrice !== undefined;

  const where = {
    isActive: true,
    ...(supportsDelivery ? { supportsDelivery: true } : {}),
    ...(supportsPickup ? { supportsPickup: true } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { description: { contains: search } },
            { locationText: { contains: search } },
            // Also match cafés by the dishes they sell, so searching
            // "biryani" surfaces cafés that make it even if their name
            // doesn't say so.
            { foods: { some: { isEnabled: true, name: { contains: search } } } },
          ],
        }
      : {}),
    ...(hasFoodFilter ? { foods: { some: foodConditions } } : {}),
  };

  const [totalItems, cafes] = await Promise.all([
    prisma.cafe.count({ where }),
    prisma.cafe.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        owner: { select: { id: true, name: true } },
        _count: { select: { foods: true, reviews: true } },
      },
    }),
  ]);

  return {
    cafes: cafes.map((cafe) => ({
      ...toPublicCafe(cafe),
      foodCount: cafe._count.foods,
      reviewCount: cafe._count.reviews,
      isOpenNow: isCafeOpenNow(cafe),
    })),
    pagination: buildPagination({ page, pageSize: take, totalItems }),
  };
}

/**
 * Dish search across every café.
 * Matches dish name, description or ingredients — the ingredient match is
 * what lets a customer search "paneer" and find dishes that contain it.
 */
async function searchFoods({
  search,
  categoryName,
  minPrice,
  maxPrice,
  availableOnly,
  cafeId,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
} = {}) {
  const take = Math.min(pageSize, MAX_PAGE_SIZE);
  const skip = (page - 1) * take;

  const where = {
    isEnabled: true,
    // A dish is only discoverable while its café is open for business.
    cafe: { isActive: true },
    ...(cafeId ? { cafeId } : {}),
    ...(availableOnly ? { availableQuantity: { gt: 0 } } : {}),
    ...(categoryName ? { category: { name: { contains: categoryName } } } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          price: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { description: { contains: search } },
            { ingredients: { contains: search } },
          ],
        }
      : {}),
  };

  const [totalItems, foods] = await Promise.all([
    prisma.food.count({ where }),
    prisma.food.findMany({
      where,
      skip,
      take,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        category: { select: { name: true } },
        cafe: { select: { id: true, name: true, profileImageUrl: true } },
      },
    }),
  ]);

  return {
    foods: foods.map((food) => ({
      ...toPublicFood(food),
      cafe: food.cafe,
    })),
    pagination: buildPagination({ page, pageSize: take, totalItems }),
  };
}

/**
 * Full public café profile: the café plus its enabled menu, grouped by
 * category. One round trip instead of the three the profile page would
 * otherwise need.
 */
async function getCafeProfile(cafeId) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    include: {
      owner: { select: { id: true, name: true } },
      categories: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
      foods: {
        where: { isEnabled: true },
        orderBy: [{ createdAt: 'desc' }],
        include: { category: { select: { name: true } } },
      },
      _count: { select: { reviews: true } },
    },
  });

  if (!cafe || !cafe.isActive) {
    // Inactive cafés are invisible to customers; same 404 either way so a
    // closed café isn't distinguishable from a nonexistent one.
    return null;
  }

  const foods = cafe.foods.map(toPublicFood);

  // Group into the category order the owner defined, with anything
  // uncategorised collected at the end.
  const groups = cafe.categories
    .map((category) => ({
      categoryId: category.id,
      categoryName: category.name,
      foods: foods.filter((food) => food.categoryId === category.id),
    }))
    .filter((group) => group.foods.length > 0);

  const uncategorised = foods.filter((food) => !food.categoryId);
  if (uncategorised.length > 0) {
    groups.push({ categoryId: null, categoryName: 'Other', foods: uncategorised });
  }

  return {
    cafe: {
      ...toPublicCafe(cafe),
      reviewCount: cafe._count.reviews,
      isOpenNow: isCafeOpenNow(cafe),
    },
    menu: groups,
    totalItems: foods.length,
  };
}

/**
 * Best-effort open/closed flag from the stored "HH:mm" strings.
 *
 * Deliberately simple: it compares against the SERVER's clock, so it is a
 * display hint only and is never used to block an order. Proper handling
 * needs a per-café timezone on the Cafe model — worth adding before public
 * launch if cafés span more than one zone.
 */
function isCafeOpenNow(cafe) {
  if (!cafe.openingTime || !cafe.closingTime) return null;

  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();

  const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  const open = toMinutes(cafe.openingTime);
  const close = toMinutes(cafe.closingTime);

  // Handles cafés that close after midnight (e.g. 18:00 – 02:00).
  return close > open ? current >= open && current < close : current >= open || current < close;
}

module.exports = { listCafes, searchFoods, getCafeProfile, isCafeOpenNow };
