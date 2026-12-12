// Driver profiles, two-tier approvals (Super Admin global / Owner per-cafe),
// atomic delivery assignment, status transitions, and fee negotiation.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../constants/roles');
const {
  ORDER_STATUS,
  isDriverTransitionAllowed,
} = require('../constants/orderStatus');
const {
  DRIVER_APPROVAL_STATUS,
  DELIVERY_STATUS,
  DELIVERY_FEE_STATUS,
} = require('../constants/driver');
const notificationService = require('./notification.service');
const { emitOrderStatus, emitDriverLocation } = require('../config/socket');
const { PAYMENT_STATUS } = require('../constants/payment');
const { getPaymentProviderByName } = require('../payments');

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100;
}

function getApprovedCafeIds(profile) {
  return (profile?.cafeApprovals || [])
    .filter((a) => a.status === DRIVER_APPROVAL_STATUS.APPROVED)
    .map((a) => a.cafeId);
}

function isGloballyApproved(profile) {
  return profile?.approvalStatus === DRIVER_APPROVAL_STATUS.APPROVED;
}

function hasAnyApproval(profile) {
  if (!profile || profile.approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED) return false;
  return isGloballyApproved(profile) || getApprovedCafeIds(profile).length > 0;
}

function isApprovedForCafe(profile, cafeId) {
  if (!profile || profile.approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED) return false;
  if (isGloballyApproved(profile)) return true;
  return getApprovedCafeIds(profile).includes(cafeId);
}

function toPublicDriverProfile(profile) {
  if (!profile) return null;
  const approvedCafes = (profile.cafeApprovals || [])
    .filter((a) => a.status === DRIVER_APPROVAL_STATUS.APPROVED)
    .map((a) => ({
      cafeId: a.cafeId,
      cafeName: a.cafe?.name || null,
      status: a.status,
    }));

  return {
    id: profile.id,
    userId: profile.userId,
    name: profile.user?.name || null,
    email: profile.user?.email || null,
    phone: profile.user?.phone || null,
    vehicleType: profile.vehicleType,
    plateNumber: profile.plateNumber,
    approvalStatus: profile.approvalStatus,
    isGloballyApproved: isGloballyApproved(profile),
    canDeliver: hasAnyApproval(profile),
    approvedCafes,
    isOnline: Boolean(profile.isOnline),
    lastLat: profile.lastLat ?? null,
    lastLng: profile.lastLng ?? null,
    createdAt: profile.createdAt,
  };
}

function toPoolOrderSummary(order) {
  // Privacy rule: unassigned pool orders NEVER include customer address, coordinates, or phone.
  return {
    id: order.id,
    orderNumber: order.orderNumber || 101,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    deliveryFee: Number(order.deliveryFee || 0),
    deliverySlot: order.deliverySlot || null,
    scheduledDate: order.scheduledDate || null,
    itemCount: (order.items || []).reduce((sum, item) => sum + item.quantity, 0),
    createdAt: order.createdAt,
    cafe: order.cafe
      ? {
          id: order.cafe.id,
          name: order.cafe.name,
          locationText: order.cafe.locationText || null,
          latitude: order.cafe.latitude ?? null,
          longitude: order.cafe.longitude ?? null,
        }
      : null,
  };
}

function toAssignedDelivery(assignment) {
  const order = assignment.order;
  // Customer address and phone are ONLY returned here for orders assigned to this driver.
  return {
    assignmentId: assignment.id,
    orderId: assignment.orderId,
    orderNumber: order?.orderNumber || 101,
    status: assignment.status,
    orderStatus: order?.status || assignment.status,
    deliveryFee: Number(assignment.deliveryFee || 0),
    proposedFee: assignment.proposedFee != null ? Number(assignment.proposedFee) : null,
    feeStatus: assignment.feeStatus || DELIVERY_FEE_STATUS.AGREED,
    assignedAt: assignment.assignedAt,
    pickedUpAt: assignment.pickedUpAt || null,
    deliveredAt: assignment.deliveredAt || null,
    paymentMethod: order?.paymentMethod || 'CASH_ON_DELIVERY',
    paymentStatus: order?.paymentStatus || PAYMENT_STATUS.PENDING,
    paymentProvider: order?.paymentProvider || 'COD',
    paymentReference: order?.paymentReference || null,
    paidAt: order?.paidAt || null,
    orderTotal: order ? Number(order.total) : 0,
    deliverySlot: order?.deliverySlot || null,
    scheduledDate: order?.scheduledDate || null,
    cafe: order?.cafe
      ? {
          id: order.cafe.id,
          name: order.cafe.name,
          address: order.cafe.locationText || '',
          lat: order.cafe.latitude ?? null,
          lng: order.cafe.longitude ?? null,
          ownerName: order.cafe.owner?.name || null,
          ownerPhone: order.cafe.owner?.phone || null,
        }
      : null,
    customer: order?.customer
      ? {
          id: order.customer.id,
          name: order.customer.name,
          phone: order.customer.phone || null,
          deliveryAddress: order.deliveryAddress || '',
          deliveryLat: order.deliveryLat ?? null,
          deliveryLng: order.deliveryLng ?? null,
          deliveryNote: order.deliveryNote || '',
        }
      : null,
    items: (order?.items || []).map((item) => ({
      id: item.id,
      name: item.food?.name || 'Dish',
      quantity: item.quantity,
    })),
  };
}

