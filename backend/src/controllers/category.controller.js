const asyncHandler = require('express-async-handler');
const categoryService = require('../services/category.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listCategories = asyncHandler(async (req, res) => {
  const categories = await categoryService.listCategories(req.params.cafeId);
  sendSuccess(res, 200, 'Categories', { categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.createCategory(req.params.cafeId, req.body);
  sendSuccess(res, 201, 'Category created', { category });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await categoryService.updateCategory(
    req.params.cafeId,
    req.params.categoryId,
    req.body
  );
  sendSuccess(res, 200, 'Category updated', { category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  await categoryService.deleteCategory(req.params.cafeId, req.params.categoryId);
  sendSuccess(res, 200, 'Category deleted');
});

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };
