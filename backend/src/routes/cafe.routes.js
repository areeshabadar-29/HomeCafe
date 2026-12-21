const express = require('express');
const cafeController = require('../controllers/cafe.controller');
const discoveryController = require('../controllers/discovery.controller');
const orderController = require('../controllers/order.controller');
const subscriptionController = require('../controllers/subscription.controller');
const promotionController = require('../controllers/promotion.controller');
const reviewController = require('../controllers/review.controller');
const driverController = require('../controllers/driver.controller');
const categoryRoutes = require('./category.routes');
const foodRoutes = require('./food.routes');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const { requireUnsuspendedCafe } = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const { upload, verifyUploadedImages } = require('../middleware/upload');
const {
  createCafeSchema,
  updateCafeSchema,
  cafeIdParamSchema,
  setActiveSchema,
  setPopupNoteSchema,
  updateCafeSceneSchema,
} = require('../validators/cafe.validator');
const {
  listCafeReviewsSchema,
  createCafeReviewSchema,
} = require('../validators/review.validator');
const {
  listCafesSchema,
  cafeProfileSchema,
  cafeSlugProfileSchema,
} = require('../validators/discovery.validator');
const {
  listCafeOrdersSchema,
  cafeOrderStatusSchema,
} = require('../validators/order.validator');
const {
  ownerAssignDriverSchema,
  ownerDriverApprovalSchema,
} = require('../validators/driver.validator');
const {
  upgradePlanSchema,
  createPromotionSchema,
  togglePromotionSchema,
  promotionParamSchema,
} = require('../validators/subscription.validator');

const router = express.Router();

const cafeImageUpload = upload.fields([
  { name: 'profileImage', maxCount: 1 },
  { name: 'bannerImage', maxCount: 1 },
]);

// --- Public discovery ---
router.get('/', validate(listCafesSchema), discoveryController.listCafes);

// Public storefront profile by unique slug: /api/cafes/slug/:slug/profile
router.get(
  '/slug/:slug/profile',
  validate(cafeSlugProfileSchema),
  discoveryController.getCafeProfileBySlug
);

// --- Owner routes ---
router.post(
  '/',
  authenticate,
  cafeImageUpload,
  verifyUploadedImages,
  validate(createCafeSchema),
  cafeController.createCafe
);
router.get('/me', authenticate, cafeController.getMyCafe);

router.patch(
  '/:cafeId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  cafeImageUpload,
  verifyUploadedImages,
  validate(updateCafeSchema),
  cafeController.updateCafe
);

router.patch(
  '/:cafeId/active',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setActiveSchema),
  cafeController.setActiveState
);

router.patch(
  '/:cafeId/popup-note',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setPopupNoteSchema),
  cafeController.setPopupNote
);

router.patch(
  '/:cafeId/scene',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(updateCafeSceneSchema),
  cafeController.updateCafeScene
);

// --- Owner Order Rail & Analytics ---
router.get(
  '/:cafeId/orders',
  authenticate,
  requireCafeOwnership,
  validate(listCafeOrdersSchema),
  orderController.listCafeOrders
);

router.patch(
  '/:cafeId/orders/:orderId/status',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(cafeOrderStatusSchema),
  orderController.updateCafeOrderStatus
);

router.post(
  '/:cafeId/orders/:orderId/assign-driver',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(ownerAssignDriverSchema),
  driverController.assignDriverByOwner
);

router.get(
  '/:cafeId/drivers',
  authenticate,
  requireCafeOwnership,
  validate(cafeIdParamSchema),
  driverController.listOwnerDrivers
);

router.patch(
  '/:cafeId/drivers/:driverProfileId/approval',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(ownerDriverApprovalSchema),
  driverController.setCafeDriverApproval
);

router.get(
  '/:cafeId/analytics',
  authenticate,
  requireCafeOwnership,
  validate(cafeIdParamSchema),
  orderController.getCafeAnalytics
);

// --- Subscription & Billing ---
router.get(
  '/:cafeId/subscription',
  authenticate,
  requireCafeOwnership,
  validate(cafeIdParamSchema),
  subscriptionController.getSubscription
);

router.post(
  '/:cafeId/subscription/upgrade',
  authenticate,
  requireCafeOwnership,
  validate(upgradePlanSchema),
  subscriptionController.upgradeSubscription
);

// --- Pro Promotions ---
router.get(
  '/:cafeId/promotions',
  authenticate,
  requireCafeOwnership,
  validate(cafeIdParamSchema),
  promotionController.listPromotions
);

router.post(
  '/:cafeId/promotions',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(createPromotionSchema),
  promotionController.createPromotion
);

router.patch(
  '/:cafeId/promotions/:promotionId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(togglePromotionSchema),
  promotionController.togglePromotion
);

router.delete(
  '/:cafeId/promotions/:promotionId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(promotionParamSchema),
  promotionController.deletePromotion
);

// --- Nested menu routes ---
router.use('/:cafeId/categories', categoryRoutes);
router.use('/:cafeId/foods', foodRoutes);

// --- Kitchen & Dish Reviews ---
router.get(
  '/:cafeId/reviews/manage',
  authenticate,
  requireCafeOwnership,
  validate(cafeIdParamSchema),
  reviewController.listOwnerCafeReviews
);
router.get('/:cafeId/reviews', validate(listCafeReviewsSchema), reviewController.listCafeReviews);
router.post(
  '/:cafeId/reviews',
  authenticate,
  validate(createCafeReviewSchema),
  reviewController.createCafeReview
);

// --- Public single-café routes ---
router.get('/:cafeId/profile', validate(cafeProfileSchema), discoveryController.getCafeProfile);
router.get('/:cafeId', validate(cafeIdParamSchema), cafeController.getCafeById);

module.exports = router;
