// Customer-facing discovery: café listing with distance, cuisines, dish search, and slug profiles.

const prisma = require('../config/db');
const { CAFE_STATUS, PLAN_TIERS } = require('../constants/plans');
const { haversineDistanceKm } = require('../utils/geo');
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

async function listCafes({
  search,
  categoryName,
  cuisine,
  minPrice,
  maxPrice,
  supportsDelivery,
  supportsPickup,
  availableOnly,
  lat,
  lng,
  radiusKm,
  sort,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
} = {}) {
  const take = Math.min(pageSize, MAX_PAGE_SIZE);
  const skip = (page - 1) * take;
  const cuisineTerm = cuisine || categoryName;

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
    status: CAFE_STATUS.APPROVED,
    ...(supportsDelivery ? { supportsDelivery: true } : {}),
    ...(supportsPickup ? { supportsPickup: true } : {}),
    ...(cuisineTerm
      ? {
          OR: [
            { cuisineTags: { contains: cuisineTerm } },
            { foods: { some: { isEnabled: true, category: { name: { contains: cuisineTerm } } } } },
            { foods: { some: { isEnabled: true, name: { contains: cuisineTerm } } } },
          ],
        }
      : {}),
    ...(search
      ? {
          AND: [
            {
              OR: [
                { name: { contains: search } },
                { description: { contains: search } },
                { locationText: { contains: search } },
                { cuisineTags: { contains: search } },
                { owner: { name: { contains: search } } },
                { foods: { some: { isEnabled: true, name: { contains: search } } } },
              ],
            },
          ],
        }
      : {}),
    ...(hasFoodFilter ? { foods: { some: foodConditions } } : {}),
  };

  const hasUserLocation = lat !== undefined && lng !== undefined;

  const allMatching = await prisma.cafe.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }],
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
      promotions: { where: { isActive: true }, orderBy: [{ createdAt: 'desc' }] },
      _count: { select: { foods: true, reviews: true } },
    },
  });

  let enriched = allMatching.map((cafe) => {
    const distanceKm = hasUserLocation
      ? haversineDistanceKm(lat, lng, cafe.latitude, cafe.longitude)
      : null;
    const activePromotions =
      cafe.subscription?.plan === PLAN_TIERS.PRO ? cafe.promotions || [] : [];

    return {
      ...toPublicCafe(cafe),
      foodCount: cafe._count?.foods ?? 0,
      reviewCount: cafe._count?.reviews ?? 0,
      isOpenNow: isCafeOpenNow(cafe),
      distanceKm,
      activePromotion: activePromotions[0]
        ? {
            code: activePromotions[0].code,
            title: activePromotions[0].title,
            discountPercent: activePromotions[0].discountPercent,
          }
        : null,
    };
  });

  if (hasUserLocation && radiusKm !== undefined) {
    enriched = enriched.filter(
      (c) => c.distanceKm !== null && c.distanceKm <= radiusKm
    );
  }

  if (hasUserLocation && (sort === 'nearest' || !sort)) {
    enriched.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  }

  const totalItems = enriched.length;
  const paged = enriched.slice(skip, skip + take);

  return {
    cafes: paged,
    pagination: buildPagination({ page, pageSize: take, totalItems }),
  };
}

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
    cafe: { isActive: true, status: CAFE_STATUS.APPROVED },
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
        cafe: {
          select: { id: true, name: true, slug: true, profileImageUrl: true, locationText: true },
        },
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

async function buildCafeProfile(cafe) {
  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    return null;
  }

  const foods = (cafe.foods || []).map(toPublicFood);

  const groups = (cafe.categories || [])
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

  const activePromotions =
    cafe.subscription?.plan === PLAN_TIERS.PRO ? cafe.promotions || [] : [];

  return {
    cafe: {
      ...toPublicCafe(cafe),
      reviewCount: cafe._count?.reviews ?? 0,
      isOpenNow: isCafeOpenNow(cafe),
      activePromotions: activePromotions.map((p) => ({
        id: p.id,
        code: p.code,
        title: p.title,
        discountPercent: p.discountPercent,
      })),
    },
    menu: groups,
    totalItems: foods.length,
  };
}

async function getCafeProfile(cafeId) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
      promotions: { where: { isActive: true }, orderBy: [{ createdAt: 'desc' }] },
      categories: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
      foods: {
        where: { isEnabled: true },
        orderBy: [{ createdAt: 'desc' }],
        include: { category: { select: { name: true } } },
      },
      _count: { select: { reviews: true } },
    },
  });

  return buildCafeProfile(cafe);
}

async function getCafeProfileBySlug(slug) {
  const cafe = await prisma.cafe.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, name: true } },
      subscription: true,
      promotions: { where: { isActive: true }, orderBy: [{ createdAt: 'desc' }] },
      categories: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
      foods: {
        where: { isEnabled: true },
        orderBy: [{ createdAt: 'desc' }],
        include: { category: { select: { name: true } } },
      },
      _count: { select: { reviews: true } },
    },
  });

  return buildCafeProfile(cafe);
}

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

  return close > open ? current >= open && current < close : current >= open || current < close;
}

module.exports = {
  listCafes,
  searchFoods,
  getCafeProfile,
  getCafeProfileBySlug,
  isCafeOpenNow,
};
