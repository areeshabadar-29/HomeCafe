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
const notificationService = require('./notification.service');
const { emitOrderStatus } = require('../config/socket');
const { PAYMENT_STATUS } = require('../constants/payment');
const { getPaymentProviderForMethod, getPaymentProviderByName } = require('../payments');

const { parseCustomizationConfig, computeFoodPricing } = require('./food.service');

function round2(n) {
  return Math.round(n * 100) / 100;
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseItemCustomizations(raw) {
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      spiceLevel: parsed.spiceLevel || null,
      extras: Array.isArray(parsed.extras) ? parsed.extras : [],
      removals: Array.isArray(parsed.removals) ? parsed.removals : [],
    };
  } catch {
    return null;
  }
}

function toPublicOrder(order) {
  return {
    id: order.id,
    orderNumber: order.orderNumber || 101,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    paymentMethod: order.paymentMethod || 'CASH_ON_DELIVERY',
    paymentStatus: order.paymentStatus || PAYMENT_STATUS.PENDING,
    paymentProvider: order.paymentProvider || 'COD',
    paymentReference: order.paymentReference || null,
    paidAt: order.paidAt || null,
    deliveryAddress: order.deliveryAddress,
    deliveryLat: order.deliveryLat ?? null,
    deliveryLng: order.deliveryLng ?? null,
    deliveryNote: order.deliveryNote || null,
    deliverySlot: order.deliverySlot || null,
    scheduledDate: order.scheduledDate || null,
    subtotal: Number(order.subtotal),
    discountAmount: Number(order.discountAmount || 0),
    deliveryFee: Number(order.deliveryFee || 0),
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
      currentPrice: item.food?.price != null ? Number(item.food.price) : Number(item.unitPrice),
      availableQuantity: item.food?.availableQuantity ?? null,
      isEnabled: item.food?.isEnabled ?? true,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      lineTotal: Number(item.lineTotal),
      customizations: parseItemCustomizations(item.customizations),
    })),
    review: order.reviews?.[0]
      ? {
          id: order.reviews[0].id,
          rating: order.reviews[0].rating,
          servingRating: order.reviews[0].servingRating ?? order.reviews[0].rating,
          tags: (() => {
            if (!order.reviews[0].tags) return [];
            try {
              const parsed = JSON.parse(order.reviews[0].tags);
              return Array.isArray(parsed) ? parsed : [];
            } catch {
              return [];
            }
          })(),
          comment: order.reviews[0].comment || '',
          createdAt: order.reviews[0].createdAt,
        }
      : null,
    delivery: order.deliveryAssignment
      ? {
          id: order.deliveryAssignment.id,
          status: order.deliveryAssignment.status,
          deliveryFee: Number(order.deliveryAssignment.deliveryFee || 0),
          proposedFee:
            order.deliveryAssignment.proposedFee != null
              ? Number(order.deliveryAssignment.proposedFee)
              : null,
          feeStatus: order.deliveryAssignment.feeStatus || 'AGREED',
          assignedAt: order.deliveryAssignment.assignedAt,
          pickedUpAt: order.deliveryAssignment.pickedUpAt || null,
          deliveredAt: order.deliveryAssignment.deliveredAt || null,
          driver: order.deliveryAssignment.driver
            ? {
                id: order.deliveryAssignment.driver.id,
                name: order.deliveryAssignment.driver.name,
                phone: order.deliveryAssignment.driver.phone || null,
                vehicleType: order.deliveryAssignment.driver.driverProfile?.vehicleType || null,
                plateNumber: order.deliveryAssignment.driver.driverProfile?.plateNumber || null,
                lastLat: order.deliveryAssignment.driver.driverProfile?.lastLat ?? null,
                lastLng: order.deliveryAssignment.driver.driverProfile?.lastLng ?? null,
              }
            : null,
        }
      : null,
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
  items: {
    include: {
      food: {
        select: {
          name: true,
          imageUrl: true,
          price: true,
          availableQuantity: true,
          isEnabled: true,
        },
      },
    },
  },
  reviews: { orderBy: [{ createdAt: 'desc' }] },
  deliveryAssignment: {
    include: {
      driver: {
        select: {
          id: true,
          name: true,
          phone: true,
          driverProfile: {
            select: { vehicleType: true, plateNumber: true, lastLat: true, lastLng: true },
          },
        },
      },
    },
  },
};

