// Business logic for customer ordering, tracking, owner Order Rail, and sales analytics.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const { CAFE_STATUS, PLAN_TIERS, PLAN_CATALOG } = require('../constants/plans');
const {
  ORDER_STATUS,
  isTransitionAllowed,
  isCustomerTransitionAllowed,
} = require('../constants/orderStatus');
const subscriptionService = require('./subscription.service');

function round2(n) {
  return Math.round(n * 100) / 100;
}

function toPublicOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber || 101,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    deliveryAddress: order.deliveryAddress,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount || 0),
    total: Number(order.total),
    promoCode: order.promoCode || null,
    notes: order.notes,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    cafe: order.cafe
      ? {
          id: order.cafe.id,
          name: order.cafe.name,
          slug: order.cafe.slug,
          awningColor: order.cafe.awningColor,
          ownerName: order.cafe.owner?.name,
        }
      : undefined,
    customer: order.customer
      ? {
          id: order.customer.id,
          name: order.customer.name,
          phone: order.customer.phone,
        }
      : undefined,
    items: (order.items || []).map((item) => ({
      id: item.id,
      foodId: item.foodId,
      name: item.food?.name,
      imageUrl: item.food?.imageUrl,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      lineTotal: Number(item.lineTotal),
    })),
  };
}

const ORDER_INCLUDE = {
  cafe: {
    select: {
      id: true,
      name: true,
      slug: true,
      awningColor: true,
      ownerId: true,
      owner: { select: { name: true } },
    },
  },
  customer: { select: { id: true, name: true, phone: true } },
  items: { include: { food: { select: { name: true, imageUrl: true } } } },
};

async function createOrder(
  customerId,
  { cafeId, items, fulfillmentType, deliveryAddress, notes, promoCode }
) {
  const cafe = await prisma.cafe.findUnique({
    where: { id: cafeId },
    include: { subscription: true },
  });

  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Café not found or currently unavailable');
  }

  if (fulfillmentType === 'DELIVERY' && !cafe.supportsDelivery) {
    throw ApiError.badRequest('This café does not offer delivery');
  }
  if (fulfillmentType === 'PICKUP' && !cafe.supportsPickup) {
    throw ApiError.badRequest('This café does not offer pickup');
  }

  // Server-enforced monthly subscription order quota
  await subscriptionService.assertOrderQuotaAvailable(cafeId);

  let activePromo = null;
  if (promoCode) {
    const sub = cafe.subscription;
    if (!sub || sub.plan !== PLAN_TIERS.PRO) {
      throw ApiError.badRequest('Promo code is not valid for this café');
    }
    const normalized = String(promoCode).trim().toUpperCase();
    activePromo = await prisma.promotion.findUnique({
      where: { cafeId_code: { cafeId, code: normalized } },
    });
    if (!activePromo || !activePromo.isActive) {
      throw ApiError.badRequest(`Promo code "${normalized}" is invalid or expired`);
    }
  }

  const quantityByFoodId = new Map();
  for (const item of items) {
    quantityByFoodId.set(item.foodId, (quantityByFoodId.get(item.foodId) || 0) + item.quantity);
  }

  const order = await prisma.$transaction(async (tx) => {
    const orderItemsData = [];
    let subtotal = 0;

    for (const [foodId, quantity] of quantityByFoodId) {
      const food = await tx.food.findUnique({ where: { id: foodId } });

      if (!food || food.cafeId !== cafeId || !food.isEnabled) {
        throw ApiError.badRequest(`"${food?.name || 'One of the items'}" is no longer available`);
      }

      const unitPrice = Number(food.price);
      const lineTotal = round2(unitPrice * quantity);
      subtotal += lineTotal;

      const decremented = await tx.food.updateMany({
        where: { id: foodId, availableQuantity: { gte: quantity } },
        data: { availableQuantity: { decrement: quantity } },
      });

      if (decremented.count === 0) {
        throw ApiError.conflict(
          `Only ${food.availableQuantity} of "${food.name}" left — please update your cart`
        );
      }

      orderItemsData.push({ foodId, quantity, unitPrice, lineTotal });
    }

    subtotal = round2(subtotal);
    const discountAmount = activePromo
      ? round2((subtotal * activePromo.discountPercent) / 100)
      : 0;
    const total = round2(Math.max(0, subtotal - discountAmount));

    const existingCount = await tx.order.count({ where: { cafeId } });

    return tx.order.create({
      data: {
        orderNumber: 101 + existingCount,
        customerId,
        cafeId,
        status: ORDER_STATUS.PLACED,
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : null,
        subtotal,
        discountAmount,
        total,
        promoCode: activePromo ? activePromo.code : null,
        notes,
        items: { create: orderItemsData },
      },
      include: ORDER_INCLUDE,
    });
  });

  return toPublicOrder(order);
}

async function getMyOrders(customerId) {
  const orders = await prisma.order.findMany({
    where: { customerId },
    orderBy: [{ createdAt: 'desc' }],
    include: ORDER_INCLUDE,
  });
  return orders.map(toPublicOrder);
}

