const asyncHandler = require('express-async-handler');
const subscriptionService = require('../services/subscription.service');
const { sendSuccess } = require('../utils/ApiResponse');

const getSubscription = asyncHandler(async (req, res) => {
  const details = await subscriptionService.getSubscriptionDetails(req.params.cafeId);
  sendSuccess(res, 200, 'Subscription details', details);
});

const upgradeSubscription = asyncHandler(async (req, res) => {
  const details = await subscriptionService.upgradePlan(req.params.cafeId, req.body);
  sendSuccess(res, 200, `Subscription updated to ${details.planInfo.name}`, details);
});

module.exports = { getSubscription, upgradeSubscription };
