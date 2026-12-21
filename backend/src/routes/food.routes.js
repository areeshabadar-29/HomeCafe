const express = require('express');
const foodController = require('../controllers/food.controller');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const { requireUnsuspendedCafe } = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const { upload, verifyUploadedImages } = require('../middleware/upload');
const {
  listFoodsSchema,
  createFoodSchema,
  updateFoodSchema,
  foodIdParamSchema,
  setEnabledSchema,
  setQuantitySchema,
  setAvailableTodaySchema,
  setSurplusDealSchema,
} = require('../validators/food.validator');

const router = express.Router({ mergeParams: true });

const foodImageUpload = upload.single('image');

router.get('/', validate(listFoodsSchema), foodController.listPublicFoods);

router.get(
  '/manage',
  authenticate,
  requireCafeOwnership,
  validate(listFoodsSchema),
  foodController.listOwnerFoods
);

router.post(
  '/reset-stock',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(listFoodsSchema),
  foodController.resetDailyStock
);

router.post(
  '/repeat-yesterday',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(listFoodsSchema),
  foodController.repeatYesterdaysMenu
);

router.post(
  '/',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  foodImageUpload,
  verifyUploadedImages,
  validate(createFoodSchema),
  foodController.createFood
);

router.patch(
  '/:foodId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  foodImageUpload,
  verifyUploadedImages,
  validate(updateFoodSchema),
  foodController.updateFood
);

router.patch(
  '/:foodId/enabled',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setEnabledSchema),
  foodController.setEnabledState
);

router.patch(
  '/:foodId/quantity',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setQuantitySchema),
  foodController.setAvailableQuantity
);

router.patch(
  '/:foodId/available-today',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setAvailableTodaySchema),
  foodController.setAvailableToday
);

router.patch(
  '/:foodId/surplus',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(setSurplusDealSchema),
  foodController.setSurplusDeal
);

router.post(
  '/:foodId/duplicate',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(foodIdParamSchema),
  foodController.duplicateFood
);

router.delete(
  '/:foodId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(foodIdParamSchema),
  foodController.deleteFood
);

module.exports = router;
