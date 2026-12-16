const asyncHandler = require('express-async-handler');
const communityService = require('../services/community.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listMyTiffinPasses = asyncHandler(async (req, res) => {
  const passes = await communityService.listMyTiffinPasses(req.user.id);
  sendSuccess(res, 200, 'Tiffin passes', { passes });
});

const createTiffinPass = asyncHandler(async (req, res) => {
  const pass = await communityService.createTiffinPass(req.user.id, req.body);
  sendSuccess(res, 201, 'Student Tiffin Pass activated', { pass });
});

const skipTomorrow = asyncHandler(async (req, res) => {
  const pass = await communityService.skipTomorrow(req.user.id, req.params.passId);
  sendSuccess(res, 200, 'Tomorrow skipped — your meal credit has been rolled forward', { pass });
});

const redeemMealCredit = asyncHandler(async (req, res) => {
  const pass = await communityService.redeemMealCredit(req.user.id, req.params.passId);
  sendSuccess(res, 200, '1 meal credit redeemed', { pass });
});

const updateTiffinPassStatus = asyncHandler(async (req, res) => {
  const pass = await communityService.updateTiffinPassStatus(
    req.user.id,
    req.params.passId,
    req.body.status
  );
  sendSuccess(res, 200, `Tiffin pass ${req.body.status.toLowerCase()}`, { pass });
});

const toggleFollow = asyncHandler(async (req, res) => {
  const result = await communityService.toggleFollow(req.user.id, req.params.cafeId);
  sendSuccess(res, 200, result.following ? 'Following kitchen' : 'Unfollowed kitchen', result);
});

const toggleFavorite = asyncHandler(async (req, res) => {
  const result = await communityService.toggleFavorite(req.user.id, req.params.cafeId);
  sendSuccess(
    res,
    200,
    result.favorited ? 'Added to favorite kitchens' : 'Removed from favorites',
    result
  );
});

const getCafeCommunityState = asyncHandler(async (req, res) => {
  const state = await communityService.getCafeCommunityState(
    req.params.cafeId,
    req.user?.id || null
  );
  sendSuccess(res, 200, 'Kitchen community state', state);
});

const getLeaderboard = asyncHandler(async (req, res) => {
  const data = await communityService.getLeaderboard(req.user?.id || null);
  sendSuccess(res, 200, 'Hall of Taste leaderboard', data);
});

module.exports = {
  listMyTiffinPasses,
  createTiffinPass,
  skipTomorrow,
  redeemMealCredit,
  updateTiffinPassStatus,
  toggleFollow,
  toggleFavorite,
  getCafeCommunityState,
  getLeaderboard,
};
