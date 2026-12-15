const { z } = require('zod');

const cafeIdParam = z.string().uuid('Invalid café id');
const foodIdParam = z.string().uuid('Invalid food id');

// Multipart form fields arrive as strings, so numbers/booleans need coercing.
const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

// Two decimal places max — matches Decimal(10,2) in the schema, and stops
// a price like 9.999 being silently rounded by the database.
const price = z.coerce
  .number()
  .positive('Price must be greater than zero')
  .max(99999999, 'Price is too large')
  .refine((n) => Number.isInteger(Math.round(n * 100)) && Math.round(n * 100) / 100 === n, {
    message: 'Price can have at most 2 decimal places',
  });

// Empty string means "no category" (the <select> default) — map it to null
// rather than failing uuid validation.
const optionalCategoryId = z
  .union([z.string().uuid('Invalid category id'), z.literal('')])
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const optionalInt = (max) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined || v === null || v === '') return undefined;
      const n = Number(v);
      return Number.isInteger(n) ? n : NaN;
    })
    .refine((v) => v === undefined || (!Number.isNaN(v) && v >= 0 && v <= max), {
      message: `Must be a whole number between 0 and ${max}`,
    });

const foodFields = {
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  description: z.string().trim().max(2000).optional(),
  ingredients: z.string().trim().max(1000).optional(),
  categoryId: optionalCategoryId,
  price,
  preparationTimeMinutes: optionalInt(1440),
  availableQuantity: optionalInt(100000),
  dailyCapacity: optionalInt(100000),
  customizationConfig: z.union([z.string().max(3000), z.record(z.any())]).nullable().optional(),
  isEnabled: booleanish.optional(),
};

const listFoodsSchema = z.object({
  params: z.object({ cafeId: cafeIdParam }),
  query: z.object({ categoryId: z.string().uuid().optional() }).optional(),
});

const createFoodSchema = z.object({
  params: z.object({ cafeId: cafeIdParam }),
  body: z.object(foodFields),
});

const updateFoodSchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
  body: z
    .object({
      ...foodFields,
      name: foodFields.name.optional(),
      price: price.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

const foodIdParamSchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
});

const setEnabledSchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
  body: z.object({ isEnabled: booleanish }),
});

const setQuantitySchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
  body: z.object({ availableQuantity: z.coerce.number().int().min(0).max(100000) }),
});

const setAvailableTodaySchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
  body: z.object({ available: booleanish }),
});

const setSurplusDealSchema = z.object({
  params: z.object({ cafeId: cafeIdParam, foodId: foodIdParam }),
  body: z
    .object({
      discountPercent: z.coerce
        .number()
        .int('Discount must be a whole number')
        .refine((v) => v === 0 || (v >= 10 && v <= 70), {
          message: 'Surplus discount must be 0 (to clear) or between 10% and 70%',
        }),
      durationHours: z.coerce.number().int().min(1).max(12).optional().default(3),
    }),
});

// Public single-food lookup — not café-scoped.
const publicFoodIdSchema = z.object({
  params: z.object({ foodId: foodIdParam }),
});

module.exports = {
  listFoodsSchema,
  createFoodSchema,
  updateFoodSchema,
  foodIdParamSchema,
  setEnabledSchema,
  setQuantitySchema,
  setAvailableTodaySchema,
  setSurplusDealSchema,
  publicFoodIdSchema,
};
