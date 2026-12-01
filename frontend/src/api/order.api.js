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

export default { createOrder, listMyOrders, getOrder, cancelOrder };
