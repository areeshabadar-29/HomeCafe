import client from './client';

async function listNotifications(limit = 30) {
  const { data } = await client.get('/notifications', { params: { limit } });
  return data.data; // { notifications, unreadCount }
}

async function markAsRead(notificationId) {
  const { data } = await client.patch(`/notifications/${notificationId}/read`);
  return data.data.notification;
}

async function markAllAsRead() {
  await client.patch('/notifications/read-all');
}

export default {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
