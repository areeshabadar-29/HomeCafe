const { z } = require('zod');

const optionalTrimmed = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === '' ? undefined : v));

const optionalFlag = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => v === 'true');

const optionalPrice = z.coerce.number().min(0).max(99999999).optional();
const optionalCoord = z.coerce.number().finite().optional();

const paginationFields = {
  page: z.coerce.number().int().min(1).max(10000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).optional().default(12),
};

const listCafesSchema = z.object({
  query: z
    .object({
      search: optionalTrimmed(120),
      categoryName: optionalTrimmed(60),
      cuisine: optionalTrimmed(60),
      minPrice: optionalPrice,
      maxPrice: optionalPrice,
      supportsDelivery: optionalFlag,
      supportsPickup: optionalFlag,
      availableOnly: optionalFlag,
      lat: optionalCoord,
      lng: optionalCoord,
      radiusKm: z.coerce.number().min(0.5).max(500).optional(),
      sort: z.enum(['nearest', 'newest']).optional(),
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
      surplusOnly: optionalFlag,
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

const cafeSlugProfileSchema = z.object({
  params: z.object({ slug: z.string().trim().min(1).max(100) }),
});

module.exports = {
  listCafesSchema,
  searchFoodsSchema,
  cafeProfileSchema,
  cafeSlugProfileSchema,
};