async function getDriverProfileRecord(driverUserId) {
  const profile = await prisma.driverProfile.findUnique({
    where: { userId: driverUserId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } },
      cafeApprovals: {
        include: { cafe: { select: { id: true, name: true } } },
      },
    },
  });
  if (!profile) {
    throw ApiError.notFound('Driver profile not found');
  }
  return profile;
}

async function getMyProfile(driverUserId) {
  const profile = await getDriverProfileRecord(driverUserId);
  return toPublicDriverProfile(profile);
}

async function updateMyProfile(driverUserId, data) {
  const existing = await getDriverProfileRecord(driverUserId);
  const updates = {};
  if (data.vehicleType !== undefined) updates.vehicleType = data.vehicleType;
  if (data.plateNumber !== undefined) updates.plateNumber = data.plateNumber.trim().toUpperCase();

  await prisma.driverProfile.update({
    where: { id: existing.id },
    data: updates,
  });

  return getMyProfile(driverUserId);
}

async function setOnlineStatus(driverUserId, isOnline) {
  const profile = await getDriverProfileRecord(driverUserId);

  if (isOnline && !hasAnyApproval(profile)) {
    throw ApiError.forbidden(
      'Your driver account is pending approval. Only approved drivers can go online.'
    );
  }

  await prisma.driverProfile.update({
    where: { id: profile.id },
    data: { isOnline: Boolean(isOnline) },
  });

  return getMyProfile(driverUserId);
}

async function updateLocation(driverUserId, { lat, lng }) {
  const profile = await getDriverProfileRecord(driverUserId);
  await prisma.driverProfile.update({
    where: { id: profile.id },
    data: { lastLat: lat, lastLng: lng },
  });

  // Push live driver coordinates to active orders assigned to this driver
  const activeAssignments = await prisma.deliveryAssignment.findMany({
    where: {
      driverId: driverUserId,
      status: { in: [DELIVERY_STATUS.ASSIGNED, DELIVERY_STATUS.PICKED_UP] },
    },
    select: { orderId: true },
  });
  if (activeAssignments.length > 0) {
    emitDriverLocation(
      activeAssignments.map((a) => a.orderId),
      { driverId: driverUserId, lat, lng }
    );
  }

  return { lat, lng };
}

async function listAvailablePool(driverUserId) {
  const profile = await getDriverProfileRecord(driverUserId);

  if (!hasAnyApproval(profile)) {
    return [];
  }

  const approvedCafeIds = getApprovedCafeIds(profile);
  const where = {
    status: ORDER_STATUS.READY,
    fulfillmentType: 'DELIVERY',
    deliveryAssignment: { is: null },
    ...(isGloballyApproved(profile) ? {} : { cafeId: { in: approvedCafeIds } }),
  };

  const orders = await prisma.order.findMany({
    where,
    orderBy: [{ updatedAt: 'asc' }],
    include: {
      cafe: {
        select: { id: true, name: true, locationText: true, latitude: true, longitude: true },
      },
      items: { select: { quantity: true } },
    },
  });

  return orders.map(toPoolOrderSummary);
}

async function listMyDeliveries(driverUserId) {
  const assignments = await prisma.deliveryAssignment.findMany({
    where: { driverId: driverUserId },
    orderBy: [{ assignedAt: 'desc' }],
    include: {
      order: {
        include: {
          cafe: {
            select: {
              id: true,
              name: true,
              locationText: true,
              latitude: true,
              longitude: true,
              owner: { select: { name: true, phone: true } },
            },
          },
          customer: { select: { id: true, name: true, phone: true } },
          items: { include: { food: { select: { name: true } } } },
        },
      },
    },
  });

  return assignments.map(toAssignedDelivery);
}

