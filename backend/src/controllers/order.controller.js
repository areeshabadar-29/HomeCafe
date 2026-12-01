const asyncHandler = require('express-async-handler');
const orderService = require('../services/order.service');
const { sendSuccess } = require('../utils/ApiResponse');

const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrder(req.user.id, req.body);
  sendSuccess(res, 201, 'Order placed', { order });
});

const listMyOrders = asyncHandler(async (req, res) => {
  const orders = await orderService.getMyOrders(req.user.id);
  sendSuccess(res, 200, 'Your orders', { orders });
});

const getOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderById(req.params.orderId, req.user);
  sendSuccess(res, 200, 'Order details', { order });
});

const cancelOrder = asyncHandler(async (req, res) => {
  const order = await orderService.cancelOrder(req.params.orderId, req.user.id);
  sendSuccess(res, 200, 'Order cancelled', { order });
});

module.exports = { createOrder, listMyOrders, getOrder, cancelOrder };
