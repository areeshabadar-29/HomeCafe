// Business logic for placing and reading orders. Café-owner-side status
// transitions (accept/reject/prepare/etc.) live in a separate
// order-management service in Phase 7 — this file only covers what the
// customer does: place, view, cancel.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const {
  ORDER_STATUS,
  isCustomerTransitionAllowed,
} = require('../constants/orderStatus');

function round2(n) {
  return Math.round(n * 100) / 100;
}

function toPublicOrder(order) {
  return {
    id: order.id,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    deliveryAddress: order.deliveryAddress,
    subtotal: Number(order.subtotal),
    total: Number(order.total),
    notes: order.notes,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    cafe: order.cafe ? { id: order.cafe.id, name: order.cafe.name } : undefined,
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
  cafe: { select: { id: true, name: true, ownerId: true } },
  items: { include: { food: { select: { name: true, imageUrl: true } } } },
};

/**
 * Places an order for one café's worth of items. Every price is re-read
 * from the database here — the client's cart only ever supplies foodId and
 * quantity, never a price, so a stale or tampered cart can't under-charge.
 *
 * Stock is decremented inside the same transaction using a conditional
 * `updateMany` (WHERE availableQuantity >= quantity) rather than a
 * read-then-write, so two customers racing for the last portion can't both
 * succeed.
 */
async function createOrder(customerId, { cafeId, items, fulfillmentType, deliveryAddress, notes }) {
  const cafe = await prisma.cafe.findUnique({ where: { id: cafeId } });
  if (!cafe || !cafe.isActive) {
    throw ApiError.notFound('Café not found');
  }

  if (fulfillmentType === 'DELIVERY' && !cafe.supportsDelivery) {
    throw ApiError.badRequest('This café does not offer delivery');
  }
  if (fulfillmentType === 'PICKUP' && !cafe.supportsPickup) {
    throw ApiError.badRequest('This café does not offer pickup');
  }

  // Merge duplicate lines (same dish added twice) into one quantity before
  // touching stock, so a client bug can't double-decrement.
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

      // Conditional decrement: only succeeds if enough stock remains at
      // the moment this line actually runs, not when the cart was built.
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
    // No delivery fee or tax yet — total mirrors subtotal until Phase 11
    // introduces payment/fee handling.
    const total = subtotal;

    return tx.order.create({
      data: {
        customerId,
        cafeId,
        status: ORDER_STATUS.PENDING,
        fulfillmentType,
        deliveryAddress: fulfillmentType === 'DELIVERY' ? deliveryAddress : null,
        subtotal,
        total,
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

/**
 * A single order is visible to the customer who placed it, the café that
 * received it, or an admin — nobody else. Same lookup will be reused by
 * Phase 7's "incoming orders" screen for the café-owner side.
 */
async function getOrderById(orderId, requestingUser) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }

  const isCustomer = order.customerId === requestingUser.id;
  const isCafeOwner = order.cafe.ownerId === requestingUser.id;
  const isAdmin = requestingUser.role === ROLES.ADMIN;

  if (!isCustomer && !isCafeOwner && !isAdmin) {
    throw ApiError.forbidden('You do not have permission to view this order');
  }

  return toPublicOrder(order);
}

/**
 * Customer-initiated cancellation. Restores the stock this order had
 * reserved — safe to do because a food row can never be hard-deleted once
 * it has order history (enforced in food.service.js's deleteFood).
 */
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

module.exports = { createOrder, getMyOrders, getOrderById, cancelOrder, toPublicOrder };
