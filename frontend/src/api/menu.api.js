import client from './client';

// Food create/update send multipart because they may carry an image file.
function toFormData(fields) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    // Empty string is meaningful for categoryId ("no category"), so it is
    // sent rather than skipped.
    formData.append(key, value);
  });
  return formData;
}

// --- Categories ---
async function listCategories(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/categories`);
  return data.data.categories;
}

async function createCategory(cafeId, fields) {
  const { data } = await client.post(`/cafes/${cafeId}/categories`, fields);
  return data.data.category;
}

async function updateCategory(cafeId, categoryId, fields) {
  const { data } = await client.patch(`/cafes/${cafeId}/categories/${categoryId}`, fields);
  return data.data.category;
}

async function deleteCategory(cafeId, categoryId) {
  await client.delete(`/cafes/${cafeId}/categories/${categoryId}`);
}

// --- Foods (owner) ---
async function listOwnerFoods(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/foods/manage`);
  return data.data.foods;
}

async function createFood(cafeId, fields) {
  const { data } = await client.post(`/cafes/${cafeId}/foods`, toFormData(fields));
  return data.data.food;
}

async function updateFood(cafeId, foodId, fields) {
  const { data } = await client.patch(`/cafes/${cafeId}/foods/${foodId}`, toFormData(fields));
  return data.data.food;
}

async function setFoodEnabled(cafeId, foodId, isEnabled) {
  const { data } = await client.patch(`/cafes/${cafeId}/foods/${foodId}/enabled`, { isEnabled });
  return data.data.food;
}

async function setFoodQuantity(cafeId, foodId, availableQuantity) {
  const { data } = await client.patch(`/cafes/${cafeId}/foods/${foodId}/quantity`, {
    availableQuantity,
  });
  return data.data.food;
}

async function setFoodAvailableToday(cafeId, foodId, available) {
  const { data } = await client.patch(`/cafes/${cafeId}/foods/${foodId}/available-today`, {
    available,
  });
  return data.data.food;
}

async function setFoodSurplusDeal(cafeId, foodId, { discountPercent, durationHours = 3 }) {
  const { data } = await client.patch(`/cafes/${cafeId}/foods/${foodId}/surplus`, {
    discountPercent,
    durationHours,
  });
  return data.data.food;
}

async function duplicateFood(cafeId, foodId) {
  const { data } = await client.post(`/cafes/${cafeId}/foods/${foodId}/duplicate`);
  return data.data.food;
}

async function repeatYesterdaysMenu(cafeId) {
  const { data } = await client.post(`/cafes/${cafeId}/foods/repeat-yesterday`);
  return data.data; // { restoredCount, source, foods }
}

async function resetDailyStock(cafeId) {
  const { data } = await client.post(`/cafes/${cafeId}/foods/reset-stock`);
  return data.data.foods;
}

async function deleteFood(cafeId, foodId) {
  const { data } = await client.delete(`/cafes/${cafeId}/foods/${foodId}`);
  return data.data; // { deleted, food }
}

// --- Foods (public) ---
async function listPublicFoods(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/foods`);
  return data.data.foods;
}

async function getFoodById(foodId) {
  const { data } = await client.get(`/foods/${foodId}`);
  return data.data.food;
}

export default {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listOwnerFoods,
  createFood,
  updateFood,
  setFoodEnabled,
  setFoodQuantity,
  setFoodAvailableToday,
  setFoodSurplusDeal,
  duplicateFood,
  repeatYesterdaysMenu,
  resetDailyStock,
  deleteFood,
  listPublicFoods,
  getFoodById,
};
