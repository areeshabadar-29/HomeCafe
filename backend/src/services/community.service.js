// Business logic for Student Tiffin Passes, Kitchen Follows/Favorites, and Hall of Taste Leaderboard.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { CAFE_STATUS } = require('../constants/plans');
const { ORDER_STATUS } = require('../constants/orderStatus');
const reviewService = require('./review.service');

const TIFFIN_PLANS = Object.freeze({
  WEEKLY_5: {
    planType: 'WEEKLY_5',
    label: 'Weekly 5-Day Tiffin Pass',
    totalMeals: 5,
    discountPercent: 10,
  },
  MONTHLY_20: {
    planType: 'MONTHLY_20',
    label: 'Monthly 20-Day Student Mess Pass',
    totalMeals: 20,
    discountPercent: 18,
  },
});

function dateKeyWithOffset(daysFromToday = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseSkippedDates(raw) {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializeTiffinPass(pass) {
  const skippedDates = parseSkippedDates(pass.skippedDates);
  const tomorrow = dateKeyWithOffset(1);
  return {
    id: pass.id,
    customerId: pass.customerId,
    cafeId: pass.cafeId,
    cafe: pass.cafe || null,
    planType: pass.planType,
    planLabel: TIFFIN_PLANS[pass.planType]?.label || pass.planType,
    mealSlot: pass.mealSlot,
    totalMeals: Number(pass.totalMeals),
    remainingMeals: Number(pass.remainingMeals),
    usedMeals: Math.max(0, Number(pass.totalMeals) - Number(pass.remainingMeals)),
    pricePaid: Number(pass.pricePaid),
    discountPercent: Number(pass.discountPercent || 10),
    skippedDates,
    isTomorrowSkipped: skippedDates.includes(tomorrow),
    status: pass.status,
    nextDeliveryDate: pass.nextDeliveryDate || tomorrow,
    notes: pass.notes || null,
    createdAt: pass.createdAt,
  };
}

async function listMyTiffinPasses(customerId) {
  const passes = await prisma.tiffinPass.findMany({
    where: { customerId },
    orderBy: [{ createdAt: 'desc' }],
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });
  return passes.map(serializeTiffinPass);
}

async function createTiffinPass(customerId, { cafeId, planType, mealSlot = 'LUNCH', notes }) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Kitchen not found or currently paused');
  }

  const plan = TIFFIN_PLANS[planType];
  if (!plan) {
    throw ApiError.badRequest('Invalid Tiffin Pass plan');
  }

  const foods = await prisma.food.findMany({
    where: { cafeId, isEnabled: true },
  });
  const avgMealPrice =
    foods.length > 0
      ? Math.round(foods.reduce((sum, f) => sum + Number(f.price || 0), 0) / foods.length)
      : 320;
  const boundedPerMeal = Math.max(180, Math.min(750, avgMealPrice));
  const rawTotal = boundedPerMeal * plan.totalMeals;
  const pricePaid = Math.round(rawTotal * (1 - plan.discountPercent / 100));

  const created = await prisma.tiffinPass.create({
    data: {
      customerId,
      cafeId,
      planType: plan.planType,
      mealSlot,
      totalMeals: plan.totalMeals,
      remainingMeals: plan.totalMeals,
      pricePaid,
      discountPercent: plan.discountPercent,
      skippedDates: JSON.stringify([]),
      status: 'ACTIVE',
      nextDeliveryDate: dateKeyWithOffset(1),
      notes: notes || null,
    },
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });

  return serializeTiffinPass(created);
}

async function getOwnedPass(customerId, passId) {
  const pass = await prisma.tiffinPass.findUnique({
    where: { id: passId },
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });
  if (!pass || pass.customerId !== customerId) {
    throw ApiError.notFound('Tiffin pass not found');
  }
  return pass;
}

async function skipTomorrow(customerId, passId) {
  const pass = await getOwnedPass(customerId, passId);
  if (pass.status !== 'ACTIVE') {
    throw ApiError.badRequest('Only active tiffin passes can skip tomorrow');
  }
  if (pass.remainingMeals <= 0) {
    throw ApiError.badRequest('No meal credits remaining on this pass');
  }

  const tomorrow = dateKeyWithOffset(1);
  const dayAfter = dateKeyWithOffset(2);
  const existingSkips = parseSkippedDates(pass.skippedDates);
  const nextSkips = existingSkips.includes(tomorrow) ? existingSkips : [...existingSkips, tomorrow];

  const updated = await prisma.tiffinPass.update({
    where: { id: passId },
    data: {
      skippedDates: JSON.stringify(nextSkips),
      nextDeliveryDate: dayAfter,
    },
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });

  return serializeTiffinPass(updated);
}

