const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient();

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    // Only allow users to view their own profile or make this public
    if (req.user.id !== id) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        subscriptionTier: true,
        createdAt: true,
        profile: true
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });
  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user'
    });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const { id } = req.params;

    const profile = await prisma.userProfile.findUnique({
      where: { userId: id },
      include: {
        user: {
          select: {
            username: true,
            email: true,
            avatarUrl: true,
            createdAt: true
          }
        }
      }
    });

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found'
      });
    }

    res.json({
      success: true,
      data: { profile }
    });
  } catch (error) {
    logger.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile'
    });
  }
};

const updateUserProfile = async (req, res) => {
  try {
    const { id } = req.params;

    if (req.user.id !== id) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const { displayName, bio, preferences } = req.body;

    const profile = await prisma.userProfile.update({
      where: { userId: id },
      data: {
        ...(displayName && { displayName }),
        ...(bio !== undefined && { bio }),
        ...(preferences && { preferences })
      }
    });

    res.json({
      success: true,
      message: 'Profile updated',
      data: { profile }
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

const getUserStats = async (req, res) => {
  try {
    const { id } = req.params;

    const [profile, completedLessons, totalSubmissions, projects] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId: id } }),
      prisma.userProgress.count({
        where: { userId: id, status: 'COMPLETED' }
      }),
      prisma.userSubmission.count({ where: { userId: id } }),
      prisma.project.count({ where: { userId: id } })
    ]);

    const stats = {
      totalXp: profile?.totalXp || 0,
      currentLevel: profile?.currentLevel || 1,
      streakDays: profile?.streakDays || 0,
      completedLessons,
      totalSubmissions,
      projectsCreated: projects,
      lastActive: profile?.lastActiveDate
    };

    res.json({
      success: true,
      data: { stats }
    });
  } catch (error) {
    logger.error('Get stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch stats'
    });
  }
};

const getUserAchievements = async (req, res) => {
  try {
    const { id } = req.params;

    const achievements = await prisma.userAchievement.findMany({
      where: { userId: id },
      include: {
        achievement: true
      },
      orderBy: { unlockedAt: 'desc' }
    });

    res.json({
      success: true,
      data: {
        achievements,
        total: achievements.length
      }
    });
  } catch (error) {
    logger.error('Get achievements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch achievements'
    });
  }
};

const getUserProgress = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.query;

    const where = {
      userId: id,
      ...(status && { status: status.toUpperCase() })
    };

    const progress = await prisma.userProgress.findMany({
      where,
      include: {
        lesson: {
          include: {
            course: {
              select: {
                id: true,
                title: true,
                slug: true
              }
            }
          }
        }
      },
      orderBy: { startedAt: 'desc' }
    });

    res.json({
      success: true,
      data: {
        progress,
        total: progress.length
      }
    });
  } catch (error) {
    logger.error('Get progress error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch progress'
    });
  }
};

module.exports = {
  getUserById,
  getUserProfile,
  updateUserProfile,
  getUserStats,
  getUserAchievements,
  getUserProgress
};
