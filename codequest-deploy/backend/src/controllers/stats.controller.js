const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient();

const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get various stats in parallel
    const [
      profile,
      totalCourses,
      completedLessons,
      inProgressLessons,
      totalProjects,
      recentActivity
    ] = await Promise.all([
      prisma.userProfile.findUnique({ where: { userId } }),
      prisma.course.count({ where: { isPublished: true } }),
      prisma.userProgress.count({
        where: { userId, status: 'COMPLETED' }
      }),
      prisma.userProgress.count({
        where: { userId, status: 'IN_PROGRESS' }
      }),
      prisma.project.count({ where: { userId } }),
      prisma.userProgress.findMany({
        where: { userId },
        include: {
          lesson: {
            select: {
              id: true,
              title: true,
              course: {
                select: {
                  title: true
                }
              }
            }
          }
        },
        orderBy: { startedAt: 'desc' },
        take: 5
      })
    ]);

    const stats = {
      user: {
        totalXp: profile?.totalXp || 0,
        currentLevel: profile?.currentLevel || 1,
        streakDays: profile?.streakDays || 0,
        lastActive: profile?.lastActiveDate
      },
      learning: {
        totalCourses,
        completedLessons,
        inProgressLessons,
        completionRate: totalCourses > 0 
          ? Math.round((completedLessons / totalCourses) * 100) 
          : 0
      },
      projects: {
        total: totalProjects
      },
      recentActivity
    };

    res.json({
      success: true,
      data: { stats }
    });
  } catch (error) {
    logger.error('Get dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard stats'
    });
  }
};

const getLeaderboard = async (req, res) => {
  try {
    const { timeframe = 'all', limit = 50 } = req.query;

    const leaderboard = await prisma.userProfile.findMany({
      take: parseInt(limit),
      orderBy: { totalXp: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true
          }
        }
      }
    });

    const leaderboardWithRank = leaderboard.map((entry, index) => ({
      rank: index + 1,
      user: entry.user,
      totalXp: entry.totalXp,
      currentLevel: entry.currentLevel,
      streakDays: entry.streakDays
    }));

    res.json({
      success: true,
      data: {
        leaderboard: leaderboardWithRank,
        total: leaderboard.length
      }
    });
  } catch (error) {
    logger.error('Get leaderboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch leaderboard'
    });
  }
};

const getUserActivity = async (req, res) => {
  try {
    const userId = req.user.id;
    const { days = 30 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get submissions in date range
    const submissions = await prisma.userSubmission.findMany({
      where: {
        userId,
        submittedAt: { gte: startDate }
      },
      orderBy: { submittedAt: 'asc' }
    });

    // Group by date
    const activityByDate = submissions.reduce((acc, submission) => {
      const date = submission.submittedAt.toISOString().split('T')[0];
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {});

    // Fill in missing dates with 0
    const activity = [];
    for (let i = 0; i < parseInt(days); i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      activity.push({
        date: dateStr,
        count: activityByDate[dateStr] || 0
      });
    }

    activity.reverse();

    res.json({
      success: true,
      data: {
        activity,
        totalSubmissions: submissions.length
      }
    });
  } catch (error) {
    logger.error('Get activity error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch activity'
    });
  }
};

module.exports = {
  getDashboardStats,
  getLeaderboard,
  getUserActivity
};
