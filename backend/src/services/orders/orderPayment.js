// Owner / driver / admin payment collection confirmation for orders.

const prisma = require('../../config/db');
const ApiError = require('../../utils/ApiError');
const { ROLES } = require('../../constants/roles');
const { ORDER_STATUS } = require('../../constants/orderStatus');
const { PAYMENT_STATUS } = require('../../constants/payment');
const { emitOrderStatus } = require('../../config/socket');
const { getPaymentProviderByName } = require('../../payments');
const { ORDER_INCLUDE, toPublicOrder } = require('./orderSerializer');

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
  confirmPaymentCollected,
};
