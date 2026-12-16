import client from './client';

async function getLeaderboard() {
  const { data } = await client.get('/community/leaderboard');
  return data.data;
}

async function getCafeCommunityState(cafeId) {
  const { data } = await client.get(`/community/cafes/${cafeId}/state`);
  return data.data;
}

async function toggleFollow(cafeId) {
  const { data } = await client.post(`/community/cafes/${cafeId}/follow`);
  return data.data;
}

async function toggleFavorite(cafeId) {
  const { data } = await client.post(`/community/cafes/${cafeId}/favorite`);
  return data.data;
}

async function listMyTiffinPasses() {
  const { data } = await client.get('/community/tiffin-passes/me');
  return data.data.passes;
}

async function createTiffinPass({ cafeId, planType, mealSlot = 'LUNCH', notes }) {
  const { data } = await client.post('/community/tiffin-passes', {
    cafeId,
    planType,
    mealSlot,
    ...(notes ? { notes } : {}),
  });
  return data.data.pass;
}

async function skipTomorrow(passId) {
  const { data } = await client.post(`/community/tiffin-passes/${passId}/skip-tomorrow`);
  return data.data.pass;
}

async function redeemMealCredit(passId) {
  const { data } = await client.post(`/community/tiffin-passes/${passId}/redeem`);
  return data.data.pass;
}

async function updateTiffinPassStatus(passId, status) {
  const { data } = await client.patch(`/community/tiffin-passes/${passId}/status`, { status });
  return data.data.pass;
}

export default {
  getLeaderboard,
  getCafeCommunityState,
  toggleFollow,
  toggleFavorite,
  listMyTiffinPasses,
  createTiffinPass,
  skipTomorrow,
  redeemMealCredit,
  updateTiffinPassStatus,
};