async function getOrderById(orderId, requestingUser) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  const isCustomer = order.customerId === requestingUser.id;
  const isCafeOwner = order.cafe.ownerId === requestingUser.id;
  const isAdmin = requestingUser.role === ROLES.SUPER_ADMIN;

  if (!isCustomer && !isCafeOwner && !isAdmin) {
    throw ApiError.forbidden('You do not have permission to view this order');
  }

  return toPublicOrder(order);
}

async function cancelOrder(orderId, customerId) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }
  if (order.customerId !== customerId) {
    throw ApiError.forbidden('You do not have permission to cancel this order');
  }
  if (!isCustomerTransitionAllowed(order.status, ORDER_STATUS.CANCELLED)) {
    throw ApiError.badRequest(`An order that is ${order.status} can no longer be cancelled`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      await tx.food.update({
        where: { id: item.foodId },
        data: { availableQuantity: { increment: item.quantity } },
      });
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status: ORDER_STATUS.CANCELLED },
      include: ORDER_INCLUDE,
    });
  });

  return toPublicOrder(updated);
}

// --- Owner Order Rail & Analytics (tenant-isolated to cafeId) ---

async function listCafeOrders(cafeId, { status } = {}) {
  const orders = await prisma.order.findMany({
    where: {
      cafeId,
      ...(status ? { status } : {}),
    },
    orderBy: [{ createdAt: 'desc' }],
    include: ORDER_INCLUDE,
  });
  return orders.map(toPublicOrder);
}

async function updateCafeOrderStatus(cafeId, orderId, nextStatus) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  if (!order || order.cafeId !== cafeId) {
    throw ApiError.notFound('Order not found');
  }

  if (!isTransitionAllowed(order.status, nextStatus)) {
    throw ApiError.badRequest(`Cannot move an order from ${order.status} to ${nextStatus}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (nextStatus === ORDER_STATUS.REJECTED || nextStatus === ORDER_STATUS.CANCELLED) {
      for (const item of order.items) {
        await tx.food.update({
          where: { id: item.foodId },
          data: { availableQuantity: { increment: item.quantity } },
        });
      }
    }

    return tx.order.update({
      where: { id: orderId },
      data: { status: nextStatus },
      include: ORDER_INCLUDE,
    });
  });

  return toPublicOrder(updated);
}

async function getCafeAnalytics(cafeId) {
  const [orders, subDetails] = await Promise.all([
    prisma.order.findMany({
      where: { cafeId },
      orderBy: [{ createdAt: 'desc' }],
      include: ORDER_INCLUDE,
    }),
    subscriptionService.getSubscriptionDetails(cafeId),
  ]);

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const validOrders = orders.filter(
    (o) => o.status !== ORDER_STATUS.CANCELLED && o.status !== ORDER_STATUS.REJECTED
  );
  const todayOrders = validOrders.filter((o) => new Date(o.createdAt) >= todayStart);

  const todaySales = round2(todayOrders.reduce((sum, o) => sum + Number(o.total), 0));
  const totalSales = round2(validOrders.reduce((sum, o) => sum + Number(o.total), 0));

  const statusCounts = {};
  for (const st of Object.values(ORDER_STATUS)) {
    statusCounts[st] = orders.filter((o) => o.status === st).length;
  }

  const planTier = subDetails.subscription.plan;
  const analyticsEnabled = PLAN_CATALOG[planTier]?.analyticsEnabled ?? false;

  if (!analyticsEnabled) {
    return {
      analyticsEnabled: false,
      plan: planTier,
      today: {
        orderCount: todayOrders.length,
        sales: todaySales,
      },
      summary: {
        totalOrders: validOrders.length,
        totalSales,
        statusCounts,
      },
      usage: subDetails.usage,
      topDishes: [],
      dailyRevenue: [],
    };
  }

  // Pro analytics: top-selling dishes + 7-day sales chart
  const dishMap = new Map();
  for (const order of validOrders) {
    for (const item of order.items || []) {
      const name = item.food?.name || 'Dish';
      const entry = dishMap.get(item.foodId) || {
        foodId: item.foodId,
        name,
        quantitySold: 0,
        revenue: 0,
      };
      entry.quantitySold += item.quantity;
      entry.revenue = round2(entry.revenue + Number(item.lineTotal));
      dishMap.set(item.foodId, entry);
    }
  }
  const topDishes = [...dishMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const dailyRevenue = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    const dayOrders = validOrders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= dayStart && d < dayEnd;
    });
    dailyRevenue.push({
      date: dayStart.toISOString().slice(0, 10),
      label: dayStart.toLocaleDateString('en-US', { weekday: 'short' }),
      orders: dayOrders.length,
      sales: round2(dayOrders.reduce((s, o) => s + Number(o.total), 0)),
    });
  }

  return {
    analyticsEnabled: true,
    plan: planTier,
    today: {
      orderCount: todayOrders.length,
      sales: todaySales,
    },
    summary: {
      totalOrders: validOrders.length,
      totalSales,
      averageOrderValue: validOrders.length ? round2(totalSales / validOrders.length) : 0,
      statusCounts,
    },
    usage: subDetails.usage,
    topDishes,
    dailyRevenue,
  };
}

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  listCafeOrders,
  updateCafeOrderStatus,
  getCafeAnalytics,
  toPublicOrder,
};
