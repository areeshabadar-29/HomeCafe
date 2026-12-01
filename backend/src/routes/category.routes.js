const express = require('express');
const categoryController = require('../controllers/category.controller');
const authenticate = require('../middleware/authenticate');
const requireCafeOwnership = require('../middleware/requireCafeOwnership');
const { requireUnsuspendedCafe } = require('../middleware/requireCafeOwnership');
const validate = require('../middleware/validate');
const {
  listCategoriesSchema,
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
} = require('../validators/category.validator');

const router = express.Router({ mergeParams: true });

router.get('/', validate(listCategoriesSchema), categoryController.listCategories);

router.post(
  '/',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(createCategorySchema),
  categoryController.createCategory
);

router.patch(
  '/:categoryId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(updateCategorySchema),
  categoryController.updateCategory
);

router.delete(
  '/:categoryId',
  authenticate,
  requireCafeOwnership,
  requireUnsuspendedCafe,
  validate(categoryIdParamSchema),
  categoryController.deleteCategory
);

module.exports = router;
