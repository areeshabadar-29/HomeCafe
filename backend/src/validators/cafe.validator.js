const { z } = require('zod');

// "HH:mm" 24-hour time, e.g. "09:00" or "21:30".
const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm 24-hour format');

// Multipart form fields arrive as strings, so booleans/numbers need coercing
// before they reach Prisma.
const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

const coordinate = z.coerce.number().finite();

const cafeFields = {
  name: z.string().trim().min(2, 'Café name must be at least 2 characters').max(100),
  description: z.string().trim().max(2000).optional(),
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

// Every field optional on update — a PATCH may change just one thing.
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
