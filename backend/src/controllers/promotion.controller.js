const asyncHandler = require('express-async-handler');
const promotionService = require('../services/promotion.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listPromotions = asyncHandler(async (req, res) => {
  const promotions = await promotionService.listPromotions(req.params.cafeId);
  sendSuccess(res, 200, 'Promotions', { promotions });
});

const createPromotion = asyncHandler(async (req, res) => {
  const promotion = await promotionService.createPromotion(req.params.cafeId, req.body);
  sendSuccess(res, 201, 'Promotion created', { promotion });
});

const togglePromotion = asyncHandler(async (req, res) => {
  const promotion = await promotionService.togglePromotion(
    req.params.cafeId,
    req.params.promotionId,
    req.body.isActive
  );
  sendSuccess(res, 200, 'Promotion updated', { promotion });
});

const deletePromotion = asyncHandler(async (req, res) => {
  await promotionService.deletePromotion(req.params.cafeId, req.params.promotionId);
  sendSuccess(res, 200, 'Promotion deleted');
});

module.exports = { listPromotions, createPromotion, togglePromotion, deletePromotion };
