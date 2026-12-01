import client from './client';

async function getStats() {
  const { data } = await client.get('/admin/stats');
  return data.data.stats;
}

async function listCafes(params) {
  const { data } = await client.get('/admin/cafes', { params });
  return data.data.cafes;
}

async function updateCafeStatus(cafeId, status) {
  const { data } = await client.patch(`/admin/cafes/${cafeId}/status`, { status });
  return data.data.cafe;
}

async function updateCafePlan(cafeId, plan) {
  const { data } = await client.patch(`/admin/cafes/${cafeId}/plan`, { plan });
  return data.data;
}

export default { getStats, listCafes, updateCafeStatus, updateCafePlan };
