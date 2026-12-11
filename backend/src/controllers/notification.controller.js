const asyncHandler = require('express-async-handler');
const notificationService = require('../services/notification.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listMyNotifications(req.user.id, {
    limit: req.query?.limit,
  });
  sendSuccess(res, 200, 'Notifications', result);
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(
    req.user.id,
    req.params.notificationId
  );
  sendSuccess(res, 200, 'Notification marked read', { notification });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await notificationService.markAllAsRead(req.user.id);
  sendSuccess(res, 200, 'All notifications marked read');
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
};
