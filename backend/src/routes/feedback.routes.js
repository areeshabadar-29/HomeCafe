const express = require('express');
const feedbackController = require('../controllers/feedback.controller');
const authenticate = require('../middleware/authenticate');
const validate = require('../middleware/validate');
const { createFeedbackSchema } = require('../validators/feedback.validator');

const router = express.Router();

router.get('/', feedbackController.listFeedback);
router.post('/', authenticate, validate(createFeedbackSchema), feedbackController.createFeedback);

module.exports = router;
