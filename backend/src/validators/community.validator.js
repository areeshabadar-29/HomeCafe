const { z } = require('zod');

const uuid = z.string().uuid('Invalid identifier');

const createTiffinPassSchema = z.object({
  body: z.object({
    cafeId: uuid,
    planType: z.enum(['WEEKLY_5', 'MONTHLY_20']),
    mealSlot: z.enum(['LUNCH', 'DINNER']).optional().default('LUNCH'),
    notes: z.string().trim().max(500).optional(),
  }),
});

const passIdParamSchema = z.object({
  params: z.object({
    passId: uuid,
  }),
});

const updateTiffinPassStatusSchema = z.object({
  params: z.object({
    passId: uuid,
  }),
  body: z.object({
    status: z.enum(['ACTIVE', 'PAUSED', 'CANCELLED']),
  }),
});

const cafeIdCommunitySchema = z.object({
  params: z.object({
    cafeId: uuid,
  }),
});

module.exports = {
  createTiffinPassSchema,
  passIdParamSchema,
  updateTiffinPassStatusSchema,
  cafeIdCommunitySchema,
};