/**
 * Atomic driver assignment used by BOTH:
 * - Driver claiming from the READY pool
 * - Café owner assigning an eligible approved driver to a READY order
 */
async function claimOrAssignOrder({ orderId, driverUserId, expectedCafeId = null, proposedFee, explicitFee }) {
  const profile = await getDriverProfileRecord(driverUserId);
  if (!profile.user?.isActive || profile.user?.role !== ROLES.DRIVER) {
    throw ApiError.badRequest('Selected user is not an active driver');
  }

  let assignment;
  try {
    assignment = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          cafe: { select: { id: true, name: true, ownerId: true, defaultDeliveryFee: true } },
          deliveryAssignment: true,
        },
      });

      if (!order || (expectedCafeId && order.cafeId !== expectedCafeId)) {
        throw ApiError.notFound('Order not found');
      }
      if (order.fulfillmentType !== 'DELIVERY') {
        throw ApiError.badRequest('Only delivery orders can be assigned to a driver');
      }
      if (order.status !== ORDER_STATUS.READY || order.deliveryAssignment) {
        throw ApiError.conflict('This order is no longer available for driver assignment');
      }
      if (!isApprovedForCafe(profile, order.cafeId)) {
        throw ApiError.forbidden('Driver is not approved to deliver for this café');
      }

      // Conditional update ensures two concurrent transactions cannot both claim the same READY order.
      const transitioned = await tx.order.updateMany({
        where: { id: orderId, status: ORDER_STATUS.READY },
        data: { status: ORDER_STATUS.ASSIGNED },
      });
      if (transitioned.count === 0) {
        throw ApiError.conflict('Order was already assigned to another driver');
      }

      const baseFee =
        explicitFee !== undefined
          ? round2(explicitFee)
          : round2(Number(order.deliveryFee ?? order.cafe?.defaultDeliveryFee ?? 0));
      const hasProposal =
        proposedFee !== undefined && proposedFee !== null && round2(proposedFee) !== baseFee;

      if (explicitFee !== undefined && round2(explicitFee) !== round2(order.deliveryFee)) {
        const nextTotal = round2(
          Math.max(0, Number(order.subtotal) - Number(order.discountAmount || 0)) + baseFee
        );
        await tx.order.update({
          where: { id: orderId },
          data: { deliveryFee: baseFee, total: nextTotal },
        });
      }

      return tx.deliveryAssignment.create({
        data: {
          orderId,
          driverId: driverUserId,
          status: DELIVERY_STATUS.ASSIGNED,
          deliveryFee: baseFee,
          proposedFee: hasProposal ? round2(proposedFee) : null,
          feeStatus: hasProposal ? DELIVERY_FEE_STATUS.PROPOSED : DELIVERY_FEE_STATUS.AGREED,
        },
        include: {
          order: {
            include: {
              cafe: {
                select: {
                  id: true,
                  name: true,
                  ownerId: true,
                  locationText: true,
                  latitude: true,
                  longitude: true,
                  owner: { select: { name: true, phone: true } },
                },
              },
              customer: { select: { id: true, name: true, phone: true } },
              items: { include: { food: { select: { name: true } } } },
            },
          },
        },
      });
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      throw ApiError.conflict('Order was already assigned to another driver');
    }
    throw err;
  }

  const order = assignment.order;
  await notificationService.createManyNotifications([
    {
      userId: order.customerId,
      type: 'ORDER_ASSIGNED',
      title: `Driver assigned to Order #${order.orderNumber}`,
      message: `${profile.user.name} (${profile.vehicleType} · ${profile.plateNumber}) will deliver your order from ${order.cafe.name}.`,
    },
    {
      userId: order.cafe.ownerId,
      type: 'ORDER_ASSIGNED',
      title: `Driver assigned to Order #${order.orderNumber}`,
      message: `${profile.user.name} is assigned to pick up Order #${order.orderNumber}.`,
    },
    {
      userId: driverUserId,
      type: 'DELIVERY_ASSIGNED',
      title: `New delivery assigned (#${order.orderNumber})`,
      message: `Pick up Order #${order.orderNumber} from ${order.cafe.name}.`,
    },
  ]);

  emitOrderStatus(
    {
      id: order.id,
      orderNumber: order.orderNumber,
      status: ORDER_STATUS.ASSIGNED,
      customerId: order.customerId,
      cafe: { ownerId: order.cafe.ownerId },
      delivery: {
        id: assignment.id,
        status: assignment.status,
        driver: {
          id: driverUserId,
          name: profile.user.name,
          vehicleType: profile.vehicleType,
          plateNumber: profile.plateNumber,
        },
      },
    },
    [order.customerId, order.cafe.ownerId, driverUserId]
  );

  return toAssignedDelivery(assignment);
}

