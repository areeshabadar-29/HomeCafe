import client from './client';

// Café create/update send multipart because they may carry image files.
// Undefined/empty values are skipped so a PATCH doesn't blank out fields
// the user didn't touch.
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

export default { createCafe, getMyCafe, getCafeById, updateCafe, setActiveState };
