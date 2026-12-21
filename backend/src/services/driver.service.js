// Public facade for driver operations, composed from focused domain modules.

const {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listAvailablePool,
  listMyDeliveries,
} = require('./drivers/driverProfile.service');
const {
  acceptReadyOrder,
  assignDriverByOwner,
  updateDeliveryStatus,
  proposeDeliveryFee,
  respondToProposedFee,
} = require('./drivers/driverDelivery.service');
const {
  listAllDriversForAdmin,
  setGlobalDriverApproval,
  listDriversForOwner,
  setCafeDriverApproval,
} = require('./drivers/driverApproval.service');

module.exports = {
  getMyProfile,
  updateMyProfile,
  setOnlineStatus,
  updateLocation,
  listAvailablePool,
  listMyDeliveries,
  acceptReadyOrder,
  assignDriverByOwner,
  updateDeliveryStatus,
  proposeDeliveryFee,
  respondToProposedFee,
  listAllDriversForAdmin,
  setGlobalDriverApproval,
  listDriversForOwner,
  setCafeDriverApproval,
};
