// Customer-facing discovery: café listing with distance, cuisines, dish search, and slug profiles.

const prisma = require('../config/db');
const { CAFE_STATUS, PLAN_TIERS } = require('../constants/plans');
const { haversineDistanceKm } = require('../utils/geo');
const { toPublicCafe } = require('./cafe.service');
const { toPublicFood } = require('./food.service');
const reviewService = require('./review.service');
const subscriptionService = require('./subscription.service');
const { containsCI } = require('../utils/prismaSearch');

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
    ...(categoryName ? { category: { name: containsCI(categoryName) } } : {}),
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
            { cuisineTags: containsCI(cuisineTerm) },
            { foods: { some: { isEnabled: true, category: { name: containsCI(cuisineTerm) } } } },
            { foods: { some: { isEnabled: true, name: containsCI(cuisineTerm) } } },
          ],
        }
      : {}),
    ...(search
      ? {
          AND: [
            {
              OR: [
                { name: containsCI(search) },
                { description: containsCI(search) },
                { locationText: containsCI(search) },
                { cuisineTags: containsCI(search) },
                { owner: { name: containsCI(search) } },
                { foods: { some: { isEnabled: true, name: containsCI(search) } } },
              ],
            },
          ],
        }
      : {}),
    ...(hasFoodFilter ? { foods: { some: foodConditions } } : {}),
  };

  const hasUserLocation = lat !== undefined && lng !== undefined;

  const [{ byCafeId }, allMatching] = await Promise.all([
    reviewService.getCafeRatingStats(),
    prisma.cafe.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        owner: { select: { id: true, name: true } },
        subscription: true,
        promotions: { where: { isActive: true }, orderBy: [{ createdAt: 'desc' }] },
        _count: { select: { foods: true, reviews: true } },
      },
    }),
  ]);

  let enriched = allMatching.map((cafe) => {
    const distanceKm = hasUserLocation
      ? haversineDistanceKm(lat, lng, cafe.latitude, cafe.longitude)
      : null;
    const activePromotions =
      cafe.subscription?.plan === PLAN_TIERS.PRO ? cafe.promotions || [] : [];
    const ratingStats = byCafeId[cafe.id] || {
      avgRating: null,
      avgServingRating: null,
      reviewCount: cafe._count?.reviews ?? 0,
      isBestChefOfMonth: false,
    };

    const publicCafe = toPublicCafe(cafe);

    return {
      ...publicCafe,
      has3dScene: Boolean(publicCafe.scene),
      foodCount: cafe._count?.foods ?? 0,
      reviewCount: ratingStats.reviewCount,
      avgRating: ratingStats.avgRating,
      avgServingRating: ratingStats.avgServingRating,
      isBestChefOfMonth: ratingStats.isBestChefOfMonth,
      isOpenNow: isCafeOpenNow(cafe),
      cutoffStatus: getCutoffStatus(cafe),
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
  surplusOnly,
  cafeId,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
} = {}) {
  const take = Math.min(pageSize, MAX_PAGE_SIZE);
  const skip = (page - 1) * take;
  const now = new Date();

  const where = {
    isEnabled: true,
    cafe: { isActive: true, status: CAFE_STATUS.APPROVED },
    ...(cafeId ? { cafeId } : {}),
    ...(availableOnly || surplusOnly ? { availableQuantity: { gt: 0 } } : {}),
    ...(surplusOnly
      ? {
          surplusDiscountPercent: { gte: 10 },
          surplusExpiresAt: { gt: now },
        }
      : {}),
    ...(categoryName ? { category: { name: containsCI(categoryName) } } : {}),
    ...(search
      ? {
          OR: [
            { name: containsCI(search) },
            { description: containsCI(search) },
            { ingredients: containsCI(search) },
          ],
        }
      : {}),
  };

  const rawFoods = await prisma.food.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }],
    include: {
      category: { select: { name: true } },
      cafe: {
        select: { id: true, name: true, slug: true, profileImageUrl: true, locationText: true },
      },
    },
  });

  // Evaluate minPrice/maxPrice against effectivePrice so discounted surplus dishes
  // show up in student budget searches (e.g. "Under Rs 300").
  const mapped = rawFoods
    .map((food) => ({
      ...toPublicFood(food),
      cafe: food.cafe,
    }))
    .filter((food) => {
      if (surplusOnly && !food.isSurplusActive) return false;
      const comparePrice = food.effectivePrice ?? food.price ?? 0;
      if (minPrice !== undefined && comparePrice < minPrice) return false;
      if (maxPrice !== undefined && comparePrice > maxPrice) return false;
      return true;
    });

  // Sort active surplus deals first when browsing dishes so budget meals stand out
  mapped.sort((a, b) => Number(b.isSurplusActive) - Number(a.isSurplusActive));

  const totalItems = mapped.length;
  const paged = mapped.slice(skip, skip + take);

  return {
    foods: paged,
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

  const [{ byCafeId }, orderQuotaReached] = await Promise.all([
    reviewService.getCafeRatingStats(),
    subscriptionService.isCafeOrderQuotaReached(cafe.id),
  ]);
  const ratingStats = byCafeId[cafe.id] || {
    avgRating: null,
    avgServingRating: null,
    reviewCount: cafe._count?.reviews ?? 0,
    isBestChefOfMonth: false,
  };

  return {
    cafe: {
      ...toPublicCafe(cafe),
      reviewCount: ratingStats.reviewCount,
      avgRating: ratingStats.avgRating,
      avgServingRating: ratingStats.avgServingRating,
      isBestChefOfMonth: ratingStats.isBestChefOfMonth,
      isOpenNow: isCafeOpenNow(cafe),
      cutoffStatus: getCutoffStatus(cafe),
      orderQuotaReached,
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

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function isCafeOpenNow(cafe) {
  if (!cafe.openingTime || !cafe.closingTime) return null;

  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();

  const open = toMinutes(cafe.openingTime);
  const close = toMinutes(cafe.closingTime);

  return close > open ? current >= open && current < close : current >= open || current < close;
}

function getCutoffStatus(cafe) {
  const cutoffTime = cafe?.cutoffTime || null;
  if (!cutoffTime || !/^\d{2}:\d{2}$/.test(cutoffTime)) {
    return { cutoffTime: null, isAfterCutoff: false, minutesRemaining: null };
  }
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const cutoff = toMinutes(cutoffTime);
  const diff = cutoff - current;
  return {
    cutoffTime,
    isAfterCutoff: diff <= 0,
    minutesRemaining: Math.max(0, diff),
  };
}

module.exports = {
  listCafes,
  searchFoods,
  getCafeProfile,
  getCafeProfileBySlug,
  isCafeOpenNow,
  getCutoffStatus,
};
