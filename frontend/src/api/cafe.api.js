import client from './client';

function toFormData(fields) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    formData.append(key, value);
  });
  return formData;
}

async function createCafe(fields) {
  const { data } = await client.post('/cafes', toFormData(fields));
  return data.data; // { cafe, accessToken, user }
}

async function getMyCafe() {
  const { data } = await client.get('/cafes/me');
  return data.data.cafe; // null if the user has no café
}

async function getCafeById(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}`);
  return data.data.cafe;
}

async function updateCafe(cafeId, fields) {
  const { data } = await client.patch(`/cafes/${cafeId}`, toFormData(fields));
  return data.data.cafe;
}

async function setActiveState(cafeId, isActive) {
  const { data } = await client.patch(`/cafes/${cafeId}/active`, { isActive });
  return data.data.cafe;
}

async function setPopupNote(cafeId, popupNote) {
  const { data } = await client.patch(`/cafes/${cafeId}/popup-note`, {
    popupNote: popupNote && popupNote.trim() ? popupNote.trim() : null,
  });
  return data.data.cafe;
}

async function getCafeReviews(cafeId, foodId) {
  const { data } = await client.get(`/cafes/${cafeId}/reviews`, {
    params: foodId ? { foodId } : undefined,
  });
  return data.data; // { summary, reviews }
}

async function getOwnerCafeReviews(cafeId) {
  const { data } = await client.get(`/cafes/${cafeId}/reviews/manage`);
  return data.data; // { summary, ratingBreakdown, tagCounts, reviews }
}

async function submitCafeReview(cafeId, payload) {
  const { data } = await client.post(`/cafes/${cafeId}/reviews`, payload);
  return data.data; // { review, summary, reviews }
}

async function updateCafeScene(cafeId, scenePayload) {
  const { data } = await client.patch(`/cafes/${cafeId}/scene`, scenePayload);
  return data.data.cafe;
}

export default {
  createCafe,
  getMyCafe,
  getCafeById,
  updateCafe,
  setActiveState,
  setPopupNote,
  getCafeReviews,
  getOwnerCafeReviews,
  submitCafeReview,
  updateCafeScene,
};
