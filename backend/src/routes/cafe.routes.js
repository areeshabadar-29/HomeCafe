const express = require('express');
const cafeController = require('../controllers/cafe.controller');
const discoveryController = require('../controllers/discovery.controller');
const categoryRoutes = require('./category.routes');
const foodRoutes = require('./food.routes');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const { upload } = require('../middleware/upload');
const {
  createCafeSchema,
  updateCafeSchema,
  cafeIdParamSchema,
  setActiveSchema,
} = require('../validators/cafe.validator');
const {
  listCafesSchema,
  cafeProfileSchema,
} = require('../validators/discovery.validator');

const router = express.Router();

// Both café images arrive on one multipart request.
const cafeImageUpload = upload.fields([
  { name: 'profileImage', maxCount: 1 },
  { name: 'bannerImage', maxCount: 1 },
]);

// --- Public discovery (Phase 5) ---
// Registered first: '/' and '/me' are literal paths and must not be
// shadowed by the '/:cafeId' param route further down.
router.get('/', validate(listCafesSchema), discoveryController.listCafes);

// --- Owner routes ---
// Note: no authorize(CAFE_OWNER) on create — a CUSTOMER calls this, and
// succeeding is what promotes them to CAFE_OWNER.
router.post('/', authenticate, cafeImageUpload, validate(createCafeSchema), cafeController.createCafe);

router.get('/me', authenticate, cafeController.getMyCafe);

router.patch(
  '/:cafeId',
  authenticate,
  requireCafeOwnership,
  cafeImageUpload,
  validate(updateCafeSchema),
  cafeController.updateCafe
);

router.patch(
  '/:cafeId/active',
  authenticate,
  requireCafeOwnership,
  validate(setActiveSchema),
  cafeController.setActiveState
);

// --- Nested menu routes (Phase 4) ---
// Mounted BEFORE the '/:cafeId' route below so that a path like
// /api/cafes/<id>/foods is handled here rather than swallowed as a param.
router.use('/:cafeId/categories', categoryRoutes);
router.use('/:cafeId/foods', foodRoutes);

// --- Public single-café routes ---
// The full customer-facing profile (café + grouped menu) in one request.
router.get('/:cafeId/profile', validate(cafeProfileSchema), discoveryController.getCafeProfile);

// Bare café record, without the menu.
router.get('/:cafeId', validate(cafeIdParamSchema), cafeController.getCafeById);

module.exports = router;
