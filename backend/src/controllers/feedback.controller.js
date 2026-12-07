const asyncHandler = require('express-async-handler');
const feedbackService = require('../services/feedback.service');
const { sendSuccess } = require('../utils/ApiResponse');

const listFeedback = asyncHandler(async (req, res) => {
  const feedback = await feedbackService.listAppFeedback();
  sendSuccess(res, 200, 'App feedback', { feedback });
});

const createFeedback = asyncHandler(async (req, res) => {
  const entry = await feedbackService.createAppFeedback(req.user, req.body);
  sendSuccess(res, 201, 'Thank you for your feedback!', { feedback: entry });
});

const updateFeedbackStatus = asyncHandler(async (req, res) => {
  const entry = await feedbackService.updateFeedbackStatus(
    req.params.feedbackId,
    req.body.status
  );
  sendSuccess(res, 200, 'Feedback status updated', { feedback: entry });
});

module.exports = {
  listFeedback,
  createFeedback,
  updateFeedbackStatus,
};
