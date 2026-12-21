// Core order lifecycle: creation (atomic stock + orderNumberSeq), tracking, cancel, and owner transitions.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { CAFE_STATUS, PLAN_TIERS } = require('../../constants/plans');
const {
  ORDER_STATUS,
  isTransitionAllowed,
  isCustomerTransitionAllowed,
} = require('../../constants/orderStatus');
const subscriptionService = require('../subscription.service');
const notificationService = require('../notification.service');
const { emitOrderStatus } = require('../../config/socket');
const { PAYMENT_STATUS } = require('../../constants/payment');
const { getPaymentProviderForMethod, getPaymentProviderByName } = require('../../payments');
const { computeFoodPricing } = require('../food.service');
const {
  round2,
  getLocalDateKey,
  toPublicOrder,
  ORDER_INCLUDE,
  resolveItemCustomizations,
} = require('./orderSerializer');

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

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  listCafeOrders,
  updateCafeOrderStatus,
};
