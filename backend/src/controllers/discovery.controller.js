const asyncHandler = require('express-async-handler');
const discoveryService = require('../services/discovery.service');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/ApiResponse');

const listCafes = asyncHandler(async (req, res) => {
  const { cafes, pagination } = await discoveryService.listCafes(req.query);
  sendSuccess(res, 200, 'Cafés', { cafes, pagination });
});

const searchFoods = asyncHandler(async (req, res) => {
  const { foods, pagination } = await discoveryService.searchFoods(req.query);
  sendSuccess(res, 200, 'Dishes', { foods, pagination });
});

const getCafeProfile = asyncHandler(async (req, res) => {
  const profile = await discoveryService.getCafeProfile(req.params.cafeId);
  if (!profile) {
    throw ApiError.notFound('Café not found');
  }
  sendSuccess(res, 200, 'Café profile', profile);
});

const getCafeProfileBySlug = asyncHandler(async (req, res) => {
  const profile = await discoveryService.getCafeProfileBySlug(req.params.slug);
  if (!profile) {
    throw ApiError.notFound('Café not found');
  }
  sendSuccess(res, 200, 'Café profile', profile);
});

module.exports = { listCafes, searchFoods, getCafeProfile, getCafeProfileBySlug };
