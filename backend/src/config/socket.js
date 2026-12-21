// Socket.IO server: authenticates sockets with the same JWT access token,
// enforces participant access control on every room/event, tracks online
// presence for offline chat notifications, and pushes live order/driver updates.

const { Server } = require('socket.io');
const env = require('./env');
const prisma = require('./db');
const { verifyAccessToken } = require('../services/token.service');
const { ROLES } = require('../constants/roles');

let ioInstance = null;
// userId -> Set<socketId>
const onlineUsers = new Map();

function getAllowedCorsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  const currentEnv = process.env.NODE_ENV || env.nodeEnv;
  const configuredOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (configuredOrigins.includes(origin)) {
    return callback(null, true);
  }
  if (currentEnv === 'production') {
    return callback(null, false);
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
}

function addOnlineSocket(userId, socketId) {
  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  onlineUsers.get(userId).add(socketId);
}

function removeOnlineSocket(userId, socketId) {
  const sockets = onlineUsers.get(userId);
  if (!sockets) return;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineUsers.delete(userId);
  }
}

function isUserOnline(userId) {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
}

function extractSocketToken(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (authToken && typeof authToken === 'string') {
    return authToken.replace(/^Bearer\s+/i, '').trim();
  }
  const header = socket.handshake?.headers?.authorization;
  if (header && typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice('Bearer '.length).trim();
  }
  return null;
}

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    maxHttpBufferSize: 1e5, // 100 KB cap prevents WebSocket memory DoS
    cors: {
      origin: getAllowedCorsOrigin,
      credentials: true,
    },
  });

  // Authenticate every incoming socket with the same JWT access token
  // and verify the account has not been suspended.
  io.use(async (socket, next) => {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const payload = verifyAccessToken(token);
      const userRecord = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, isActive: true, role: true },
      });
      if (!userRecord || userRecord.isActive === false) {
        return next(new Error('Account is inactive or suspended'));
      }
      socket.user = {
        id: payload.sub,
        email: payload.email,
        role: userRecord.role || payload.role,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired access token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    addOnlineSocket(userId, socket.id);
    socket.join(`user:${userId}`);

    // Simple per-socket sliding window rate limiter for chat:send (max 25 msgs / 60s)
    const sendTimestamps = [];

    socket.on('order:join', async (payload, ack) => {
      try {
        const orderId = payload?.orderId;
        if (!orderId || typeof orderId !== 'string') {
          return ack?.({ ok: false, error: 'Invalid orderId' });
        }
        const order = await prisma.order.findUnique({
          where: { id: orderId },
          include: {
            cafe: { select: { ownerId: true } },
            deliveryAssignment: { select: { driverId: true } },
          },
        });
        if (!order) {
          return ack?.({ ok: false, error: 'Order not found' });
        }
        const allowed =
          order.customerId === userId ||
          order.cafe.ownerId === userId ||
          order.deliveryAssignment?.driverId === userId ||
          socket.user.role === ROLES.SUPER_ADMIN;

        if (!allowed) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        socket.join(`order:${orderId}`);
        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, error: err.message || 'Could not join order room' });
      }
    });

    socket.on('order:leave', (payload) => {
      if (payload?.orderId && typeof payload.orderId === 'string') {
        socket.leave(`order:${payload.orderId}`);
      }
    });

    socket.on('chat:join', async (payload, ack) => {
      try {
        const conversationId = payload?.conversationId;
        if (!conversationId || typeof conversationId !== 'string') {
          return ack?.({ ok: false, error: 'Invalid conversationId' });
        }
        const chatService = require('../services/chat.service');
        await chatService.assertConversationParticipant(conversationId, userId);
        socket.join(`conv:${conversationId}`);
        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, error: err.message || 'Forbidden' });
      }
    });

    socket.on('chat:leave', (payload) => {
      if (payload?.conversationId && typeof payload.conversationId === 'string') {
        socket.leave(`conv:${payload.conversationId}`);
      }
    });

    socket.on('chat:send', async (payload, ack) => {
      try {
        const now = Date.now();
        while (sendTimestamps.length > 0 && now - sendTimestamps[0] > 60_000) {
          sendTimestamps.shift();
        }
        if (sendTimestamps.length >= 25) {
          return ack?.({ ok: false, error: 'Too many messages. Please slow down.' });
        }
        sendTimestamps.push(now);

        const conversationId = payload?.conversationId;
        const content = typeof payload?.content === 'string' ? payload.content.trim() : '';
        if (!conversationId || !content || content.length > 2000) {
          return ack?.({ ok: false, error: 'Invalid message payload' });
        }

        const chatService = require('../services/chat.service');
        const message = await chatService.sendMessage(conversationId, userId, content);
        return ack?.({ ok: true, message });
      } catch (err) {
        return ack?.({ ok: false, error: err.message || 'Could not send message' });
      }
    });

    socket.on('chat:read', async (payload, ack) => {
      try {
        const conversationId = payload?.conversationId;
        if (!conversationId || typeof conversationId !== 'string') {
          return ack?.({ ok: false, error: 'Invalid conversationId' });
        }
        const chatService = require('../services/chat.service');
        await chatService.markConversationRead(conversationId, userId);
        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, error: err.message || 'Could not mark read' });
      }
    });

    socket.on('driver:location', async (payload, ack) => {
      try {
        if (socket.user.role !== ROLES.DRIVER) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        const lat = Number(payload?.lat);
        const lng = Number(payload?.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          return ack?.({ ok: false, error: 'Invalid coordinates' });
        }
        const driverService = require('../services/driver.service');
        await driverService.updateLocation(userId, { lat, lng });
        return ack?.({ ok: true });
      } catch (err) {
        return ack?.({ ok: false, error: err.message || 'Could not update location' });
      }
    });

    socket.on('disconnect', () => {
      removeOnlineSocket(userId, socket.id);
    });
  });

  ioInstance = io;
  return io;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, data) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, data);
}

