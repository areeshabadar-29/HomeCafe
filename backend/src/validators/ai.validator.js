const { z } = require('zod');

const voiceTranscriptSchema = z.object({
  body: z.object({
    transcript: z
      .string()
      .trim()
      .min(2, 'Please speak or type a short phrase first')
      .max(500, 'Transcript is too long (max 500 characters)'),
    language: z.enum(['en-US', 'ur-PK']).optional().default('en-US'),
  }),
});

module.exports = {
  voiceTranscriptSchema,
};
