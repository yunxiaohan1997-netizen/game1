const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient();

const getAllCourses = async (req, res) => {
  try {
    const { difficulty, published } = req.query;
    const userId = req.user?.id;

    const where = {
      ...(difficulty && { difficulty: difficulty.toUpperCase() }),
      ...(published !== undefined && { isPublished: published === 'true' })
    };

    const courses = await prisma.course.findMany({
      where,
      include: {
        lessons: {
          select: {
            id: true,
            title: true,
            estimatedMinutes: true,
            xpReward: true
          },
          orderBy: { orderIndex: 'asc' }
        },
        ...(userId && {
          lessons: {
            include: {
              progress: {
                where: { userId },
                select: {
                  status: true,
                  completionPercentage: true
                }
              }
            }
          }
        })
      },
      orderBy: { orderIndex: 'asc' }
    });

    // Calculate course progress if user is logged in
    const coursesWithProgress = courses.map(course => {
      if (!userId) return course;

      const completedLessons = course.lessons.filter(
        lesson => lesson.progress?.[0]?.status === 'COMPLETED'
      ).length;

      const totalLessons = course.lessons.length;
      const courseProgress = totalLessons > 0 
        ? (completedLessons / totalLessons) * 100 
        : 0;

      return {
        ...course,
        progress: {
          completedLessons,
          totalLessons,
          percentage: Math.round(courseProgress)
        }
      };
    });

    res.json({
      success: true,
      data: {
        courses: coursesWithProgress,
        total: courses.length
      }
    });
  } catch (error) {
    logger.error('Get courses error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch courses'
    });
  }
};

const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        lessons: {
          include: {
            ...(userId && {
              progress: {
                where: { userId },
                select: {
                  status: true,
                  completionPercentage: true,
                  currentStepIndex: true
                }
              }
            })
          },
          orderBy: { orderIndex: 'asc' }
        }
      }
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found'
      });
    }

    res.json({
      success: true,
      data: { course }
    });
  } catch (error) {
    logger.error('Get course error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch course'
    });
  }
};

const getCourseLessons = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const lessons = await prisma.lesson.findMany({
      where: { courseId: id },
      include: {
        ...(userId && {
          progress: {
            where: { userId },
            select: {
              status: true,
              completionPercentage: true,
              currentStepIndex: true,
              timeSpentMinutes: true
            }
          }
        }),
        steps: {
          select: {
            id: true,
            type: true,
            orderIndex: true
          },
          orderBy: { orderIndex: 'asc' }
        }
      },
      orderBy: { orderIndex: 'asc' }
    });

    res.json({
      success: true,
      data: {
        lessons,
        total: lessons.length
      }
    });
  } catch (error) {
    logger.error('Get lessons error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lessons'
    });
  }
};

module.exports = {
  getAllCourses,
  getCourseById,
  getCourseLessons
};
