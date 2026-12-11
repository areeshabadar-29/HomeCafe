const express = require('express');
const driverController = require('../controllers/driver.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { ROLES } = require('../constants/roles');
const {
  updateDriverOnlineSchema,
  updateDriverLocationSchema,
  updateDriverProfileSchema,
  acceptOrderSchema,
  proposeFeeSchema,
  updateDeliveryStatusSchema,
} = require('../validators/driver.validator');

const router = express.Router();

// Every endpoint under /api/drivers requires a verified DRIVER token.
router.use(authenticate, authorize(ROLES.DRIVER));

router.get('/me', driverController.getMyProfile);
router.patch('/me', validate(updateDriverProfileSchema), driverController.updateMyProfile);
router.patch('/me/online', validate(updateDriverOnlineSchema), driverController.setOnlineStatus);
router.patch('/me/location', validate(updateDriverLocationSchema), driverController.updateLocation);

router.get('/pool', driverController.listPool);
router.get('/deliveries', driverController.listMyDeliveries);

router.post('/orders/:orderId/accept', validate(acceptOrderSchema), driverController.acceptOrder);
router.patch(
  '/orders/:orderId/status',
  validate(updateDeliveryStatusSchema),
  driverController.updateDeliveryStatus
);
router.post(
  '/orders/:orderId/propose-fee',
  validate(proposeFeeSchema),
  driverController.proposeFee
);

module.exports = router;
