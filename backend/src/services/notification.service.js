// Persists and reads user notifications in the existing `notifications` table.

const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

function toPublicNotification(row) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    isRead: Boolean(row.isRead),
    createdAt: row.createdAt,
  };
}

/**
 * Best-effort notification writer so secondary notification failures never
 * roll back core order/delivery transactions.
 */
async function createNotification({ userId, type, title, message }) {
  if (!userId) return null;
  try {
    const row = await prisma.notification.create({
      data: {
        userId,
        type: String(type || 'GENERAL').slice(0, 60),
        title: String(title || 'Update').slice(0, 180),
        message: String(message || '').slice(0, 500),
      },
    });
    return toPublicNotification(row);
  } catch (err) {
    console.error('[notification] failed to create notification:', err.message);
    return null;
  }
}

async function createManyNotifications(items = []) {
  const valid = items.filter((item) => item && item.userId);
  if (valid.length === 0) return [];
  return Promise.all(valid.map((item) => createNotification(item)));
}

async function listMyNotifications(userId, { limit = 30 } = {}) {
  const take = Math.min(Math.max(1, Number(limit) || 30), 100);
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }],
      take,
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    notifications: rows.map(toPublicNotification),
    unreadCount,
  };
}

async function markAsRead(userId, notificationId) {
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw ApiError.notFound('Notification not found');
  }
  if (existing.userId !== userId) {
    throw ApiError.forbidden('You do not have permission to update this notification');
  }
  const updated = await prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
  return toPublicNotification(updated);
}

async function markAllAsRead(userId) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
}

module.exports = {
  createNotification,
  createManyNotifications,
  listMyNotifications,
  markAsRead,
  markAllAsRead,
};
