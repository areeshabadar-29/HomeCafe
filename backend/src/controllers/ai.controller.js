const asyncHandler = require('express-async-handler');
const aiService = require('../services/ai.service');
const { sendSuccess } = require('../utils/ApiResponse');

const parseDish = asyncHandler(async (req, res) => {
  const result = await aiService.parseDishFromTranscript(req.user.id, req.body);
  sendSuccess(res, 200, 'Dish preview parsed — review and tap Save', result);
});

const parseCommand = asyncHandler(async (req, res) => {
  const result = await aiService.parseCommandFromTranscript(req.user.id, req.body);
  sendSuccess(res, 200, 'Command recognized — confirm before executing', result);
});

module.exports = {
  parseDish,
  parseCommand,
};