async function acceptReadyOrder(driverUserId, orderId, { proposedFee } = {}) {
  const profile = await getDriverProfileRecord(driverUserId);
  if (!hasAnyApproval(profile)) {
    throw ApiError.forbidden('Only approved drivers can accept deliveries');
  }
  if (!profile.isOnline) {
    throw ApiError.badRequest('Go online first before accepting a delivery');
  }

  return claimOrAssignOrder({
    orderId,
    driverUserId,
    proposedFee,
  });
}

async function assignDriverByOwner(cafeId, orderId, { driverId, deliveryFee }) {
  return claimOrAssignOrder({
    orderId,
    driverUserId: driverId,
    expectedCafeId: cafeId,
    explicitFee: deliveryFee,
  });
}

async function updateDeliveryStatus(driverUserId, orderId, nextStatus) {
  const assignment = await prisma.deliveryAssignment.findUnique({
    where: { orderId },
    include: {
      order: {
        include: {
          cafe: { select: { id: true, name: true, ownerId: true } },
        },
      },
    },
  });

  if (!assignment || !assignment.order) {
    throw ApiError.notFound('Delivery assignment not found');
  }
  if (assignment.driverId !== driverUserId) {
    throw ApiError.forbidden('You are not assigned to this delivery');
  }
  if (!isDriverTransitionAllowed(assignment.order.status, nextStatus)) {
    throw ApiError.badRequest(
      `Cannot move delivery from ${assignment.order.status} to ${nextStatus}`
    );
  }

  const now = new Date();
  let paymentUpdates = {};
  if (
    nextStatus === ORDER_STATUS.DELIVERED &&
    assignment.order.paymentStatus !== PAYMENT_STATUS.PAID
  ) {
    const provider = getPaymentProviderByName(assignment.order.paymentProvider);
    const captured = await provider.capture({
      reference: assignment.order.paymentReference,
      amount: Number(assignment.order.total || 0),
      currentStatus: assignment.order.paymentStatus,
    });
    paymentUpdates = {
      paymentStatus: captured.status,
      paymentReference: captured.reference,
      paidAt: captured.paidAt,
    };
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        status: nextStatus,
        ...paymentUpdates,
      },
    });

    return tx.deliveryAssignment.update({
      where: { id: assignment.id },
      data: {
        status: nextStatus,
        ...(nextStatus === ORDER_STATUS.PICKED_UP ? { pickedUpAt: now } : {}),
        ...(nextStatus === ORDER_STATUS.DELIVERED ? { deliveredAt: now } : {}),
      },
      include: {
        order: {
          include: {
            cafe: {
              select: {
                id: true,
                name: true,
                ownerId: true,
                locationText: true,
                latitude: true,
                longitude: true,
                owner: { select: { name: true, phone: true } },
              },
            },
            customer: { select: { id: true, name: true, phone: true } },
            items: { include: { food: { select: { name: true } } } },
          },
        },
      },
    });
  });

  const order = updated.order;
  if (nextStatus === ORDER_STATUS.PICKED_UP) {
    await notificationService.createManyNotifications([
      {
        userId: order.customerId,
        type: 'ORDER_PICKED_UP',
        title: `Order #${order.orderNumber} picked up`,
        message: `Your driver picked up your order from ${order.cafe.name} and is on the way.`,
      },
      {
        userId: order.cafe.ownerId,
        type: 'ORDER_PICKED_UP',
        title: `Order #${order.orderNumber} picked up`,
        message: `The driver has picked up Order #${order.orderNumber}.`,
      },
    ]);
  } else if (nextStatus === ORDER_STATUS.DELIVERED) {
    await notificationService.createManyNotifications([
      {
        userId: order.customerId,
        type: 'ORDER_DELIVERED',
        title: `Order #${order.orderNumber} delivered`,
        message: `Your order from ${order.cafe.name} has been delivered. Enjoy your meal!`,
      },
      {
        userId: order.cafe.ownerId,
        type: 'ORDER_DELIVERED',
        title: `Order #${order.orderNumber} delivered`,
        message: `Order #${order.orderNumber} has been delivered to the customer.`,
      },
    ]);
  }

  emitOrderStatus(
    {
      id: order.id,
      orderNumber: order.orderNumber,
      status: nextStatus,
      customerId: order.customerId,
      cafe: { ownerId: order.cafe.ownerId },
    },
    [order.customerId, order.cafe.ownerId, driverUserId]
  );

  return toAssignedDelivery(updated);
}

