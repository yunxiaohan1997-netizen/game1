const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const logger = require('../utils/logger');

const prisma = new PrismaClient();

const generateShareToken = () => {
  return crypto.randomBytes(16).toString('hex');
};

const getUserProjects = async (req, res) => {
  try {
    const userId = req.user.id;
    const { isPublic } = req.query;

    const where = {
      userId,
      ...(isPublic !== undefined && { isPublic: isPublic === 'true' })
    };

    const projects = await prisma.project.findMany({
      where,
      include: {
        lesson: {
          select: {
            id: true,
            title: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: {
        projects,
        total: projects.length
      }
    });
  } catch (error) {
    logger.error('Get projects error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch projects'
    });
  }
};

const createProject = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description, code, lessonId, isPublic = false } = req.body;

    if (!title || !code) {
      return res.status(400).json({
        success: false,
        message: 'Title and code are required'
      });
    }

    const shareToken = generateShareToken();

    const project = await prisma.project.create({
      data: {
        userId,
        title,
        description: description || '',
        code,
        lessonId,
        isPublic,
        shareToken
      },
      include: {
        lesson: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    logger.info(`Project created by user ${userId}: ${project.id}`);

    res.status(201).json({
      success: true,
      message: 'Project created',
      data: { 
        project,
        shareUrl: `${process.env.FRONTEND_URL}/share/${shareToken}`
      }
    });
  } catch (error) {
    logger.error('Create project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create project'
    });
  }
};

const getProjectById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            profile: {
              select: {
                displayName: true
              }
            }
          }
        },
        lesson: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    // Check if user owns the project or if it's public
    if (project.userId !== userId && !project.isPublic) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    res.json({
      success: true,
      data: { project }
    });
  } catch (error) {
    logger.error('Get project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch project'
    });
  }
};

const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { title, description, code, isPublic } = req.body;

    // Check ownership
    const existingProject = await prisma.project.findUnique({
      where: { id }
    });

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    if (existingProject.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const project = await prisma.project.update({
      where: { id },
      data: {
        ...(title && { title }),
        ...(description !== undefined && { description }),
        ...(code && { code }),
        ...(isPublic !== undefined && { isPublic })
      }
    });

    res.json({
      success: true,
      message: 'Project updated',
      data: { project }
    });
  } catch (error) {
    logger.error('Update project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update project'
    });
  }
};

const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const project = await prisma.project.findUnique({
      where: { id }
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    if (project.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    await prisma.project.delete({
      where: { id }
    });

    logger.info(`Project deleted: ${id}`);

    res.json({
      success: true,
      message: 'Project deleted'
    });
  } catch (error) {
    logger.error('Delete project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete project'
    });
  }
};

const getSharedProject = async (req, res) => {
  try {
    const { token } = req.params;

    const project = await prisma.project.findUnique({
      where: { shareToken: token },
      include: {
        user: {
          select: {
            username: true,
            profile: {
              select: {
                displayName: true
              }
            }
          }
        },
        lesson: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found'
      });
    }

    if (!project.isPublic) {
      return res.status(403).json({
        success: false,
        message: 'This project is not public'
      });
    }

    res.json({
      success: true,
      data: { project }
    });
  } catch (error) {
    logger.error('Get shared project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch project'
    });
  }
};

const likeProject = async (req, res) => {
  try {
    const { id } = req.params;

    const project = await prisma.project.update({
      where: { id },
      data: {
        likesCount: { increment: 1 }
      }
    });

    res.json({
      success: true,
      message: 'Project liked',
      data: {
        likesCount: project.likesCount
      }
    });
  } catch (error) {
    logger.error('Like project error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to like project'
    });
  }
};

module.exports = {
  getUserProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  getSharedProject,
  likeProject
};