function resolveItemCustomizations(food, requested = {}) {
  const options = parseCustomizationConfig(food.customizationConfig);
  const spiceLevel =
    requested.spiceLevel && options.spiceLevels.includes(requested.spiceLevel)
      ? requested.spiceLevel
      : null;

  const selectedExtraKeys = new Set(
    Array.isArray(requested.extras) ? requested.extras.map((x) => String(x)) : []
  );
  const selectedExtras = options.extras.filter(
    (ex) => selectedExtraKeys.has(ex.id) || selectedExtraKeys.has(ex.label)
  );
  const extrasTotal = round2(selectedExtras.reduce((s, ex) => s + Number(ex.priceDelta || 0), 0));

  const selectedRemovalsSet = new Set(
    Array.isArray(requested.removals) ? requested.removals.map((r) => String(r)) : []
  );
  const ingredientDefaults = (food.ingredients || '')
    .split(',')
    .map((i) => i.trim())
    .filter(Boolean)
    .map((i) => `No ${i}`);
  const allowedRemovals = new Set([...options.removals, ...ingredientDefaults]);
  const selectedRemovals = [...selectedRemovalsSet].filter((r) => allowedRemovals.has(r));

  const hasAny = spiceLevel || selectedExtras.length > 0 || selectedRemovals.length > 0;
  return {
    extrasTotal,
    serialized: hasAny
      ? JSON.stringify({
          spiceLevel,
          extras: selectedExtras.map((ex) => ({
            id: ex.id,
            label: ex.label,
            priceDelta: ex.priceDelta,
          })),
          removals: selectedRemovals,
        })
      : null,
  };
}

