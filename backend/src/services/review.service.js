// Business logic for kitchen & dish reviews, serving ratings, and Best Chef of the Month award.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { CAFE_STATUS } = require('../constants/plans');

function round1(num) {
  return Math.round(num * 10) / 10;
}

function getMonthBounds() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
}

function parseReviewTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((t) => String(t).trim()).filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map((t) => String(t).trim()).filter(Boolean);
  } catch {
    // fallback to comma-separated string
  }
  return String(raw)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

function serializeReviewTags(tags) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  const cleaned = [...new Set(tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 6);
  return cleaned.length ? JSON.stringify(cleaned) : null;
}

function toPublicReview(review, verifiedCustomerIds = new Set()) {
  return {
    id: review.id,
    cafeId: review.cafeId,
    foodId: review.foodId || null,
    foodName: review.food?.name || null,
    orderId: review.orderId || null,
    customerId: review.customerId,
    customerName: review.customer?.name || 'Customer',
    rating: review.rating,
    servingRating: review.servingRating ?? review.rating,
    tags: parseReviewTags(review.tags),
    comment: review.comment || '',
    isVerifiedOrder: Boolean(review.orderId) || verifiedCustomerIds.has(review.customerId),
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

/**
 * Computes rating summaries across approved active kitchens and determines
 * which kitchen earns the "Best Chef of the Month" star badge.
 */
async function getCafeRatingStats() {
  const [reviews, approvedCafes] = await Promise.all([
    prisma.review.findMany({}),
    prisma.cafe.findMany({
      where: { isActive: true, status: CAFE_STATUS.APPROVED },
      select: { id: true },
    }),
  ]);

  const approvedSet = new Set(approvedCafes.map((c) => c.id));
  const { start, end } = getMonthBounds();

  const overallMap = new Map();
  const monthlyMap = new Map();

  for (const r of reviews) {
    if (!overallMap.has(r.cafeId)) {
      overallMap.set(r.cafeId, { sumRating: 0, sumServing: 0, servingCount: 0, count: 0 });
    }
    const bucket = overallMap.get(r.cafeId);
    bucket.sumRating += Number(r.rating);
    bucket.count += 1;
    if (r.servingRating != null) {
      bucket.sumServing += Number(r.servingRating);
      bucket.servingCount += 1;
    }

    const created = new Date(r.createdAt);
    if (created >= start && created < end) {
      if (!monthlyMap.has(r.cafeId)) {
        monthlyMap.set(r.cafeId, { sumRating: 0, sumServing: 0, servingCount: 0, count: 0 });
      }
      const m = monthlyMap.get(r.cafeId);
      m.sumRating += Number(r.rating);
      m.count += 1;
      if (r.servingRating != null) {
        m.sumServing += Number(r.servingRating);
        m.servingCount += 1;
      }
    }
  }

  // Pick Best Chef of the Month from current month reviews (or overall fallback if early in month)
  const sourceMap = monthlyMap.size > 0 ? monthlyMap : overallMap;
  let bestChefCafeId = null;
  let bestChefScore = -1;
  let bestChefCount = -1;

  for (const [cafeId, agg] of sourceMap.entries()) {
    if (!approvedSet.has(cafeId) || agg.count === 0) continue;
    const avgOverall = agg.sumRating / agg.count;
    const avgServing = agg.servingCount > 0 ? agg.sumServing / agg.servingCount : avgOverall;
    const combined = avgOverall * 0.65 + avgServing * 0.35;
    // Bayesian smoothing so 1 five-star review doesn't blindly beat sustained high ratings
    const weightedScore = (combined * agg.count + 3.8 * 1.5) / (agg.count + 1.5);
    if (
      weightedScore > bestChefScore ||
      (weightedScore === bestChefScore && agg.count > bestChefCount)
    ) {
      bestChefScore = weightedScore;
      bestChefCount = agg.count;
      bestChefCafeId = cafeId;
    }
  }

  const byCafeId = {};
  for (const [cafeId, agg] of overallMap.entries()) {
    const avgRating = agg.count > 0 ? round1(agg.sumRating / agg.count) : null;
    const avgServingRating =
      agg.servingCount > 0 ? round1(agg.sumServing / agg.servingCount) : avgRating;
    byCafeId[cafeId] = {
      avgRating,
      avgServingRating,
      reviewCount: agg.count,
      isBestChefOfMonth: cafeId === bestChefCafeId,
    };
  }

  return { byCafeId, bestChefCafeId };
}

async function listReviewsForCafe(cafeId, { foodId } = {}) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Café not found');
  }

  const [reviews, orders, ratingStats] = await Promise.all([
    prisma.review.findMany({
      where: {
        cafeId,
        ...(foodId ? { foodId } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        customer: { select: { id: true, name: true } },
        food: { select: { id: true, name: true } },
      },
    }),
    prisma.order.findMany({
      where: { cafeId },
      select: { customerId: true },
    }),
    getCafeRatingStats(),
  ]);

  const verifiedCustomers = new Set(orders.map((o) => o.customerId));
  const summary = ratingStats.byCafeId[cafeId] || {
    avgRating: null,
    avgServingRating: null,
    reviewCount: 0,
    isBestChefOfMonth: false,
  };

  return {
    summary,
    reviews: reviews.map((r) => toPublicReview(r, verifiedCustomers)),
  };
}

async function listOwnerReviewsForCafe(cafeId) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe) {
    throw ApiError.notFound('Café not found');
  }

  const [reviews, orders, ratingStats] = await Promise.all([
    prisma.review.findMany({
      where: { cafeId },
      orderBy: [{ createdAt: 'desc' }],
      include: {
        customer: { select: { id: true, name: true } },
        food: { select: { id: true, name: true } },
      },
    }),
    prisma.order.findMany({
      where: { cafeId },
      select: { customerId: true },
    }),
    getCafeRatingStats(),
  ]);

  const verifiedCustomers = new Set(orders.map((o) => o.customerId));
  const publicReviews = reviews.map((r) => toPublicReview(r, verifiedCustomers));

  const reviewCount = publicReviews.length;
  const avgRating = reviewCount
    ? round1(publicReviews.reduce((s, r) => s + Number(r.rating), 0) / reviewCount)
    : null;
  const avgServingRating = reviewCount
    ? round1(publicReviews.reduce((s, r) => s + Number(r.servingRating ?? r.rating), 0) / reviewCount)
    : null;

  const summary = ratingStats.byCafeId[cafeId] || {
    avgRating,
    avgServingRating,
    reviewCount,
    isBestChefOfMonth: false,
  };

  const ratingBreakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const tagMap = new Map();
  for (const rev of publicReviews) {
    const star = Math.min(5, Math.max(1, Math.round(Number(rev.rating))));
    ratingBreakdown[star] += 1;
    for (const tag of rev.tags || []) {
      tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
    }
  }

  const tagCounts = [...tagMap.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count);

  return {
    summary,
    ratingBreakdown,
    tagCounts,
    reviews: publicReviews,
  };
}

