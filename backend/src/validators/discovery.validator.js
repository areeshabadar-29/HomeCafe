const { z } = require('zod');

// Query params always arrive as strings, so everything here coerces.
// `.optional()` throughout — every filter is opt-in.

const optionalTrimmed = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === '' ? undefined : v));

// Only "true" enables a flag; an absent or "false" param leaves the filter off.
const optionalFlag = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => v === 'true');

const optionalPrice = z.coerce.number().min(0).max(99999999).optional();

const paginationFields = {
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(12),
};

const listCafesSchema = z.object({
  query: z
    .object({
      search: optionalTrimmed(120),
      categoryName: optionalTrimmed(60),
      minPrice: optionalPrice,
      maxPrice: optionalPrice,
      supportsDelivery: optionalFlag,
      supportsPickup: optionalFlag,
      availableOnly: optionalFlag,
      ...paginationFields,
    })
    .refine(
      (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
      { message: 'Minimum price cannot be greater than maximum price' }
    ),
});

const searchFoodsSchema = z.object({
  query: z
    .object({
      search: optionalTrimmed(120),
      categoryName: optionalTrimmed(60),
      cafeId: z.string().uuid().optional(),
      minPrice: optionalPrice,
      maxPrice: optionalPrice,
      availableOnly: optionalFlag,
      ...paginationFields,
    })
    .refine(
      (q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice,
      { message: 'Minimum price cannot be greater than maximum price' }
    ),
});

const cafeProfileSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
});

module.exports = { listCafesSchema, searchFoodsSchema, cafeProfileSchema };
