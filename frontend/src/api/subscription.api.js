import client from './client';

async function getSubscription(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/subscription`);
  return data.data;
}

async function upgradeSubscription(cafeId, payload) {
  const { data } = await client.post(`/cafes/${cafeId}/subscription/upgrade`, payload);
  return data.data;
}

async function listPromotions(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/promotions`);
  return data.data.promotions;
}

async function createPromotion(cafeId, payload) {
  const { data } = await client.post(`/cafes/${cafeId}/promotions`, payload);
  return data.data.promotion;
}

async function togglePromotion(cafeId, promotionId, isActive) {
  const { data } = await client.patch(`/cafes/${cafeId}/promotions/${promotionId}`, { isActive });
  return data.data.promotion;
}

async function deletePromotion(cafeId, promotionId) {
  await client.delete(`/cafes/${cafeId}/promotions/${promotionId}`);
}

export default {
  getSubscription,
  upgradeSubscription,
  listPromotions,
  createPromotion,
  togglePromotion,
  deletePromotion,
};
