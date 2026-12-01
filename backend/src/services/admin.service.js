// Super Admin platform governance: stats, cafe approval/suspension, and plan overrides.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { CAFE_STATUS, PLAN_CATALOG } = require('../constants/plans');
const { ORDER_STATUS } = require('../constants/orderStatus');
const subscriptionService = require('./subscription.service');

async function getPlatformStats() {
  const [users, cafes, orders, subscriptions] = await Promise.all([
    prisma.user.count(),
    prisma.cafe.findMany({ include: { subscription: true } }),
    prisma.order.findMany(),
    prisma.subscription.findMany(),
  ]);

  const customers = await prisma.user.count({ where: { role: ROLES.CUSTOMER } });
  const owners = await prisma.user.count({ where: { role: ROLES.CAFE_OWNER } });

  const approvedCafes = cafes.filter((c) => c.status === CAFE_STATUS.APPROVED).length;
  const pendingCafes = cafes.filter((c) => c.status === CAFE_STATUS.PENDING).length;
  const suspendedCafes = cafes.filter((c) => c.status === CAFE_STATUS.SUSPENDED).length;

  const validOrders = orders.filter(
    (o) => o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.REJECTED
  );
  const totalGmv = Math.round(validOrders.reduce((s, o) => s + Number(o.total), 0) * 100) / 100;

  const planBreakdown = { FREE: 0, BASIC: 0, PRO: 0 };
  let estimatedMrr = 0;
  for (const sub of subscriptions) {
    if (sub.plan in planBreakdown) planBreakdown[sub.plan] += 1;
    estimatedMrr += Number(sub.pricePerMonth || 0);
  }

  return {
    users: { total: users, customers, owners },
    cafes: {
      total: cafes.length,
      approved: approvedCafes,
      pending: pendingCafes,
      suspended: suspendedCafes,
    },
    orders: {
      total: orders.length,
      valid: validOrders.length,
      totalGmv,
    },
    subscriptions: {
      breakdown: planBreakdown,
      estimatedMrr,
    },
  };
}

async function listAllCafes({ status, search } = {}) {
  const cafes = await prisma.cafe.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { slug: { contains: search } },
              { locationText: { contains: search } },
              { owner: { name: { contains: search } } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
    include: {
      owner: { select: { id: true, name: true, email: true } },
      subscription: true,
      _count: { select: { foods: true, orders: true } },
    },
  });

  const enriched = await Promise.all(
    cafes.map(async (cafe) => {
      const monthlyOrders = await subscriptionService.getMonthlyOrderCount(cafe.id);
      return {
        id: cafe.id,
        name: cafe.name,
        slug: cafe.slug,
        locationText: cafe.locationText,
        status: cafe.status,
        isActive: cafe.isActive,
        createdAt: cafe.createdAt,
        owner: cafe.owner,
        plan: cafe.subscription?.plan || 'FREE',
        monthlyOrderLimit: cafe.subscription?.monthlyOrderLimit ?? 30,
        monthlyOrders,
        foodCount: cafe._count?.foods ?? 0,
        totalOrders: cafe._count?.orders ?? 0,
      };
    })
  );

  return enriched;
}

async function updateCafeStatus(cafeId, status) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe) {
    throw ApiError.notFound('Café not found');
  }
  const updated = await prisma.cafe.update({
    where: { id: cafeId },
    data: { status },
    include: { owner: { select: { id: true, name: true, email: true } }, subscription: true },
  });
  return updated;
}

async function updateCafePlan(cafeId, plan) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe) {
    throw ApiError.notFound('Café not found');
  }
  const planInfo = PLAN_CATALOG[plan];
  if (!planInfo) {
    throw ApiError.badRequest('Invalid plan tier');
  }
  return subscriptionService.upgradePlan(cafeId, {
    plan,
    paymentMethod: 'ADMIN_OVERRIDE',
  });
}

module.exports = {
  getPlatformStats,
  listAllCafes,
  updateCafeStatus,
  updateCafePlan,
};
