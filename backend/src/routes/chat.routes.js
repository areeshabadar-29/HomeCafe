const express = require('express');
const rateLimit = require('express-rate-limit');
const chatController = require('../controllers/chat.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const {
  orderIdParamSchema,
  getOrCreateConversationSchema,
  conversationIdParamSchema,
  sendMessageSchema,
} = require('../validators/chat.validator');

const router = express.Router();

const chatSendLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many messages sent. Please wait a moment before sending more.',
  },
});

router.use(authenticate);

router.get('/unread', chatController.getUnreadSummary);
router.get(
  '/orders/:orderId/conversations',
  validate(orderIdParamSchema),
  chatController.listOrderConversations
);
router.post(
  '/orders/:orderId/conversations',
  validate(getOrCreateConversationSchema),
  chatController.getOrCreateConversation
);
router.get(
  '/conversations/:conversationId/messages',
  validate(conversationIdParamSchema),
  chatController.listMessages
);
router.post(
  '/conversations/:conversationId/messages',
  chatSendLimiter,
  validate(sendMessageSchema),
  chatController.sendMessage
);
router.patch(
  '/conversations/:conversationId/read',
  validate(conversationIdParamSchema),
  chatController.markConversationRead
);

module.exports = router;
