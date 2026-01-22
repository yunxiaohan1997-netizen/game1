const express = require('express');
const router = express.Router();
const courseController = require('../controllers/course.controller');
const { authMiddleware, optionalAuth } = require('../middleware/auth');

// Public routes
router.get('/', optionalAuth, courseController.getAllCourses);
router.get('/:id', optionalAuth, courseController.getCourseById);
router.get('/:id/lessons', optionalAuth, courseController.getCourseLessons);

// Protected routes (admin only - would need admin middleware)
// router.post('/', authMiddleware, adminMiddleware, courseController.createCourse);
// router.put('/:id', authMiddleware, adminMiddleware, courseController.updateCourse);
// router.delete('/:id', authMiddleware, adminMiddleware, courseController.deleteCourse);

module.exports = router;
