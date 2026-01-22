const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient();

const getLessonById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const lesson = await prisma.lesson.findUnique({
      where: { id },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true
          }
        },
        steps: {
          orderBy: { orderIndex: 'asc' }
        },
        progress: {
          where: { userId },
          take: 1
        }
      }
    });

    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: 'Lesson not found'
      });
    }

    res.json({
      success: true,
      data: { lesson }
    });
  } catch (error) {
    logger.error('Get lesson error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch lesson'
    });
  }
};

const startLesson = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check if lesson exists
    const lesson = await prisma.lesson.findUnique({
      where: { id },
      include: {
        steps: {
          select: { id: true },
          orderBy: { orderIndex: 'asc' }
        }
      }
    });

    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: 'Lesson not found'
      });
    }

    // Check if progress already exists
    let progress = await prisma.userProgress.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: id
        }
      }
    });

    // If not started, create progress
    if (!progress) {
      progress = await prisma.userProgress.create({
        data: {
          userId,
          lessonId: id,
          status: 'IN_PROGRESS',
          currentStepIndex: 0,
          startedAt: new Date()
        }
      });

      logger.info(`User ${userId} started lesson ${id}`);
    }

    res.json({
      success: true,
      message: 'Lesson started',
      data: { progress }
    });
  } catch (error) {
    logger.error('Start lesson error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start lesson'
    });
  }
};

const getLessonProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const progress = await prisma.userProgress.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: id
        }
      },
      include: {
        lesson: {
          include: {
            steps: {
              select: {
                id: true,
                type: true,
                orderIndex: true
              },
              orderBy: { orderIndex: 'asc' }
            }
          }
        }
      }
    });

    if (!progress) {
      return res.status(404).json({
        success: false,
        message: 'Progress not found. Start the lesson first.'
      });
    }

    res.json({
      success: true,
      data: { progress }
    });
  } catch (error) {
    logger.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch progress'
    });
  }
};

const updateLessonProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { currentStepIndex, completionPercentage, timeSpentMinutes } = req.body;

    const lesson = await prisma.lesson.findUnique({
      where: { id },
      include: {
        steps: true
      }
    });

    if (!lesson) {
      return res.status(404).json({
        success: false,
        message: 'Lesson not found'
      });
    }

    const totalSteps = lesson.steps.length;
    const isCompleted = currentStepIndex >= totalSteps - 1 && completionPercentage === 100;

    const updateData = {
      ...(currentStepIndex !== undefined && { currentStepIndex }),
      ...(completionPercentage !== undefined && { completionPercentage }),
      ...(timeSpentMinutes !== undefined && { timeSpentMinutes })
    };

    // If completing the lesson, award XP and update status
    if (isCompleted) {
      updateData.status = 'COMPLETED';
      updateData.completedAt = new Date();

      // Update user profile XP
      await prisma.userProfile.update({
        where: { userId },
        data: {
          totalXp: { increment: lesson.xpReward }
        }
      });

      logger.info(`User ${userId} completed lesson ${id}, earned ${lesson.xpReward} XP`);
    }

    const progress = await prisma.userProgress.update({
      where: {
        userId_lessonId: {
          userId,
          lessonId: id
        }
      },
      data: updateData
    });

    res.json({
      success: true,
      message: isCompleted ? 'Lesson completed!' : 'Progress updated',
      data: { 
        progress,
        ...(isCompleted && { xpEarned: lesson.xpReward })
      }
    });
  } catch (error) {
    logger.error('Update progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update progress'
    });
  }
};

const getStep = async (req, res) => {
  try {
    const { stepId } = req.params;

    const step = await prisma.step.findUnique({
      where: { id: stepId },
      include: {
        lesson: {
          select: {
            id: true,
            title: true,
            courseId: true
          }
        }
      }
    });

    if (!step) {
      return res.status(404).json({
        success: false,
        message: 'Step not found'
      });
    }

    res.json({
      success: true,
      data: { step }
    });
  } catch (error) {
    logger.error('Get step error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch step'
    });
  }
};

const submitStep = async (req, res) => {
  try {
    const { stepId } = req.params;
    const userId = req.user.id;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        message: 'Content is required'
      });
    }

    const step = await prisma.step.findUnique({
      where: { id: stepId },
      include: {
        lesson: true
      }
    });

    if (!step) {
      return res.status(404).json({
        success: false,
        message: 'Step not found'
      });
    }

    // Validate submission based on step type and rules
    let isCorrect = false;
    let score = 0;
    let feedback = null;

    // Basic validation (you'd expand this based on step.validationRules)
    if (step.type === 'QUIZ') {
      const correctAnswer = step.content.correctAnswer;
      isCorrect = content === correctAnswer;
      score = isCorrect ? 100 : 0;
      feedback = isCorrect 
        ? { message: 'Correct!', type: 'success' }
        : { message: 'Try again!', type: 'error', hint: step.hints?.[0] };
    } else if (step.type === 'CODE') {
      // For code steps, you might want to run tests or call AI for review
      isCorrect = true; // Assume correct for now
      score = 85;
      feedback = { message: 'Code submitted successfully', type: 'success' };
    } else {
      // For chat or challenge type
      isCorrect = true;
      score = 100;
    }

    // Save submission
    const submission = await prisma.userSubmission.create({
      data: {
        userId,
        stepId,
        content,
        isCorrect,
        score,
        aiFeedback: feedback
      }
    });

    // Update lesson progress
    const lessonProgress = await prisma.userProgress.findUnique({
      where: {
        userId_lessonId: {
          userId,
          lessonId: step.lessonId
        }
      }
    });

    if (lessonProgress && isCorrect) {
      const totalSteps = await prisma.step.count({
        where: { lessonId: step.lessonId }
      });

      const newStepIndex = Math.min(step.orderIndex + 1, totalSteps - 1);
      const newPercentage = ((newStepIndex + 1) / totalSteps) * 100;

      await prisma.userProgress.update({
        where: {
          userId_lessonId: {
            userId,
            lessonId: step.lessonId
          }
        },
        data: {
          currentStepIndex: newStepIndex,
          completionPercentage: newPercentage
        }
      });
    }

    res.json({
      success: true,
      message: 'Submission received',
      data: {
        submission,
        isCorrect,
        score,
        feedback
      }
    });
  } catch (error) {
    logger.error('Submit step error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit step'
    });
  }
};

const getHint = async (req, res) => {
  try {
    const { stepId } = req.params;

    const step = await prisma.step.findUnique({
      where: { id: stepId },
      select: {
        id: true,
        hints: true
      }
    });

    if (!step) {
      return res.status(404).json({
        success: false,
        message: 'Step not found'
      });
    }

    if (!step.hints || step.hints.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No hints available for this step'
      });
    }

    // Return first hint for now (could track which hints user has seen)
    const hint = Array.isArray(step.hints) ? step.hints[0] : step.hints;

    res.json({
      success: true,
      data: { hint }
    });
  } catch (error) {
    logger.error('Get hint error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch hint'
    });
  }
};

module.exports = {
  getLessonById,
  startLesson,
  getLessonProgress,
  updateLessonProgress,
  getStep,
  submitStep,
  getHint
};
