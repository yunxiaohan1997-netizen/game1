const express = require('express');
const router = express.Router();
const lessonController = require('../controllers/lesson.controller');
const { authMiddleware } = require('../middleware/auth');

// All lesson routes require authentication
router.use(authMiddleware);

// Lesson routes
router.get('/:id', lessonController.getLessonById);
router.post('/:id/start', lessonController.startLesson);
router.get('/:id/progress', lessonController.getLessonProgress);
router.put('/:id/progress', lessonController.updateLessonProgress);

// Step routes
router.get('/steps/:stepId', lessonController.getStep);
router.post('/steps/:stepId/submit', lessonController.submitStep);
router.get('/steps/:stepId/hint', lessonController.getHint);

module.exports = router;