async function proposeDeliveryFee(driverUserId, orderId, proposedFee) {
  const assignment = await prisma.deliveryAssignment.findUnique({
    where: { orderId },
    include: {
      order: { include: { cafe: { select: { id: true, name: true, ownerId: true } } } },
    },
  });
  if (!assignment || !assignment.order) {
    throw ApiError.notFound('Delivery assignment not found');
  }
  if (assignment.driverId !== driverUserId) {
    throw ApiError.forbidden('You are not assigned to this delivery');
  }
  if (assignment.status === DELIVERY_STATUS.DELIVERED) {
    throw ApiError.badRequest('Cannot propose a delivery fee after delivery is completed');
  }

  const fee = round2(proposedFee);
  await prisma.deliveryAssignment.update({
    where: { id: assignment.id },
    data: {
      proposedFee: fee,
      feeStatus: DELIVERY_FEE_STATUS.PROPOSED,
    },
  });

  await notificationService.createManyNotifications([
    {
      userId: assignment.order.customerId,
      type: 'DELIVERY_FEE_PROPOSED',
      title: `Delivery fee proposed for Order #${assignment.order.orderNumber}`,
      message: `Driver proposed a delivery fee of PKR ${fee}. You or the kitchen can accept or decline.`,
    },
    {
      userId: assignment.order.cafe.ownerId,
      type: 'DELIVERY_FEE_PROPOSED',
      title: `Delivery fee proposed for Order #${assignment.order.orderNumber}`,
      message: `Driver proposed PKR ${fee} for Order #${assignment.order.orderNumber}.`,
    },
  ]);

  const refreshed = await listMyDeliveries(driverUserId);
  return refreshed.find((d) => d.orderId === orderId);
}

async function respondToProposedFee(orderId, requestingUser, decision) {
  const assignment = await prisma.deliveryAssignment.findUnique({
    where: { orderId },
    include: {
      order: { include: { cafe: { select: { id: true, name: true, ownerId: true } } } },
    },
  });

  if (!assignment || !assignment.order) {
    throw ApiError.notFound('Delivery assignment not found');
  }

  const isCustomer = assignment.order.customerId === requestingUser.id;
  const isOwner = assignment.order.cafe.ownerId === requestingUser.id;
  const isAdmin = requestingUser.role === ROLES.SUPER_ADMIN;
  if (!isCustomer && !isOwner && !isAdmin) {
    throw ApiError.forbidden('Only the customer or café owner can respond to a proposed delivery fee');
  }

  if (assignment.feeStatus !== DELIVERY_FEE_STATUS.PROPOSED || assignment.proposedFee == null) {
    throw ApiError.badRequest('There is no pending delivery fee proposal on this order');
  }

  const accepted = decision === 'ACCEPT';
  const nextFee = accepted ? round2(assignment.proposedFee) : round2(assignment.deliveryFee);

  await prisma.$transaction(async (tx) => {
    await tx.deliveryAssignment.update({
      where: { id: assignment.id },
      data: {
        deliveryFee: nextFee,
        feeStatus: accepted ? DELIVERY_FEE_STATUS.ACCEPTED : DELIVERY_FEE_STATUS.REJECTED,
      },
    });

    if (accepted) {
      const nextTotal = round2(
        Math.max(
          0,
          Number(assignment.order.subtotal) - Number(assignment.order.discountAmount || 0)
        ) + nextFee
      );
      await tx.order.update({
        where: { id: orderId },
        data: { deliveryFee: nextFee, total: nextTotal },
      });
    }
  });

  await notificationService.createNotification({
    userId: assignment.driverId,
    type: accepted ? 'DELIVERY_FEE_ACCEPTED' : 'DELIVERY_FEE_REJECTED',
    title: `Delivery fee ${accepted ? 'accepted' : 'declined'} (#${assignment.order.orderNumber})`,
    message: accepted
      ? `Your proposed delivery fee of PKR ${nextFee} was accepted.`
      : `Your proposed fee was declined; the agreed delivery fee remains PKR ${nextFee}.`,
  });

  return { orderId, deliveryFee: nextFee, feeStatus: accepted ? 'ACCEPTED' : 'REJECTED' };
}

