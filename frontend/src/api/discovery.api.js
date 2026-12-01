import client from './client';

// Strips empty/false filters so the URL only carries what's actually set —
// keeps the query string readable and shareable.
function toParams(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === false) return;
    params[key] = value;
  });
  return params;
}

async function listCafes(filters) {
  const { data } = await client.get('/cafes', { params: toParams(filters) });
  return data.data; // { cafes, pagination }
}

async function searchFoods(filters) {
  const { data } = await client.get('/foods', { params: toParams(filters) });
  return data.data; // { foods, pagination }
}

async function getCafeProfile(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/profile`);
  return data.data; // { cafe, menu, totalItems }
}

async function getFoodById(foodId) {
  const { data } = await client.get(`/foods/${foodId}`);
  return data.data.food;
}

export default { listCafes, searchFoods, getCafeProfile, getFoodById };
