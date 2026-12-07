const { z } = require('zod');

const upgradePlanSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    plan: z.enum(['FREE', 'BASIC', 'PRO']),
    billingCycle: z.enum(['MONTHLY', 'YEARLY']).optional().default('MONTHLY'),
    paymentMethod: z.string().trim().max(60).optional().default('MOCK_CARD'),
    cardLast4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, 'Card last 4 digits must be 4 numbers')
      .optional(),
  }),
});

const createPromotionSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,20}$/, 'Promo code must be 3–20 letters or numbers'),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
    discountPercent: z.coerce.number().int().min(5).max(80),
  }),
});

const togglePromotionSchema = z.object({
  params: z.object({
    cafeId: z.string().uuid('Invalid café id'),
    promotionId: z.string().uuid('Invalid promotion id'),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

const promotionParamSchema = z.object({
  params: z.object({
    cafeId: z.string().uuid('Invalid café id'),
    promotionId: z.string().uuid('Invalid promotion id'),
  }),
});

module.exports = {
  upgradePlanSchema,
  createPromotionSchema,
  togglePromotionSchema,
  promotionParamSchema,
};
