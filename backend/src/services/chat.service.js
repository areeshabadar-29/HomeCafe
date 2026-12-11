// Order-scoped chat between Customer <-> Owner and Customer <-> Assigned Driver.
// Participant authorization is enforced here for BOTH REST endpoints and Socket.IO events.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const { CONVERSATION_TYPES } = require('../constants/chat');
const notificationService = require('./notification.service');
const {
  isUserOnline,
  emitChatMessage,
  emitChatRead,
} = require('../config/socket');

function toPublicMessage(msg) {
  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderId: msg.senderId,
    senderName: msg.sender?.name || 'User',
    senderRole: msg.sender?.role || null,
    content: msg.content,
    createdAt: msg.createdAt,
    readAt: msg.readAt || null,
  };
}

async function loadOrderWithParticipants(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      cafe: { select: { id: true, name: true, ownerId: true, owner: { select: { id: true, name: true } } } },
      customer: { select: { id: true, name: true } },
      deliveryAssignment: {
        include: {
          driver: { select: { id: true, name: true } },
        },
      },
    },
  });
  if (!order) {
    throw ApiError.notFound('Order not found');
  }
  return order;
}

function getParticipantsForType(order, type) {
  if (type === CONVERSATION_TYPES.CUSTOMER_OWNER) {
    return [order.customerId, order.cafe.ownerId];
  }
  if (type === CONVERSATION_TYPES.CUSTOMER_DRIVER) {
    if (!order.deliveryAssignment?.driverId) {
      throw ApiError.badRequest('Driver chat is only available once a driver is assigned to this order');
    }
    return [order.customerId, order.deliveryAssignment.driverId];
  }
  throw ApiError.badRequest('Invalid conversation type');
}

function assertParticipantForOrderType(order, type, userId) {
  const participants = getParticipantsForType(order, type);
  if (!participants.includes(userId)) {
    throw ApiError.forbidden('You are not a participant of this conversation');
  }
  const otherUserId = participants.find((id) => id !== userId) || null;
  return { participants, otherUserId };
}

