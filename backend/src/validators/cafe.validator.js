const { z } = require('zod');
const { SCENE_THEMES, SKY_MOODS, DECORATION_TYPES } = require('../constants/cafeScene');

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm 24-hour format');

const booleanish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

const coordinate = z.coerce.number().finite();

const optionalPositiveInt = (max, label) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : NaN;
    })
    .refine((v) => v === undefined || v === null || (!Number.isNaN(v) && v >= 0 && v <= max), {
      message: `${label} must be a whole number between 0 and ${max}`,
    });

const optionalMoney = (max, label) =>
  z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '') return 0;
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
    })
    .refine((v) => v === undefined || (!Number.isNaN(v) && v >= 0 && v <= max), {
      message: `${label} must be between 0 and ${max}`,
    });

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
  popupNote: z
    .string()
    .trim()
    .max(500, 'Popup note cannot exceed 500 characters')
    .nullable()
    .optional(),
  locationText: z.string().trim().max(255).optional(),
  latitude: coordinate.min(-90).max(90).optional(),
  longitude: coordinate.min(-180).max(180).optional(),
  openingTime: timeString.optional(),
  closingTime: timeString.optional(),
  cutoffTime: timeString.nullable().optional(),
  supportsDelivery: booleanish.optional(),
  supportsPickup: booleanish.optional(),
  defaultPrepTimeMinutes: optionalPositiveInt(1440, 'Default prep time'),
  defaultQuantity: optionalPositiveInt(100000, 'Default quantity'),
  defaultDeliveryFee: optionalMoney(100000, 'Default delivery fee'),
  autoAcceptOrders: booleanish.optional(),
  dailyOrderLimit: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((v) => {
      if (v === undefined) return undefined;
      if (v === null || v === '' || Number(v) === 0) return null;
      const n = Number(v);
      return Number.isInteger(n) ? n : NaN;
    })
    .refine((v) => v === undefined || v === null || (!Number.isNaN(v) && v >= 1 && v <= 10000), {
      message: 'Daily order limit must be a whole number between 1 and 10000 (or blank for no limit)',
    }),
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

const setPopupNoteSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    popupNote: z
      .string()
      .trim()
      .max(500, 'Popup note cannot exceed 500 characters')
      .nullable()
      .optional(),
  }),
});

const decorationItemSchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(DECORATION_TYPES),
  x: z.coerce.number().finite().min(-4.2).max(4.2),
  y: z.coerce.number().finite().min(0).max(3.6),
  z: z.coerce.number().finite().min(-2.2).max(3.2),
  scale: z.coerce.number().finite().min(0.5).max(1.8).default(1),
  color: hexColor.optional(),
  label: z.string().trim().max(18).optional(),
});

const updateCafeSceneSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    enabled: z.boolean().default(true),
    theme: z.enum(SCENE_THEMES),
    skyMood: z.enum(SKY_MOODS).default('GOLDEN_HOUR'),
    awningColor: hexColor.optional(),
    signSubtitle: z.string().trim().max(36).optional(),
    decorations: z.array(decorationItemSchema).max(16).default([]),
  }),
});

module.exports = {
  createCafeSchema,
  updateCafeSchema,
  cafeIdParamSchema,
  setActiveSchema,
  setPopupNoteSchema,
  updateCafeSceneSchema,
};
