const { z } = require('zod');

const adminListCafesSchema = z.object({
  query: z
    .object({
      status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']).optional(),
      plan: z.enum(['FREE', 'BASIC', 'PRO']).optional(),
      area: z.string().trim().max(120).optional(),
      search: z.string().trim().max(120).optional(),
    })
    .optional(),
});

const adminUpdateCafeStatusSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    status: z.enum(['PENDING', 'APPROVED', 'SUSPENDED']),
  }),
});

const adminUpdateCafePlanSchema = z.object({
  params: z.object({ cafeId: z.string().uuid('Invalid café id') }),
  body: z.object({
    plan: z.enum(['FREE', 'BASIC', 'PRO']),
  }),
});

module.exports = {
  adminListCafesSchema,
  adminUpdateCafeStatusSchema,
  adminUpdateCafePlanSchema,
};
