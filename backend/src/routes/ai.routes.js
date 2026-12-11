const express = require('express');
const rateLimit = require('express-rate-limit');
const aiController = require('../controllers/ai.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { ROLES } = require('../constants/roles');
const { voiceTranscriptSchema } = require('../validators/ai.validator');

const router = express.Router();

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user?.id || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many voice AI requests. Please wait a minute and try again.',
  },
});

router.use(authenticate, authorize(ROLES.CAFE_OWNER, ROLES.SUPER_ADMIN), aiRateLimiter);

router.post('/parse-dish', validate(voiceTranscriptSchema), aiController.parseDish);
router.post('/parse-command', validate(voiceTranscriptSchema), aiController.parseCommand);

module.exports = router;
