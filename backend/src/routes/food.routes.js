// Mounted at /api/cafes/:cafeId/foods — mergeParams lets this router read
// :cafeId from the parent path.
//
// Note the two listing routes: GET /foods is the public menu (enabled
// dishes only), while GET /foods/manage is the owner's full menu including
// disabled dishes. Separate paths keep the public response free of
// inventory the owner hasn't published.

const express = require('express');
const foodController = require('../controllers/food.controller');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const {
  listFoodsSchema,
  createFoodSchema,
  updateFoodSchema,
  foodIdParamSchema,
  setEnabledSchema,
  setQuantitySchema,
} = require('../validators/food.validator');

const router = express.Router({ mergeParams: true });

const foodImageUpload = upload.single('image');

// --- Public ---
router.get('/', validate(listFoodsSchema), foodController.listPublicFoods);

// --- Owner ---
router.get(
  '/manage',
  authenticate,
  requireCafeOwnership,
  validate(listFoodsSchema),
  foodController.listOwnerFoods
);

router.post(
  '/',
  authenticate,
  requireCafeOwnership,
  foodImageUpload,
  validate(createFoodSchema),
  foodController.createFood
);

router.patch(
  '/:foodId',
  authenticate,
  requireCafeOwnership,
  foodImageUpload,
  validate(updateFoodSchema),
  foodController.updateFood
);

router.patch(
  '/:foodId/enabled',
  authenticate,
  requireCafeOwnership,
  validate(setEnabledSchema),
  foodController.setEnabledState
);

router.patch(
  '/:foodId/quantity',
  authenticate,
  requireCafeOwnership,
  validate(setQuantitySchema),
  foodController.setAvailableQuantity
);

router.delete(
  '/:foodId',
  authenticate,
  requireCafeOwnership,
  validate(foodIdParamSchema),
  foodController.deleteFood
);

module.exports = router;
