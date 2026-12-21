// Shared serialization, Prisma include graph, and customization helpers for orders.

const { PAYMENT_STATUS } = require('../../constants/payment');
const { parseCustomizationConfig } = require('../food.service');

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

module.exports = {
  round2,
  getLocalDateKey,
  parseItemCustomizations,
  toPublicOrder,
  ORDER_INCLUDE,
  resolveItemCustomizations,
};
