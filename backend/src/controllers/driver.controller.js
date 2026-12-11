const asyncHandler = require('express-async-handler');
const driverService = require('../services/driver.service');
const { sendSuccess } = require('../utils/ApiResponse');

const getMyProfile = asyncHandler(async (req, res) => {
  const driver = await driverService.getMyProfile(req.user.id);
  sendSuccess(res, 200, 'Driver profile', { driver });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const driver = await driverService.updateMyProfile(req.user.id, req.body);
  sendSuccess(res, 200, 'Driver profile updated', { driver });
});

const setOnlineStatus = asyncHandler(async (req, res) => {
  const driver = await driverService.setOnlineStatus(req.user.id, req.body.isOnline);
  sendSuccess(res, 200, driver.isOnline ? 'You are now online' : 'You are now offline', {
    driver,
  });
});

const updateLocation = asyncHandler(async (req, res) => {
  const location = await driverService.updateLocation(req.user.id, req.body);
  sendSuccess(res, 200, 'Location updated', { location });
});

const listPool = asyncHandler(async (req, res) => {
  const orders = await driverService.listAvailablePool(req.user.id);
  sendSuccess(res, 200, 'Available delivery pool', { orders });
});

const listMyDeliveries = asyncHandler(async (req, res) => {
  const deliveries = await driverService.listMyDeliveries(req.user.id);
  sendSuccess(res, 200, 'My deliveries', { deliveries });
});

const acceptOrder = asyncHandler(async (req, res) => {
  const delivery = await driverService.acceptReadyOrder(
    req.user.id,
    req.params.orderId,
    req.body
  );
  sendSuccess(res, 201, 'Delivery accepted', { delivery });
});

const updateDeliveryStatus = asyncHandler(async (req, res) => {
  const delivery = await driverService.updateDeliveryStatus(
    req.user.id,
    req.params.orderId,
    req.body.status
  );
  sendSuccess(res, 200, `Delivery marked ${req.body.status}`, { delivery });
});

const proposeFee = asyncHandler(async (req, res) => {
  const delivery = await driverService.proposeDeliveryFee(
    req.user.id,
    req.params.orderId,
    req.body.proposedFee
  );
  sendSuccess(res, 200, 'Delivery fee proposed', { delivery });
});

const respondToProposedFee = asyncHandler(async (req, res) => {
  const result = await driverService.respondToProposedFee(
    req.params.orderId,
    req.user,
    req.body.decision
  );
  sendSuccess(
    res,
    200,
    req.body.decision === 'ACCEPT' ? 'Proposed delivery fee accepted' : 'Proposed delivery fee declined',
    result
  );
});

// --- Owner & Admin driver management ---

const listOwnerDrivers = asyncHandler(async (req, res) => {
  const drivers = await driverService.listDriversForOwner(req.params.cafeId);
  sendSuccess(res, 200, 'Drivers', { drivers });
});

const setCafeDriverApproval = asyncHandler(async (req, res) => {
  const driver = await driverService.setCafeDriverApproval(
    req.params.cafeId,
    req.params.driverProfileId,
    req.body.status
  );
  sendSuccess(res, 200, `Driver ${req.body.status.toLowerCase()} for this café`, { driver });
});

const assignDriverByOwner = asyncHandler(async (req, res) => {
  const delivery = await driverService.assignDriverByOwner(
    req.params.cafeId,
    req.params.orderId,
    req.body
  );
  sendSuccess(res, 201, 'Driver assigned to order', { delivery });
});

const listAdminDrivers = asyncHandler(async (req, res) => {
  const drivers = await driverService.listAllDriversForAdmin();
  sendSuccess(res, 200, 'All drivers', { drivers });
});

const setAdminDriverApproval = asyncHandler(async (req, res) => {
  const driver = await driverService.setGlobalDriverApproval(
    req.params.driverProfileId,
    req.body.approvalStatus
  );
  sendSuccess(res, 200, `Driver global status updated to ${req.body.approvalStatus}`, { driver });
});

module.exports = {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listPool,
  listMyDeliveries,
  acceptOrder,
  updateDeliveryStatus,
  proposeFee,
  respondToProposedFee,
  listOwnerDrivers,
  setCafeDriverApproval,
  assignDriverByOwner,
  listAdminDrivers,
  setAdminDriverApproval,
};
