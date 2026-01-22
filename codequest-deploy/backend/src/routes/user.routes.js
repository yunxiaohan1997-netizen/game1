const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/:id', userController.getUserById);
router.get('/:id/profile', userController.getUserProfile);
router.put('/:id/profile', userController.updateUserProfile);
router.get('/:id/stats', userController.getUserStats);
router.get('/:id/achievements', userController.getUserAchievements);
router.get('/:id/progress', userController.getUserProgress);

module.exports = router;
