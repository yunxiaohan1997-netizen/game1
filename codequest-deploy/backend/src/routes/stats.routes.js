const express = require('express');
const router = express.Router();
const statsController = require('../controllers/stats.controller');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/dashboard', statsController.getDashboardStats);
router.get('/leaderboard', statsController.getLeaderboard);
router.get('/activity', statsController.getUserActivity);

module.exports = router;
