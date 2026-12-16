const asyncHandler = require('express-async-handler');
const chatService = require('../services/chat.service');
const { sendSuccess } = require('../utils/ApiResponse');

const getUnreadSummary = asyncHandler(async (req, res) => {
  const summary = await chatService.getUnreadSummary(req.user.id);
  sendSuccess(res, 200, 'Unread chat summary', summary);
});

const listOrderConversations = asyncHandler(async (req, res) => {
  const conversations = await chatService.listOrderConversations(req.params.orderId, req.user.id);
  sendSuccess(res, 200, 'Order conversations', { conversations });
});

const getOrCreateConversation = asyncHandler(async (req, res) => {
  const conversation = await chatService.getOrCreateConversation(
    req.params.orderId,
    req.body.type,
    req.user.id
  );
  sendSuccess(res, 200, 'Conversation ready', { conversation });
});

const listMessages = asyncHandler(async (req, res) => {
  const messages = await chatService.listMessages(req.params.conversationId, req.user.id);
  sendSuccess(res, 200, 'Messages', { messages });
});

const sendMessage = asyncHandler(async (req, res) => {
  const message = await chatService.sendMessage(
    req.params.conversationId,
    req.user.id,
    req.body.content
  );
  sendSuccess(res, 201, 'Message sent', { message });
});

const markConversationRead = asyncHandler(async (req, res) => {
  const result = await chatService.markConversationRead(req.params.conversationId, req.user.id);
  sendSuccess(res, 200, 'Messages marked read', result);
});

module.exports = {
  getUnreadSummary,
  listOrderConversations,
  getOrCreateConversation,
  listMessages,
  sendMessage,
  markConversationRead,
};
