const { z } = require('zod');

const ratingInt = z.coerce
  .number()
  .int()
  .min(1, 'Rating must be between 1 and 5')
  .max(5, 'Rating must be between 1 and 5');

const listCafeReviewsSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  query: z
    .object({
      foodId: z.string().uuid('Invalid dish id').optional(),
    })
    .optional(),
});

const createCafeReviewSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    rating: ratingInt,
    servingRating: ratingInt.optional(),
    foodId: z.string().uuid('Invalid dish id').nullable().optional(),
    orderId: z.string().uuid('Invalid order id').nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(6).optional(),
    comment: z.string().trim().max(1000, 'Review cannot exceed 1000 characters').optional(),
  }),
});

const listFoodReviewsSchema = z.object({
  params: z.object({ foodId: z.string().uuid('Invalid dish id') }),
});

module.exports = {
  listCafeReviewsSchema,
  createCafeReviewSchema,
  listFoodReviewsSchema,
};