async function createOrder(
  customerId,
  {
    cafeId,
    items,
    fulfillmentType,
    paymentMethod,
    addressId,
    deliveryAddress,
    deliveryLat,
    deliveryLng,
    deliveryNote,
    deliverySlot,
    scheduledDate,
    notes,
    promoCode,
  }
) {
  const [cafe, customerRecord] = await Promise.all([
    prisma.cafe.findUnique({
      where: { id: cafeId },
      include: { subscription: true },
    }),
    prisma.user.findUnique({
      where: { id: customerId },
      select: { defaultPaymentMethod: true },
    }),
  ]);

  if (!cafe || !cafe.isActive || cafe.status !== CAFE_STATUS.APPROVED) {
    throw ApiError.notFound('Café not found or currently unavailable');
  }

  if (fulfillmentType === 'DELIVERY' && !cafe.supportsDelivery) {
    throw ApiError.badRequest('This café does not offer delivery');
  }
  if (fulfillmentType === 'PICKUP' && !cafe.supportsPickup) {
    throw ApiError.badRequest('This café does not offer pickup');
  }

  let resolvedDeliveryAddress = fulfillmentType === 'DELIVERY' ? deliveryAddress || null : null;
  let resolvedDeliveryLat = fulfillmentType === 'DELIVERY' ? deliveryLat ?? null : null;
  let resolvedDeliveryLng = fulfillmentType === 'DELIVERY' ? deliveryLng ?? null : null;
  let resolvedDeliveryNote = fulfillmentType === 'DELIVERY' ? deliveryNote || null : null;

  if (fulfillmentType === 'DELIVERY' && addressId) {
    const savedAddress = await prisma.address.findUnique({ where: { id: addressId } });
    if (!savedAddress || savedAddress.userId !== customerId) {
      throw ApiError.forbidden('Selected delivery address does not belong to your account');
    }
    resolvedDeliveryAddress = savedAddress.addressText;
    resolvedDeliveryLat = savedAddress.lat ?? resolvedDeliveryLat;
    resolvedDeliveryLng = savedAddress.lng ?? resolvedDeliveryLng;
    resolvedDeliveryNote = resolvedDeliveryNote || savedAddress.deliveryNote || null;
  }

  if (fulfillmentType === 'DELIVERY' && !resolvedDeliveryAddress) {
    throw ApiError.badRequest('A delivery address is required for delivery orders');
  }

  const resolvedPaymentMethod =
    paymentMethod || customerRecord?.defaultPaymentMethod || 'CASH_ON_DELIVERY';

  const todayKey = getLocalDateKey();
  const targetDate = scheduledDate || todayKey;
  if (targetDate < todayKey) {
    throw ApiError.badRequest('Scheduled date cannot be in the past');
  }
  const maxFuture = new Date();
  maxFuture.setDate(maxFuture.getDate() + 7);
  if (targetDate > getLocalDateKey(maxFuture)) {
    throw ApiError.badRequest('Pre-orders can be placed up to 7 days in advance');
  }

  if (targetDate === todayKey && cafe.cutoffTime && /^\d{2}:\d{2}$/.test(cafe.cutoffTime)) {
    const now = new Date();
    const [ch, cm] = cafe.cutoffTime.split(':').map(Number);
    const currentMin = now.getHours() * 60 + now.getMinutes();
    if (currentMin >= ch * 60 + cm) {
      throw ApiError.badRequest(
        `Today's order cutoff (${cafe.cutoffTime}) has passed. Pick tomorrow's date to pre-order.`
      );
    }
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

  // Sum total requested quantity per foodId across all customization variants
  const quantityByFoodId = new Map();
  for (const item of items) {
    quantityByFoodId.set(item.foodId, (quantityByFoodId.get(item.foodId) || 0) + item.quantity);
  }

  const order = await prisma.$transaction(async (tx) => {
    // 0. Enforce optional daily order limit per scheduled date
    if (cafe.dailyOrderLimit != null && cafe.dailyOrderLimit > 0) {
      const ordersForDate = await tx.order.count({
        where: {
          cafeId,
          scheduledDate: targetDate,
          status: { notIn: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED] },
        },
      });
      if (ordersForDate >= cafe.dailyOrderLimit) {
        const dayText = targetDate === todayKey ? 'today' : targetDate;
        throw ApiError.conflict(
          `${cafe.name} has reached its daily order limit (${cafe.dailyOrderLimit}) for ${dayText}. Pick another date or try another kitchen.`
        );
      }
    }

    const foodById = new Map();

    // 1. Validate availability and atomically decrement stock per foodId
    for (const [foodId, totalQty] of quantityByFoodId) {
      const food = await tx.food.findUnique({ where: { id: foodId } });

      if (!food || food.cafeId !== cafeId || !food.isEnabled) {
        throw ApiError.badRequest(`"${food?.name || 'One of the items'}" is no longer available`);
      }

      const decremented = await tx.food.updateMany({
        where: { id: foodId, availableQuantity: { gte: totalQty } },
        data: { availableQuantity: { decrement: totalQty } },
      });

      if (decremented.count === 0) {
        throw ApiError.conflict(
          `Only ${food.availableQuantity} of "${food.name}" left — please update your cart`
        );
      }

      foodById.set(foodId, food);
    }

    // 2. Build verified order items with server-computed customization prices
    const orderItemsData = [];
    let subtotal = 0;

    for (const item of items) {
      const food = foodById.get(item.foodId);
      const { extrasTotal, serialized } = resolveItemCustomizations(food, item.customizations);
      const { effectivePrice } = computeFoodPricing(food);
      const unitPrice = round2(Number(effectivePrice ?? food.price) + extrasTotal);
      const lineTotal = round2(unitPrice * item.quantity);
      subtotal += lineTotal;

      orderItemsData.push({
        foodId: item.foodId,
        quantity: item.quantity,
        unitPrice,
        lineTotal,
        customizations: serialized,
      });
    }

    subtotal = round2(subtotal);
    const discountAmount = activePromo
      ? round2((subtotal * activePromo.discountPercent) / 100)
      : 0;
    const deliveryFee =
      fulfillmentType === 'DELIVERY' ? round2(Number(cafe.defaultDeliveryFee || 0)) : 0;
    const total = round2(Math.max(0, subtotal - discountAmount) + deliveryFee);

    const initialStatus = cafe.autoAcceptOrders ? ORDER_STATUS.ACCEPTED : ORDER_STATUS.PLACED;
    const provider = getPaymentProviderForMethod(resolvedPaymentMethod);
    const paymentIntent = await provider.createIntent({
      amount: total,
      currency: 'PKR',
      method: resolvedPaymentMethod,
      customerId,
    });

    // Allocate order numbers atomically per kitchen via Cafe.orderNumberSeq,
    // retrying on P2002 if legacy rows sit ahead of the counter.
    let createdOrder = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const bumpedCafe = await tx.cafe.update({
        where: { id: cafeId },
        data: { orderNumberSeq: { increment: 1 } },
      });
      const candidateOrderNumber = Number(bumpedCafe.orderNumberSeq || 101);
      try {
        createdOrder = await tx.order.create({
          data: {
            orderNumber: candidateOrderNumber,
            customerId,
            cafeId,
            status: initialStatus,
            fulfillmentType,
            paymentMethod: resolvedPaymentMethod,
            paymentStatus: paymentIntent.status,
            paymentProvider: paymentIntent.provider,
            paymentReference: paymentIntent.reference,
            paidAt: paymentIntent.paidAt || null,
            deliveryAddress: resolvedDeliveryAddress,
            deliveryLat: resolvedDeliveryLat,
            deliveryLng: resolvedDeliveryLng,
            deliveryNote: resolvedDeliveryNote,
            deliverySlot: deliverySlot || null,
            scheduledDate: targetDate,
            subtotal,
            discountAmount,
            deliveryFee,
            total,
            promoCode: activePromo ? activePromo.code : null,
            notes,
            items: { create: orderItemsData },
          },
          include: ORDER_INCLUDE,
        });
        break;
      } catch (err) {
        if (err?.code === 'P2002' && attempt < 4) {
          // Advance counter past the current max orderNumber for this cafe
          const highest = await tx.order.findFirst({
            where: { cafeId },
            orderBy: [{ orderNumber: 'desc' }],
          });
          if (highest?.orderNumber) {
            await tx.cafe.update({
              where: { id: cafeId },
              data: { orderNumberSeq: Math.max(candidateOrderNumber, highest.orderNumber) },
            });
          }
          continue;
        }
        throw err;
      }
    }

    return createdOrder;
  });

  const publicOrder = toPublicOrder(order);
  const autoAccepted = publicOrder.status === ORDER_STATUS.ACCEPTED;

  await notificationService.createNotification({
    userId: cafe.ownerId,
    type: 'ORDER_PLACED',
    title: autoAccepted
      ? `Auto-Accepted Order #${publicOrder.orderNumber}`
      : `New Order #${publicOrder.orderNumber}`,
    message: autoAccepted
      ? `${publicOrder.customer?.name || 'A customer'} placed a ${publicOrder.fulfillmentType.toLowerCase()} order (PKR ${publicOrder.total}) — auto-accepted.`
      : `${publicOrder.customer?.name || 'A customer'} placed a ${publicOrder.fulfillmentType.toLowerCase()} order (PKR ${publicOrder.total}).`,
  });

  if (autoAccepted) {
    await notificationService.createNotification({
      userId: customerId,
      type: 'ORDER_STATUS',
      title: `Order #${publicOrder.orderNumber} Accepted`,
      message: `${cafe.name} automatically accepted your order.`,
    });
  }

  emitOrderStatus(publicOrder, autoAccepted ? [cafe.ownerId, customerId] : [cafe.ownerId]);

  return publicOrder;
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
  const isAssignedDriver = order.deliveryAssignment?.driverId === requestingUser.id;
  const isAdmin = requestingUser.role === ROLES.SUPER_ADMIN;

  if (!isCustomer && !isCafeOwner && !isAssignedDriver && !isAdmin) {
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

  const provider = getPaymentProviderByName(order.paymentProvider);
  const refundResult = await provider.refund({
    reference: order.paymentReference,
    amount: Number(order.total || 0),
    currentStatus: order.paymentStatus,
    reason: 'CUSTOMER_CANCELLED',
  });

  const updated = await prisma.$transaction(async (tx) => {
    for (const item of order.items) {
      await tx.food.update({
        where: { id: item.foodId },
        data: { availableQuantity: { increment: item.quantity } },
      });
    }

    return tx.order.update({
      where: { id: orderId },
      data: {
        status: ORDER_STATUS.CANCELLED,
        paymentStatus: refundResult.status,
      },
      include: ORDER_INCLUDE,
    });
  });

  const publicOrder = toPublicOrder(updated);

  await notificationService.createNotification({
    userId: order.cafe.ownerId,
    type: 'ORDER_CANCELLED',
    title: `Order #${publicOrder.orderNumber} cancelled`,
    message: `${order.customer?.name || 'Customer'} cancelled Order #${publicOrder.orderNumber}. Stock has been restored.`,
  });

  emitOrderStatus(publicOrder, [order.cafe.ownerId]);

  return publicOrder;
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

  if (order.deliveryAssignment && nextStatus === ORDER_STATUS.DELIVERED) {
    throw ApiError.badRequest(
      'This order is assigned to a driver. The assigned driver updates pickup and delivery status.'
    );
  }

  const provider = getPaymentProviderByName(order.paymentProvider);
  let paymentUpdates = {};
  if (nextStatus === ORDER_STATUS.DELIVERED && order.paymentStatus !== PAYMENT_STATUS.PAID) {
    const captured = await provider.capture({
      reference: order.paymentReference,
      amount: Number(order.total || 0),
      currentStatus: order.paymentStatus,
    });
    paymentUpdates = {
      paymentStatus: captured.status,
      paymentReference: captured.reference,
      paidAt: captured.paidAt,
    };
  } else if (nextStatus === ORDER_STATUS.REJECTED || nextStatus === ORDER_STATUS.CANCELLED) {
    const refunded = await provider.refund({
      reference: order.paymentReference,
      amount: Number(order.total || 0),
      currentStatus: order.paymentStatus,
      reason: `ORDER_${nextStatus}`,
    });
    paymentUpdates = {
      paymentStatus: refunded.status,
    };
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
      data: {
        status: nextStatus,
        ...paymentUpdates,
      },
      include: ORDER_INCLUDE,
    });
  });

  const publicOrder = toPublicOrder(updated);

  const statusMessages = {
    [ORDER_STATUS.ACCEPTED]: `Your order #${publicOrder.orderNumber} was accepted by ${order.cafe.name}.`,
    [ORDER_STATUS.COOKING]: `${order.cafe.name} started cooking your order #${publicOrder.orderNumber}.`,
    [ORDER_STATUS.READY]:
      order.fulfillmentType === 'DELIVERY'
        ? `Order #${publicOrder.orderNumber} is packed and ready for delivery!`
        : `Order #${publicOrder.orderNumber} is hot and ready for pickup!`,
    [ORDER_STATUS.DELIVERED]: `Order #${publicOrder.orderNumber} has been marked delivered.`,
    [ORDER_STATUS.REJECTED]: `Order #${publicOrder.orderNumber} was declined by ${order.cafe.name}.`,
  };

  await notificationService.createNotification({
    userId: order.customerId,
    type: `ORDER_${nextStatus}`,
    title: `Order #${publicOrder.orderNumber}: ${nextStatus}`,
    message: statusMessages[nextStatus] || `Order #${publicOrder.orderNumber} is now ${nextStatus}.`,
  });

  emitOrderStatus(publicOrder, [order.cafe.ownerId]);

  return publicOrder;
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
      bestSellingDish: null,
      topDishes: [],
      dailyRevenue: [],
      weeklyRevenue: [],
    };
  }

  // Pro analytics: top-selling dishes + 7-day daily + 6-week weekly sales charts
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
  const allDishStats = [...dishMap.values()];
  const topDishes = [...allDishStats]
    .sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold)
    .slice(0, 6);
  const bestSellingDish =
    [...allDishStats].sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue)[0] ||
    null;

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

  const weeklyRevenue = [];
  for (let w = 5; w >= 0; w--) {
    const weekEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - w * 7 + 1);
    const weekStart = new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate() - 7);
    const weekOrders = validOrders.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= weekStart && d < weekEnd;
    });
    weeklyRevenue.push({
      weekStart: weekStart.toISOString().slice(0, 10),
      label: weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      orders: weekOrders.length,
      sales: round2(weekOrders.reduce((s, o) => s + Number(o.total), 0)),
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
    bestSellingDish,
    topDishes,
    dailyRevenue,
    weeklyRevenue,
  };
}

