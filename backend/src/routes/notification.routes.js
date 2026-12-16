const express = require('express');
const { z } = require('zod');
const notificationController = require('../controllers/notification.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');

const router = express.Router();

const notificationIdParamSchema = z.object({
  params: z.object({ notificationId: z.string().uuid('Invalid notification id') }),
});

router.use(authenticate);

router.get('/', notificationController.listNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch(
  '/:notificationId/read',
  validate(notificationIdParamSchema),
  notificationController.markAsRead
);

module.exports = router;
