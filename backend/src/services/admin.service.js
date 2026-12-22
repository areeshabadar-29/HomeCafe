// Super Admin platform governance: stats, area breakdown, cafe filters, approval/suspension, and plan overrides.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { CAFE_STATUS, PLAN_CATALOG } = require('../constants/plans');
const { ORDER_STATUS } = require('../constants/orderStatus');
const subscriptionService = require('./subscription.service');
const { containsCI } = require('../utils/prismaSearch');

function round2(n) {
  return Math.round(n * 100) / 100;
}

function extractLocationParts(locationText) {
  const raw = String(locationText || '').trim();
  if (!raw) {
    return { areaLabel: 'Unspecified area', cityLabel: 'Unspecified' };
  }
  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      areaLabel: parts.slice(0, -1).join(', '),
      cityLabel: parts[parts.length - 1],
    };
  }
  return { areaLabel: parts[0], cityLabel: parts[0] };
}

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
  const totalGmv = round2(validOrders.reduce((s, o) => s + Number(o.total), 0));

  const gmvByCafeId = new Map();
  const orderCountByCafeId = new Map();
  for (const order of validOrders) {
    gmvByCafeId.set(order.cafeId, round2((gmvByCafeId.get(order.cafeId) || 0) + Number(order.total)));
    orderCountByCafeId.set(order.cafeId, (orderCountByCafeId.get(order.cafeId) || 0) + 1);
  }

  const areaMap = new Map();
  for (const cafe of cafes) {
    const { areaLabel, cityLabel } = extractLocationParts(cafe.locationText);
    const key = cafe.locationText?.trim() || 'Unspecified area';
    const entry = areaMap.get(key) || {
      key,
      area: areaLabel,
      city: cityLabel,
      cafeCount: 0,
      approvedCount: 0,
      pendingCount: 0,
      suspendedCount: 0,
      orderCount: 0,
      gmv: 0,
      planBreakdown: { FREE: 0, BASIC: 0, PRO: 0 },
    };
    entry.cafeCount += 1;
    if (cafe.status === CAFE_STATUS.APPROVED) entry.approvedCount += 1;
    else if (cafe.status === CAFE_STATUS.PENDING) entry.pendingCount += 1;
    else if (cafe.status === CAFE_STATUS.SUSPENDED) entry.suspendedCount += 1;
    entry.orderCount += orderCountByCafeId.get(cafe.id) || 0;
    entry.gmv = round2(entry.gmv + (gmvByCafeId.get(cafe.id) || 0));
    const tier = cafe.subscription?.plan || 'FREE';
    if (tier in entry.planBreakdown) entry.planBreakdown[tier] += 1;
    areaMap.set(key, entry);
  }

  const areas = [...areaMap.values()].sort(
    (a, b) => b.cafeCount - a.cafeCount || b.gmv - a.gmv || a.key.localeCompare(b.key)
  );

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
    areas,
  };
}

async function listAllCafes({ status, plan, area, search } = {}) {
  const [cafes, allOrders] = await Promise.all([
    prisma.cafe.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: containsCI(search) },
                { slug: containsCI(search) },
                { locationText: containsCI(search) },
                { owner: { name: containsCI(search) } },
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
    }),
    prisma.order.findMany({
      select: { cafeId: true, total: true, status: true },
    }),
  ]);

  const gmvByCafeId = new Map();
  for (const order of allOrders) {
    if (order.status === ORDER_STATUS.CANCELLED || order.status === ORDER_STATUS.REJECTED) {
      continue;
    }
    gmvByCafeId.set(
      order.cafeId,
      round2((gmvByCafeId.get(order.cafeId) || 0) + Number(order.total || 0))
    );
  }

  const enriched = await Promise.all(
    cafes.map(async (cafe) => {
      const monthlyOrders = await subscriptionService.getMonthlyOrderCount(cafe.id);
      const { areaLabel, cityLabel } = extractLocationParts(cafe.locationText);
      const cafePlan = cafe.subscription?.plan || 'FREE';

      return {
        id: cafe.id,
        name: cafe.name,
        slug: cafe.slug,
        locationText: cafe.locationText,
        areaLabel,
        cityLabel,
        status: cafe.status,
        isActive: cafe.isActive,
        createdAt: cafe.createdAt,
        owner: cafe.owner,
        plan: cafePlan,
        monthlyOrderLimit: cafe.subscription?.monthlyOrderLimit ?? 30,
        monthlyOrders,
        foodCount: cafe._count?.foods ?? 0,
        totalOrders: cafe._count?.orders ?? 0,
        gmv: gmvByCafeId.get(cafe.id) || 0,
      };
    })
  );

  let filtered = enriched;
  if (plan) {
    filtered = filtered.filter((c) => c.plan === plan);
  }
  if (area) {
    const areaLower = area.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        (c.locationText || '').toLowerCase().includes(areaLower) ||
        c.areaLabel.toLowerCase().includes(areaLower) ||
        c.cityLabel.toLowerCase().includes(areaLower)
    );
  }

  return filtered;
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
