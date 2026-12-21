// Shared driver profile lookup, approval predicates, and serializers.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { DRIVER_APPROVAL_STATUS, DELIVERY_FEE_STATUS } = require('../../constants/driver');
const { PAYMENT_STATUS } = require('../../constants/payment');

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

module.exports = {
  round2,
  getApprovedCafeIds,
  isGloballyApproved,
  hasAnyApproval,
  isApprovedForCafe,
  toPublicDriverProfile,
  toPoolOrderSummary,
  toAssignedDelivery,
  getDriverProfileRecord,
};
