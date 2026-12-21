// Driver profile, online status, live GPS updates, pool browsing, and active deliveries list.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { ORDER_STATUS } = require('../../constants/orderStatus');
const { DELIVERY_STATUS } = require('../../constants/driver');
const { emitDriverLocation } = require('../../config/socket');
const {
  getApprovedCafeIds,
  isGloballyApproved,
  hasAnyApproval,
  toPublicDriverProfile,
  toPoolOrderSummary,
  toAssignedDelivery,
  getDriverProfileRecord,
} = require('./driverSerializer');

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

module.exports = {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listAvailablePool,
  listMyDeliveries,
};