async function confirmPaymentCollected(orderId, requestingUser) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  const isCafeOwner = order.cafe?.ownerId === requestingUser.id;
  const isAssignedDriver = order.deliveryAssignment?.driverId === requestingUser.id;
  const isAdmin = requestingUser.role === ROLES.SUPER_ADMIN;

  if (!isCafeOwner && !isAssignedDriver && !isAdmin) {
    throw ApiError.forbidden('Only the kitchen owner or assigned driver can confirm payment collection');
  }

  if (order.status === ORDER_STATUS.CANCELLED || order.status === ORDER_STATUS.REJECTED) {
    throw ApiError.badRequest(`Cannot collect payment for a ${order.status} order`);
  }

  if (order.paymentStatus === PAYMENT_STATUS.PAID) {
    return toPublicOrder(order);
  }

  const provider = getPaymentProviderByName(order.paymentProvider);
  const captured = await provider.capture({
    reference: order.paymentReference,
    amount: Number(order.total || 0),
    currentStatus: order.paymentStatus,
  });

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      paymentStatus: captured.status,
      paymentReference: captured.reference,
      paidAt: captured.paidAt,
    },
    include: ORDER_INCLUDE,
  });

  const publicOrder = toPublicOrder(updated);
  emitOrderStatus(publicOrder, [order.cafe.ownerId, order.customerId]);
  return publicOrder;
}

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  listCafeOrders,
  updateCafeOrderStatus,
  confirmPaymentCollected,
  getCafeAnalytics,
  toPublicOrder,
};
