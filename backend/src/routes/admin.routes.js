const express = require('express');
const adminController = require('../controllers/admin.controller');
const feedbackController = require('../controllers/feedback.controller');
const driverController = require('../controllers/driver.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { ROLES } = require('../constants/roles');
const {
  adminListCafesSchema,
  adminUpdateCafeStatusSchema,
  adminUpdateCafePlanSchema,
} = require('../validators/admin.validator');
const { updateFeedbackStatusSchema } = require('../validators/feedback.validator');
const { adminDriverApprovalSchema } = require('../validators/driver.validator');

const router = express.Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.get('/stats', adminController.getStats);
router.get('/cafes', validate(adminListCafesSchema), adminController.listCafes);
router.patch(
  '/cafes/:cafeId/status',
  validate(adminUpdateCafeStatusSchema),
  adminController.updateCafeStatus
);
router.patch(
  '/cafes/:cafeId/plan',
  validate(adminUpdateCafePlanSchema),
  adminController.updateCafePlan
);
router.patch(
  '/feedback/:feedbackId',
  validate(updateFeedbackStatusSchema),
  feedbackController.updateFeedbackStatus
);
router.get('/drivers', driverController.listAdminDrivers);
router.patch(
  '/drivers/:driverProfileId/approval',
  validate(adminDriverApprovalSchema),
  driverController.setAdminDriverApproval
);

module.exports = router;
