import client from './client';

async function getUnreadSummary() {
  const { data } = await client.get('/chat/unread');
  return data.data; // { totalUnread, byOrder, byConversation }
}

async function listOrderConversations(orderId) {
  const { data } = await client.get(`/chat/orders/${orderId}/conversations`);
  return data.data.conversations;
}

async function getOrCreateConversation(orderId, type) {
  const { data } = await client.post(`/chat/orders/${orderId}/conversations`, { type });
  return data.data.conversation;
}

async function listMessages(conversationId) {
  const { data } = await client.get(`/chat/conversations/${conversationId}/messages`);
  return data.data.messages;
}

async function sendMessage(conversationId, content) {
  const { data } = await client.post(`/chat/conversations/${conversationId}/messages`, { content });
  return data.data.message;
}

async function markConversationRead(conversationId) {
  const { data } = await client.patch(`/chat/conversations/${conversationId}/read`);
  return data.data;
}

export default {
  getUnreadSummary,
  listOrderConversations,
  getOrCreateConversation,
  listMessages,
  sendMessage,
  markConversationRead,
};
