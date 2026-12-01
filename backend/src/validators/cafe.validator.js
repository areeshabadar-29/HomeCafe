const { z } = require('zod');

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm 24-hour format');

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

const coordinate = z.coerce.number().finite();

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Awning color must be a valid hex color (e.g. #C84B31)');

const slugString = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
  .min(2)
  .max(80);

const cafeFields = {
  name: z.string().trim().min(2, 'Café name must be at least 2 characters').max(100),
  slug: slugString.optional(),
  description: z.string().trim().max(2000).optional(),
  cuisineTags: z.string().trim().max(500).optional(),
  awningColor: hexColor.optional(),
  locationText: z.string().trim().max(255).optional(),
  latitude: coordinate.min(-90).max(90).optional(),
  longitude: coordinate.min(-180).max(180).optional(),
  openingTime: timeString.optional(),
  closingTime: timeString.optional(),
  supportsDelivery: booleanish.optional(),
  supportsPickup: booleanish.optional(),
};

const createCafeSchema = z.object({
  body: z.object(cafeFields),
});

const updateCafeSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z
    .object({
      ...cafeFields,
      name: cafeFields.name.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
});

const cafeIdParamSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
});

const setActiveSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({ isActive: booleanish }),
});

module.exports = {
  createCafeSchema,
  updateCafeSchema,
  cafeIdParamSchema,
  setActiveSchema,
};
