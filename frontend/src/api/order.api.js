import client from './client';

async function createOrder(payload) {
  const { data } = await client.post('/orders', payload);
  return data.data.order;
}

async function listMyOrders() {
  const { data } = await client.get('/orders/mine');
  return data.data.orders;
}

async function getOrder(orderId) {
  const { data } = await client.get(`/orders/${orderId}`);
  return data.data.order;
}

async function cancelOrder(orderId) {
  const { data } = await client.patch(`/orders/${orderId}/cancel`);
  return data.data.order;
}

async function listCafeOrders(cafeId, status) {
  const { data } = await client.get(`/cafes/${cafeId}/orders`, {
    params: status ? { status } : undefined,
  });
  return data.data.orders;
}

async function updateCafeOrderStatus(cafeId, orderId, status) {
  const { data } = await client.patch(`/cafes/${cafeId}/orders/${orderId}/status`, { status });
  return data.data.order;
}

async function getCafeAnalytics(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/analytics`);
  return data.data;
}

async function confirmPaymentCollected(orderId) {
  const { data } = await client.patch(`/orders/${orderId}/payment/collect`);
  return data.data.order;
}

export default {
  createOrder,
  listMyOrders,
  getOrder,
  cancelOrder,
  listCafeOrders,
  updateCafeOrderStatus,
  confirmPaymentCollected,
  getCafeAnalytics,
};
