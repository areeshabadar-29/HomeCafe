// Atomic delivery assignment, status progression (PICKED_UP -> DELIVERED), and fee negotiation.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { ORDER_STATUS, isDriverTransitionAllowed } = require('../../constants/orderStatus');
const { DELIVERY_STATUS, DELIVERY_FEE_STATUS } = require('../../constants/driver');
const notificationService = require('../notification.service');
const { emitOrderStatus } = require('../../config/socket');
const { PAYMENT_STATUS } = require('../../constants/payment');
const { getPaymentProviderByName } = require('../../payments');
const {
  round2,
  hasAnyApproval,
  isApprovedForCafe,
  toAssignedDelivery,
  getDriverProfileRecord,
} = require('./driverSerializer');
const { listMyDeliveries } = require('./driverProfile.service');

async function claimOrAssignOrder({
  orderId,
  driverUserId,
  expectedCafeId = null,
  proposedFee,
  explicitFee,
}) {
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

module.exports = {
  claimOrAssignOrder,
  acceptReadyOrder,
  assignDriverByOwner,
  updateDeliveryStatus,
  proposeDeliveryFee,
  respondToProposedFee,
};
