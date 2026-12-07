const { z } = require('zod');

const createFeedbackSchema = z.object({
  body: z.object({
    category: z.enum(['SUGGESTION', 'FEATURE_REQUEST', 'BUG', 'PRAISE']).default('SUGGESTION'),
    rating: z.coerce.number().int().min(1).max(5).default(5),
    message: z
      .string()
      .trim()
      .min(5, 'Please write at least 5 characters')
      .max(1500, 'Feedback cannot exceed 1500 characters'),
  }),
});

const updateFeedbackStatusSchema = z.object({
  params: z.object({ feedbackId: z.string().uuid('Invalid feedback id') }),
  body: z.object({
    status: z.enum(['NEW', 'REVIEWED', 'PLANNED']),
  }),
});

module.exports = {
  createFeedbackSchema,
  updateFeedbackStatusSchema,
};
