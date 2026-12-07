import client from './client';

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
  return data.data;
}

async function searchFoods(filters) {
  const { data } = await client.get('/foods', { params: toParams(filters) });
  return data.data;
}

async function getCafeProfile(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/profile`);
  return data.data;
}

async function getCafeProfileBySlug(slug) {
  const { data } = await client.get(`/cafes/slug/${slug}/profile`);
  return data.data;
}

async function getFoodById(foodId) {
  const { data } = await client.get(`/foods/${foodId}`);
  return data.data.food;
}

async function getFoodReviews(foodId) {
  const { data } = await client.get(`/foods/${foodId}/reviews`);
  return data.data; // { summary, reviews }
}

export default {
  listCafes,
  searchFoods,
  getCafeProfile,
  getCafeProfileBySlug,
  getFoodById,
  getFoodReviews,
};
