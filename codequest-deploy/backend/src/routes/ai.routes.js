const express = require('express');
const router = express.Router();
const aiController = require('../controllers/ai.controller');
const { authMiddleware } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimiter');

// All AI routes require authentication and have strict rate limiting
router.use(authMiddleware);
router.use(aiLimiter);

router.post('/chat', aiController.chat);
router.post('/generate-code', aiController.generateCode);
router.post('/review-code', aiController.reviewCode);
router.post('/get-feedback', aiController.getFeedback);

module.exports = router;
