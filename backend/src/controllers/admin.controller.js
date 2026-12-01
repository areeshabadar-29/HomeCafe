const asyncHandler = require('express-async-handler');
const adminService = require('../services/admin.service');
const { sendSuccess } = require('../utils/ApiResponse');

const getStats = asyncHandler(async (req, res) => {
  const stats = await adminService.getPlatformStats();
  sendSuccess(res, 200, 'Platform statistics', { stats });
});

const listCafes = asyncHandler(async (req, res) => {
  const cafes = await adminService.listAllCafes(req.query);
  sendSuccess(res, 200, 'All cafés', { cafes });
});

const updateCafeStatus = asyncHandler(async (req, res) => {
  const cafe = await adminService.updateCafeStatus(req.params.cafeId, req.body.status);
  sendSuccess(res, 200, `Café status set to ${cafe.status}`, { cafe });
});

const updateCafePlan = asyncHandler(async (req, res) => {
  const subscription = await adminService.updateCafePlan(req.params.cafeId, req.body.plan);
  sendSuccess(res, 200, `Café plan updated to ${req.body.plan}`, subscription);
});

module.exports = { getStats, listCafes, updateCafeStatus, updateCafePlan };
