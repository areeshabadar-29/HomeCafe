const { z } = require('zod');

const cafeIdParam = z.string().uuid('Invalid café id');
const categoryIdParam = z.string().uuid('Invalid category id');

const listCategoriesSchema = z.object({
  params: z.object({ cafeId: cafeIdParam }),
});

const createCategorySchema = z.object({
  params: z.object({ cafeId: cafeIdParam }),
  body: z.object({
    name: z.string().trim().min(1, 'Category name is required').max(60),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  }),
});

const updateCategorySchema = z.object({
  params: z.object({ cafeId: cafeIdParam, categoryId: categoryIdParam }),
  body: z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      sortOrder: z.coerce.number().int().min(0).max(999).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

const categoryIdParamSchema = z.object({
  params: z.object({ cafeId: cafeIdParam, categoryId: categoryIdParam }),
});

module.exports = {
  listCategoriesSchema,
  createCategorySchema,
  updateCategorySchema,
  categoryIdParamSchema,
};