async function listReviewsForFood(foodId) {
  const food = await prisma.food.findUnique({ where: { id: foodId } });
  if (!food) {
    throw ApiError.notFound('Dish not found');
  }

  const reviews = await prisma.review.findMany({
    where: { foodId },
    orderBy: [{ createdAt: 'desc' }],
    include: {
      customer: { select: { id: true, name: true } },
      food: { select: { id: true, name: true } },
    },
  });

  const count = reviews.length;
  const avgRating = count
    ? round1(reviews.reduce((s, r) => s + Number(r.rating), 0) / count)
    : null;
  const servingList = reviews.filter((r) => r.servingRating != null);
  const avgServingRating = servingList.length
    ? round1(servingList.reduce((s, r) => s + Number(r.servingRating), 0) / servingList.length)
    : avgRating;

  return {
    summary: { avgRating, avgServingRating, reviewCount: count },
    reviews: reviews.map((r) => toPublicReview(r)),
  };
}

async function createOrUpdateCafeReview(
  customerId,
  cafeId,
  { rating, servingRating, foodId, orderId, tags, comment }
) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Café not found or currently unavailable');
  }

  if (cafe.ownerId === customerId) {
    throw ApiError.forbidden('You cannot review your own kitchen');
  }

  if (foodId) {
    const food = await prisma.food.findUnique({ where: { id: foodId } });
    if (!food || food.cafeId !== cafeId) {
      throw ApiError.badRequest('Selected dish does not belong to this kitchen');
    }
  }

  let verifiedOrderId = null;
  if (orderId) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.customerId !== customerId || order.cafeId !== cafeId) {
      throw ApiError.badRequest('Order does not match this customer and kitchen');
    }
    verifiedOrderId = order.id;
  } else {
    const pastOrder = await prisma.order.findFirst({
      where: { customerId, cafeId },
      select: { id: true },
    });
    if (pastOrder) verifiedOrderId = pastOrder.id;
  }

  const existing = await prisma.review.findFirst({
    where: orderId
      ? { customerId, orderId }
      : { customerId, cafeId, foodId: foodId || null },
  });

  const include = {
    customer: { select: { id: true, name: true } },
    food: { select: { id: true, name: true } },
  };

  const serializedTags = tags !== undefined ? serializeReviewTags(tags) : undefined;

  let saved;
  if (existing) {
    saved = await prisma.review.update({
      where: { id: existing.id },
      data: {
        rating,
        servingRating: servingRating ?? rating,
        orderId: verifiedOrderId ?? existing.orderId,
        ...(serializedTags !== undefined ? { tags: serializedTags } : {}),
        comment: comment !== undefined ? comment : existing.comment,
      },
      include,
    });
  } else {
    saved = await prisma.review.create({
      data: {
        customerId,
        cafeId,
        foodId: foodId || null,
        orderId: verifiedOrderId,
        rating,
        servingRating: servingRating ?? rating,
        tags: serializedTags ?? null,
        comment: comment || null,
      },
      include,
    });
  }

  const updatedList = await listReviewsForCafe(cafeId);
  return {
    review: toPublicReview(saved, new Set(verifiedOrderId ? [customerId] : [])),
    ...updatedList,
  };
}

module.exports = {
  getCafeRatingStats,
  listReviewsForCafe,
  listOwnerReviewsForCafe,
  listReviewsForFood,
  createOrUpdateCafeReview,
};