async function assertConversationParticipant(conversationId, userId) {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      order: {
        include: {
          cafe: { select: { id: true, name: true, ownerId: true, owner: { select: { id: true, name: true } } } },
          customer: { select: { id: true, name: true } },
          deliveryAssignment: {
            include: {
              driver: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (!conversation || !conversation.order) {
    throw ApiError.notFound('Conversation not found');
  }

  const { participants, otherUserId } = assertParticipantForOrderType(
    conversation.order,
    conversation.type,
    userId
  );

  return { conversation, order: conversation.order, participants, otherUserId };
}

async function getOrCreateConversation(orderId, type, userId) {
  const order = await loadOrderWithParticipants(orderId);
  assertParticipantForOrderType(order, type, userId);

  const conversation = await prisma.conversation.upsert({
    where: { orderId_type: { orderId, type } },
    create: { orderId, type },
    update: {},
  });

  const unreadCount = await prisma.message.count({
    where: {
      conversationId: conversation.id,
      senderId: { not: userId },
      readAt: null,
    },
  });

  return {
    id: conversation.id,
    orderId: conversation.orderId,
    orderNumber: order.orderNumber,
    type: conversation.type,
    createdAt: conversation.createdAt,
    unreadCount,
    otherPartyName:
      type === CONVERSATION_TYPES.CUSTOMER_OWNER
        ? userId === order.customerId
          ? order.cafe.name
          : order.customer.name
        : userId === order.customerId
          ? order.deliveryAssignment?.driver?.name || 'Driver'
          : order.customer.name,
  };
}

async function listOrderConversations(orderId, userId) {
  const order = await loadOrderWithParticipants(orderId);

  const allowedTypes = [];
  if (order.customerId === userId || order.cafe.ownerId === userId) {
    allowedTypes.push(CONVERSATION_TYPES.CUSTOMER_OWNER);
  }
  if (
    order.deliveryAssignment?.driverId &&
    (order.customerId === userId || order.deliveryAssignment.driverId === userId)
  ) {
    allowedTypes.push(CONVERSATION_TYPES.CUSTOMER_DRIVER);
  }

  if (allowedTypes.length === 0) {
    throw ApiError.forbidden('You do not have access to chats for this order');
  }

  const results = [];
  for (const type of allowedTypes) {
    const conv = await getOrCreateConversation(orderId, type, userId);
    results.push(conv);
  }
  return results;
}

async function listMessages(conversationId, userId) {
  await assertConversationParticipant(conversationId, userId);

  const rows = await prisma.message.findMany({
    where: { conversationId },
    orderBy: [{ createdAt: 'asc' }],
    take: 200,
    include: {
      sender: { select: { id: true, name: true, role: true } },
    },
  });

  return rows.map(toPublicMessage);
}

async function sendMessage(conversationId, senderId, content) {
  const { conversation, order, otherUserId } = await assertConversationParticipant(
    conversationId,
    senderId
  );

  const cleanContent = String(content || '').trim();
  if (!cleanContent) {
    throw ApiError.badRequest('Message cannot be empty');
  }

  const created = await prisma.message.create({
    data: {
      conversationId,
      senderId,
      content: cleanContent,
    },
    include: {
      sender: { select: { id: true, name: true, role: true } },
    },
  });

  const publicMsg = toPublicMessage(created);

  emitChatMessage(conversationId, otherUserId, {
    conversationId,
    orderId: conversation.orderId,
    type: conversation.type,
    message: publicMsg,
  });

  // Create a persistent notification when the recipient is currently offline.
  if (otherUserId && !isUserOnline(otherUserId)) {
    const snippet = cleanContent.length > 100 ? `${cleanContent.slice(0, 97)}...` : cleanContent;
    await notificationService.createNotification({
      userId: otherUserId,
      type: 'CHAT_MESSAGE',
      title: `New message on Order #${order.orderNumber}`,
      message: `${publicMsg.senderName}: ${snippet}`,
    });
  }

  return publicMsg;
}

async function markConversationRead(conversationId, userId) {
  const { conversation } = await assertConversationParticipant(conversationId, userId);

  const result = await prisma.message.updateMany({
    where: {
      conversationId,
      senderId: { not: userId },
      readAt: null,
    },
    data: { readAt: new Date() },
  });

  if (result.count > 0) {
    emitChatRead(conversationId, userId, conversation.orderId);
  }

  return { updatedCount: result.count };
}

async function getUnreadSummary(userId) {
  // Find all conversations where this user is a valid participant
  const conversations = await prisma.conversation.findMany({
    where: {
      OR: [
        { type: CONVERSATION_TYPES.CUSTOMER_OWNER, order: { customerId: userId } },
        { type: CONVERSATION_TYPES.CUSTOMER_OWNER, order: { cafe: { ownerId: userId } } },
        { type: CONVERSATION_TYPES.CUSTOMER_DRIVER, order: { customerId: userId } },
        {
          type: CONVERSATION_TYPES.CUSTOMER_DRIVER,
          order: { deliveryAssignment: { driverId: userId } },
        },
      ],
    },
    select: { id: true, orderId: true },
  });

  if (conversations.length === 0) {
    return { totalUnread: 0, byOrder: {}, byConversation: {} };
  }

  const convIdToOrderId = new Map(conversations.map((c) => [c.id, c.orderId]));
  const unreadMessages = await prisma.message.findMany({
    where: {
      conversationId: { in: [...convIdToOrderId.keys()] },
      senderId: { not: userId },
      readAt: null,
    },
    select: { conversationId: true },
  });

  const byConversation = {};
  const byOrder = {};
  for (const m of unreadMessages) {
    byConversation[m.conversationId] = (byConversation[m.conversationId] || 0) + 1;
    const oid = convIdToOrderId.get(m.conversationId);
    if (oid) {
      byOrder[oid] = (byOrder[oid] || 0) + 1;
    }
  }

  return {
    totalUnread: unreadMessages.length,
    byOrder,
    byConversation,
  };
}

module.exports = {
  assertConversationParticipant,
  getOrCreateConversation,
  listOrderConversations,
  listMessages,
  sendMessage,
  markConversationRead,
  getUnreadSummary,
};