// --- Admin & Owner Driver Approval / Directory ---

async function listAllDriversForAdmin() {
  const profiles = await prisma.driverProfile.findMany({
    orderBy: [{ createdAt: 'desc' }],
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, isActive: true } },
      cafeApprovals: {
        include: { cafe: { select: { id: true, name: true } } },
      },
    },
  });
  return profiles.map(toPublicDriverProfile);
}

async function setGlobalDriverApproval(driverProfileId, approvalStatus) {
  const profile = await prisma.driverProfile.findUnique({
    where: { id: driverProfileId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: { include: { cafe: { select: { id: true, name: true } } } },
    },
  });
  if (!profile) {
    throw ApiError.notFound('Driver profile not found');
  }

  const updated = await prisma.driverProfile.update({
    where: { id: driverProfileId },
    data: {
      approvalStatus,
      ...(approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED ? { isOnline: false } : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: { include: { cafe: { select: { id: true, name: true } } } },
    },
  });

  await notificationService.createNotification({
    userId: profile.userId,
    type: 'DRIVER_APPROVAL',
    title:
      approvalStatus === DRIVER_APPROVAL_STATUS.APPROVED
        ? 'You are approved for all HomeCafe kitchens!'
        : `Driver application status: ${approvalStatus}`,
    message:
      approvalStatus === DRIVER_APPROVAL_STATUS.APPROVED
        ? 'Super Admin approved your driver profile. You can now go online and accept deliveries from any café.'
        : `Your global driver approval status was updated to ${approvalStatus}.`,
  });

  return toPublicDriverProfile(updated);
}

async function listDriversForOwner(cafeId) {
  const profiles = await prisma.driverProfile.findMany({
    where: { user: { isActive: true } },
    orderBy: [{ isOnline: 'desc' }, { createdAt: 'desc' }],
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      cafeApprovals: {
        where: { cafeId },
        include: { cafe: { select: { id: true, name: true } } },
      },
    },
  });

  return profiles.map((p) => {
    const cafeApproval = p.cafeApprovals?.[0] || null;
    const approvedForThisCafe = isApprovedForCafe(p, cafeId);
    return {
      ...toPublicDriverProfile(p),
      cafeApprovalStatus: cafeApproval?.status || null,
      approvedForThisCafe,
    };
  });
}

async function setCafeDriverApproval(cafeId, driverProfileId, status) {
  const [cafe, profile] = await Promise.all([
    prisma.cafe.findUnique({ where: { id: cafeId }, select: { id: true, name: true } }),
    prisma.driverProfile.findUnique({ where: { id: driverProfileId } }),
  ]);

  if (!cafe) throw ApiError.notFound('Café not found');
  if (!profile) throw ApiError.notFound('Driver profile not found');

  if (profile.approvalStatus === DRIVER_APPROVAL_STATUS.REJECTED && status === 'APPROVED') {
    throw ApiError.forbidden('This driver was suspended/rejected by platform administration');
  }

  await prisma.driverCafeApproval.upsert({
    where: { cafeId_driverProfileId: { cafeId, driverProfileId } },
    create: { cafeId, driverProfileId, status },
    update: { status },
  });

  await notificationService.createNotification({
    userId: profile.userId,
    type: 'DRIVER_CAFE_APPROVAL',
    title:
      status === DRIVER_APPROVAL_STATUS.APPROVED
        ? `${cafe.name} approved you as a driver`
        : `${cafe.name} removed driver approval`,
    message:
      status === DRIVER_APPROVAL_STATUS.APPROVED
        ? `You can now go online and accept delivery orders from ${cafe.name}.`
        : `Your driver approval for ${cafe.name} was set to ${status}.`,
  });

  const drivers = await listDriversForOwner(cafeId);
  return drivers.find((d) => d.id === driverProfileId);
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listAvailablePool,
  listMyDeliveries,
  acceptReadyOrder,
  assignDriverByOwner,
  updateDeliveryStatus,
  proposeDeliveryFee,
  respondToProposedFee,
  listAllDriversForAdmin,
  setGlobalDriverApproval,
  listDriversForOwner,
  setCafeDriverApproval,
};
