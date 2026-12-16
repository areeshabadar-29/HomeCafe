const asyncHandler = require('express-async-handler');
const foodService = require('../services/food.service');
const { fileToPublicUrl } = require('../utils/fileUrl');
const { sendSuccess } = require('../utils/ApiResponse');

function imageFieldFrom(req) {
  return req.file ? { imageUrl: fileToPublicUrl(req.file) } : {};
}

/**
 * Owner-facing menu listing — includes disabled dishes.
 * `req.cafe` is attached by requireCafeOwnership.
 */
const listOwnerFoods = asyncHandler(async (req, res) => {
  const foods = await foodService.listFoodsForCafe(req.params.cafeId, {
    publicOnly: false,
    categoryId: req.query?.categoryId,
  });
  sendSuccess(res, 200, 'Menu', { foods });
});

/** Customer-facing menu listing — enabled dishes only. */
const listPublicFoods = asyncHandler(async (req, res) => {
  const foods = await foodService.listFoodsForCafe(req.params.cafeId, {
    publicOnly: true,
    categoryId: req.query?.categoryId,
  });
  sendSuccess(res, 200, 'Menu', { foods });
});

const getPublicFood = asyncHandler(async (req, res) => {
  const food = await foodService.getFoodById(req.params.foodId, { publicOnly: true });
  sendSuccess(res, 200, 'Food details', { food });
});

const createFood = asyncHandler(async (req, res) => {
  const food = await foodService.createFood(req.params.cafeId, {
    ...req.body,
    ...imageFieldFrom(req),
  });
  sendSuccess(res, 201, 'Food item added', { food });
});

const updateFood = asyncHandler(async (req, res) => {
  const food = await foodService.updateFood(req.params.cafeId, req.params.foodId, {
    ...req.body,
    ...imageFieldFrom(req),
  });
  sendSuccess(res, 200, 'Food item updated', { food });
});

const setEnabledState = asyncHandler(async (req, res) => {
  const food = await foodService.setEnabledState(
    req.params.cafeId,
    req.params.foodId,
    req.body.isEnabled
  );
  sendSuccess(res, 200, food.isEnabled ? 'Dish enabled' : 'Dish disabled', { food });
});

const setAvailableQuantity = asyncHandler(async (req, res) => {
  const food = await foodService.setAvailableQuantity(
    req.params.cafeId,
    req.params.foodId,
    req.body.availableQuantity
  );
  sendSuccess(res, 200, 'Availability updated', { food });
});

const setAvailableToday = asyncHandler(async (req, res) => {
  const food = await foodService.setAvailableToday(
    req.params.cafeId,
    req.params.foodId,
    req.body.available
  );
  sendSuccess(
    res,
    200,
    req.body.available ? 'Dish marked available today' : 'Dish marked sold out',
    { food }
  );
});

const setSurplusDeal = asyncHandler(async (req, res) => {
  const food = await foodService.setSurplusDeal(
    req.params.cafeId,
    req.params.foodId,
    req.body
  );
  sendSuccess(
    res,
    200,
    food.isSurplusActive
      ? `Surplus deal activated (${food.surplusDiscountPercent}% off)`
      : 'Surplus deal removed',
    { food }
  );
});

const duplicateFood = asyncHandler(async (req, res) => {
  const food = await foodService.duplicateFood(req.params.cafeId, req.params.foodId);
  sendSuccess(res, 201, 'Dish duplicated', { food });
});

const repeatYesterdaysMenu = asyncHandler(async (req, res) => {
  const result = await foodService.repeatYesterdaysMenu(req.params.cafeId);
  sendSuccess(res, 200, "Yesterday's menu restored for today", result);
});

const resetDailyStock = asyncHandler(async (req, res) => {
  const foods = await foodService.resetDailyStock(req.params.cafeId);
  sendSuccess(res, 200, 'Daily stock reset to daily capacity', { foods });
});

const deleteFood = asyncHandler(async (req, res) => {
  const { deleted, food } = await foodService.deleteFood(req.params.cafeId, req.params.foodId);
  sendSuccess(
    res,
    200,
    deleted
      ? 'Food item deleted'
      : 'This dish has order history, so it was hidden from your menu instead of deleted',
    { deleted, food }
  );
});

module.exports = {
  listOwnerFoods,
  listPublicFoods,
  getPublicFood,
  createFood,
  updateFood,
  setEnabledState,
  setAvailableQuantity,
  setAvailableToday,
  setSurplusDeal,
  duplicateFood,
  repeatYesterdaysMenu,
  resetDailyStock,
  deleteFood,
};
