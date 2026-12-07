const asyncHandler = require('express-async-handler');
const reviewService = require('../services/review.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listCafeReviews = asyncHandler(async (req, res) => {
  const data = await reviewService.listReviewsForCafe(req.params.cafeId, req.query);
  sendSuccess(res, 200, 'Kitchen reviews', data);
});

const listOwnerCafeReviews = asyncHandler(async (req, res) => {
  const data = await reviewService.listOwnerReviewsForCafe(req.params.cafeId);
  sendSuccess(res, 200, 'Owner kitchen reviews', data);
});

const createCafeReview = asyncHandler(async (req, res) => {
  const data = await reviewService.createOrUpdateCafeReview(
    req.user.id,
    req.params.cafeId,
    req.body
  );
  sendSuccess(res, 201, 'Review saved', data);
});

const listFoodReviews = asyncHandler(async (req, res) => {
  const data = await reviewService.listReviewsForFood(req.params.foodId);
  sendSuccess(res, 200, 'Dish reviews', data);
});

module.exports = {
  listCafeReviews,
  listOwnerCafeReviews,
  createCafeReview,
  listFoodReviews,
};
