const express = require('express');
const router = express.Router();
const projectController = require('../controllers/project.controller');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

// Public routes
router.get('/share/:token', projectController.getSharedProject);

// Protected routes
router.use(authMiddleware);
router.get('/', projectController.getUserProjects);
router.post('/', projectController.createProject);
router.get('/:id', projectController.getProjectById);
router.put('/:id', projectController.updateProject);
router.delete('/:id', projectController.deleteProject);
router.post('/:id/like', projectController.likeProject);

module.exports = router;
