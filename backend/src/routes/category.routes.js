// Mounted at /api/cafes/:cafeId/categories — mergeParams lets this router
// read :cafeId from the parent path.

const express = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const {
  listCategoriesSchema,
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
} = require('../validators/category.validator');

const router = express.Router({ mergeParams: true });

// Public: customers need category names to group a café's menu.
router.get('/', validate(listCategoriesSchema), categoryController.listCategories);

// Owner-only below.
router.post(
  '/',
  authenticate,
  requireCafeOwnership,
  validate(createCategorySchema),
  categoryController.createCategory
);

router.patch(
  '/:categoryId',
  authenticate,
  requireCafeOwnership,
  validate(updateCategorySchema),
  categoryController.updateCategory
);

router.delete(
  '/:categoryId',
  authenticate,
  requireCafeOwnership,
  validate(categoryIdParamSchema),
  categoryController.deleteCategory
);

module.exports = router;