async function redeemMealCredit(customerId, passId) {
  const pass = await getOwnedPass(customerId, passId);
  if (pass.status !== 'ACTIVE') {
    throw ApiError.badRequest('Resume this tiffin pass before redeeming a meal');
  }
  if (pass.remainingMeals <= 0) {
    throw ApiError.badRequest('All meal credits on this pass have been used');
  }

  const nextRemaining = pass.remainingMeals - 1;
  const nextStatus = nextRemaining === 0 ? 'COMPLETED' : 'ACTIVE';

  const updated = await prisma.tiffinPass.update({
    where: { id: passId },
    data: {
      remainingMeals: nextRemaining,
      status: nextStatus,
      nextDeliveryDate: nextRemaining > 0 ? dateKeyWithOffset(1) : null,
    },
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });

  return serializeTiffinPass(updated);
}

async function updateTiffinPassStatus(customerId, passId, status) {
  const pass = await getOwnedPass(customerId, passId);
  if (pass.status === 'COMPLETED') {
    throw ApiError.badRequest('Completed passes cannot be modified');
  }
  const updated = await prisma.tiffinPass.update({
    where: { id: passId },
    data: { status },
    include: {
      cafe: {
        select: {
          id: true,
          name: true,
          slug: true,
          locationText: true,
          awningColor: true,
        },
      },
    },
  });
  return serializeTiffinPass(updated);
}

async function toggleFollow(userId, cafeId) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Kitchen not found');
  }

  const existing = await prisma.follow.findUnique({
    where: { followerId_cafeId: { followerId: userId, cafeId } },
  });

  let following;
  if (existing) {
    await prisma.follow.delete({ where: { id: existing.id } });
    following = false;
  } else {
    await prisma.follow.create({ data: { followerId: userId, cafeId } });
    following = true;
  }

  const followerCount = await prisma.follow.count({ where: { cafeId } });
  return { following, followerCount };
}

async function toggleFavorite(userId, cafeId) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Kitchen not found');
  }

  const existing = await prisma.favorite.findUnique({
    where: { userId_cafeId: { userId, cafeId } },
  });

  let favorited;
  if (existing) {
    await prisma.favorite.delete({ where: { id: existing.id } });
    favorited = false;
  } else {
    await prisma.favorite.create({ data: { userId, cafeId } });
    favorited = true;
  }

  const favoriteCount = await prisma.favorite.count({ where: { cafeId } });
  return { favorited, favoriteCount };
}

async function getCafeCommunityState(cafeId, userId = null) {
  const [followerCount, favoriteCount, followRow, favRow] = await Promise.all([
    prisma.follow.count({ where: { cafeId } }),
    prisma.favorite.count({ where: { cafeId } }),
    userId
      ? prisma.follow.findUnique({ where: { followerId_cafeId: { followerId: userId, cafeId } } })
      : null,
    userId
      ? prisma.favorite.findUnique({ where: { userId_cafeId: { userId, cafeId } } })
      : null,
  ]);
  return {
    followerCount,
    favoriteCount,
    following: Boolean(followRow),
    favorited: Boolean(favRow),
  };
}

