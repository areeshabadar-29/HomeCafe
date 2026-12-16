const { z } = require('zod');
const { CONVERSATION_TYPE_LIST } = require('../constants/chat');

const uuidField = (label) => z.string().uuid(`Invalid ${label}`);

const orderIdParamSchema = z.object({
  params: z.object({ orderId: uuidField('order id') }),
});

const getOrCreateConversationSchema = z.object({
  params: z.object({ orderId: uuidField('order id') }),
  body: z.object({
    type: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => CONVERSATION_TYPE_LIST.includes(v), {
        message: `Conversation type must be one of: ${CONVERSATION_TYPE_LIST.join(', ')}`,
      }),
  }),
});

const conversationIdParamSchema = z.object({
  params: z.object({ conversationId: uuidField('conversation id') }),
});

const sendMessageSchema = z.object({
  params: z.object({ conversationId: uuidField('conversation id') }),
  body: z.object({
    content: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty')
      .max(2000, 'Message cannot exceed 2000 characters'),
  }),
});

module.exports = {
  orderIdParamSchema,
  getOrCreateConversationSchema,
  conversationIdParamSchema,
  sendMessageSchema,
};