function emitChatMessage(conversationId, recipientUserId, payload) {
  if (!ioInstance) return;
  ioInstance.to(`conv:${conversationId}`).emit('chat:message', payload);
  if (recipientUserId) {
    ioInstance.to(`user:${recipientUserId}`).emit('chat:unread', {
      conversationId,
      orderId: payload.orderId,
      message: payload.message,
    });
  }
}

function emitChatRead(conversationId, readerId, orderId) {
  if (!ioInstance) return;
  ioInstance.to(`conv:${conversationId}`).emit('chat:read', {
    conversationId,
    readerId,
    orderId,
    readAt: new Date().toISOString(),
  });
}

function emitOrderStatus(order, extraUserIds = []) {
  if (!ioInstance || !order?.id) return;
  const payload = {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    updatedAt: order.updatedAt || new Date().toISOString(),
    delivery: order.delivery || null,
  };
  ioInstance.to(`order:${order.id}`).emit('order:status', payload);

  const userIds = new Set(
    [
      order.customer?.id || order.customerId,
      order.cafe?.ownerId,
      order.delivery?.driver?.id,
      ...extraUserIds,
    ].filter(Boolean)
  );
  for (const uid of userIds) {
    ioInstance.to(`user:${uid}`).emit('order:status', payload);
  }
}

function emitDriverLocation(orderIds, { driverId, lat, lng }) {
  if (!ioInstance || !Array.isArray(orderIds)) return;
  const payload = {
    driverId,
    lat,
    lng,
    updatedAt: new Date().toISOString(),
  };
  for (const orderId of orderIds) {
    ioInstance.to(`order:${orderId}`).emit('driver:location', { orderId, ...payload });
  }
}

module.exports = {
  initSocket,
  getIO,
  isUserOnline,
  emitToUser,
  emitChatMessage,
  emitChatRead,
  emitOrderStatus,
  emitDriverLocation,
};