async function getLeaderboard(userId = null) {
  const [cafes, ratingStats, orders, follows, favorites, assignments] = await Promise.all([
    prisma.cafe.findMany({
      where: { status: CAFE_STATUS.APPROVED, isActive: true },
      include: {
        owner: { select: { name: true } },
        foods: { where: { isEnabled: true }, select: { price: true } },
      },
    }),
    reviewService.getCafeRatingStats(),
    prisma.order.findMany({
      where: { status: { notIn: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED] } },
    }),
    prisma.follow.findMany(),
    prisma.favorite.findMany(),
    prisma.deliveryAssignment.findMany({
      where: { status: 'DELIVERED' },
      include: {
        driver: {
          select: {
            id: true,
            name: true,
            driverProfile: { select: { vehicleType: true, plateNumber: true } },
          },
        },
      },
    }),
  ]);

  const followersByCafe = new Map();
  for (const f of follows) {
    followersByCafe.set(f.cafeId, (followersByCafe.get(f.cafeId) || 0) + 1);
  }

  const favoritesByCafe = new Map();
  for (const fav of favorites) {
    favoritesByCafe.set(fav.cafeId, (favoritesByCafe.get(fav.cafeId) || 0) + 1);
  }

  const ordersByCafe = new Map();
  const customersByCafe = new Map();
  for (const o of orders) {
    ordersByCafe.set(o.cafeId, (ordersByCafe.get(o.cafeId) || 0) + 1);
    if (!customersByCafe.has(o.cafeId)) customersByCafe.set(o.cafeId, new Map());
    const cmap = customersByCafe.get(o.cafeId);
    cmap.set(o.customerId, (cmap.get(o.customerId) || 0) + 1);
  }

  const enrichedCafes = cafes.map((cafe) => {
    const stats = ratingStats.byCafeId?.[cafe.id] || null;
    const totalOrders = ordersByCafe.get(cafe.id) || 0;
    const customerMap = customersByCafe.get(cafe.id) || new Map();
    const repeatCustomers = [...customerMap.values()].filter((cnt) => cnt >= 2).length;
    const followerCount = followersByCafe.get(cafe.id) || 0;
    const favoriteCount = favoritesByCafe.get(cafe.id) || 0;
    const avgPrice =
      cafe.foods?.length > 0
        ? Math.round(cafe.foods.reduce((s, f) => s + Number(f.price || 0), 0) / cafe.foods.length)
        : null;

    const badges = ['Verified Home Cook'];
    if (ratingStats.bestChefCafeId === cafe.id) badges.unshift('Best Chef of the Month');
    if (stats?.avgRating >= 4.5) badges.push('Top Rated');
    if (avgPrice != null && avgPrice <= 400) badges.push('Student Friendly');
    if (repeatCustomers > 0) badges.push('Most Reordered');

    return {
      id: cafe.id,
      name: cafe.name,
      slug: cafe.slug,
      ownerName: cafe.owner?.name || 'Home Chef',
      locationText: cafe.locationText || 'Local neighborhood',
      awningColor: cafe.awningColor || '#C84B31',
      cuisineTags: cafe.cuisineTags || '',
      avgRating: stats?.avgRating ?? null,
      reviewCount: stats?.reviewCount ?? 0,
      isBestChefOfMonth: ratingStats.bestChefCafeId === cafe.id,
      totalOrders,
      repeatCustomers,
      followerCount,
      favoriteCount,
      avgDishPrice: avgPrice,
      badges: badges.slice(0, 3),
    };
  });

  const bestChefs = [...enrichedCafes]
    .sort((a, b) => {
      if (a.isBestChefOfMonth !== b.isBestChefOfMonth) return a.isBestChefOfMonth ? -1 : 1;
      const ratingDiff = (b.avgRating || 0) - (a.avgRating || 0);
      if (ratingDiff !== 0) return ratingDiff;
      return b.followerCount + b.reviewCount - (a.followerCount + a.reviewCount);
    })
    .slice(0, 6);

  const mostReordered = [...enrichedCafes]
    .sort((a, b) => b.repeatCustomers * 3 + b.totalOrders - (a.repeatCustomers * 3 + a.totalOrders))
    .slice(0, 6);

  const riderMap = new Map();
  for (const a of assignments) {
    if (!a.driver) continue;
    const existing = riderMap.get(a.driver.id) || {
      driverId: a.driver.id,
      name: a.driver.name,
      vehicleType: a.driver.driverProfile?.vehicleType || 'BIKE',
      plateNumber: a.driver.driverProfile?.plateNumber || '',
      completedDeliveries: 0,
    };
    existing.completedDeliveries += 1;
    riderMap.set(a.driver.id, existing);
  }
  const topRiders = [...riderMap.values()]
    .sort((a, b) => b.completedDeliveries - a.completedDeliveries)
    .slice(0, 5);

  const myFollowingIds = userId
    ? follows.filter((f) => f.followerId === userId).map((f) => f.cafeId)
    : [];
  const myFavoriteIds = userId
    ? favorites.filter((f) => f.userId === userId).map((f) => f.cafeId)
    : [];

  return {
    bestChefs,
    mostReordered,
    topRiders,
    myFollowingIds,
    myFavoriteIds,
  };
}

module.exports = {
  TIFFIN_PLANS,
  listMyTiffinPasses,
  createTiffinPass,
  skipTomorrow,
  redeemMealCredit,
  updateTiffinPassStatus,
  toggleFollow,
  toggleFavorite,
  getCafeCommunityState,
  getLeaderboard,
};
