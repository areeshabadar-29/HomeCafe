// Public facade for order operations, composed from focused domain modules.

const { toPublicOrder } = require('./orders/orderSerializer');
const {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  listCafeOrders,
  updateCafeOrderStatus,
} = require('./orders/orderLifecycle');
const { confirmPaymentCollected } = require('./orders/orderPayment');
const { getCafeAnalytics } = require('./orders/orderAnalytics');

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
