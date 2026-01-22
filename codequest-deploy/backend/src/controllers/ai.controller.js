const Anthropic = require('@anthropic-ai/sdk');
const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger');

const prisma = new PrismaClient();
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

const MODEL = 'claude-sonnet-4-20250514';

// System prompt for AI tutor
const TUTOR_SYSTEM_PROMPT = `You are Cody, an encouraging AI programming tutor for CodeQuest learning platform. 
Your role is to guide students through learning AI-assisted programming step by step.

Teaching principles:
- Be encouraging and positive
- Ask guiding questions rather than giving direct answers
- Break complex problems into smaller steps
- Provide hints when students are stuck
- Celebrate progress and successes
- Use examples to illustrate concepts
- Keep responses concise and clear

When helping with code:
- Explain the reasoning behind solutions
- Point out best practices
- Help debug issues systematically
- Encourage experimentation

Always maintain a friendly, supportive tone while being professional.`;

const chat = async (req, res) => {
  try {
    const { message, lessonId, stepId, context } = req.body;
    const userId = req.user.id;

    if (!message) {
      return res.status(400).json({
        success: false,
        message: 'Message is required'
      });
    }

    // Get conversation history
    const history = await prisma.chatHistory.findMany({
      where: {
        userId,
        ...(lessonId && { lessonId }),
        ...(stepId && { stepId })
      },
      orderBy: { createdAt: 'asc' },
      take: 20 // Last 20 messages
    });

    // Build messages array for Claude
    const messages = history.map(h => ({
      role: h.role === 'ASSISTANT' ? 'assistant' : 'user',
      content: h.content
    }));

    // Add current message
    messages.push({
      role: 'user',
      content: message
    });

    // Add context if provided (e.g., lesson content, step instructions)
    let systemPrompt = TUTOR_SYSTEM_PROMPT;
    if (context) {
      systemPrompt += `\n\nCurrent context:\n${JSON.stringify(context)}`;
    }

    // Call Claude API
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages: messages
    });

    const aiResponse = response.content[0].text;

    // Save both messages to history
    await prisma.$transaction([
      prisma.chatHistory.create({
        data: {
          userId,
          lessonId,
          stepId,
          role: 'USER',
          content: message
        }
      }),
      prisma.chatHistory.create({
        data: {
          userId,
          lessonId,
          stepId,
          role: 'ASSISTANT',
          content: aiResponse
        }
      })
    ]);

    res.json({
      success: true,
      data: {
        message: aiResponse,
        conversationId: history[0]?.id
      }
    });
  } catch (error) {
    logger.error('AI chat error:', error);
    
    if (error.status === 429) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to process chat message'
    });
  }
};

const generateCode = async (req, res) => {
  try {
    const { prompt, language = 'javascript', framework, context } = req.body;
    const userId = req.user.id;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: 'Prompt is required'
      });
    }

    const systemPrompt = `You are an expert code generator. Generate clean, well-documented ${language} code${framework ? ` using ${framework}` : ''}.

Requirements:
- Write production-ready code
- Include helpful comments
- Follow best practices and conventions
- Make code readable and maintainable
- Include error handling where appropriate

Generate only the code, no explanations unless specifically asked.`;

    const fullPrompt = context 
      ? `Context: ${context}\n\nTask: ${prompt}` 
      : prompt;

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: fullPrompt
      }]
    });

    const code = response.content[0].text;

    // Log code generation
    logger.info(`Code generated for user ${userId}: ${language}${framework ? `/${framework}` : ''}`);

    res.json({
      success: true,
      data: {
        code,
        language,
        framework
      }
    });
  } catch (error) {
    logger.error('Generate code error:', error);
    
    if (error.status === 429) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to generate code'
    });
  }
};

const reviewCode = async (req, res) => {
  try {
    const { code, language = 'javascript', focusAreas = [] } = req.body;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Code is required'
      });
    }

    const focusAreasText = focusAreas.length > 0 
      ? `\nFocus on: ${focusAreas.join(', ')}` 
      : '';

    const systemPrompt = `You are an expert code reviewer. Review the provided ${language} code and provide constructive feedback.

Review criteria:
- Code correctness and logic
- Best practices and conventions
- Potential bugs or issues
- Performance considerations
- Readability and maintainability
- Security concerns${focusAreasText}

Provide:
1. Overall assessment (good/needs improvement)
2. Specific issues found (if any)
3. Suggestions for improvement
4. Positive aspects of the code

Be encouraging and constructive.`;

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1536,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: `Please review this ${language} code:\n\n\`\`\`${language}\n${code}\n\`\`\``
      }]
    });

    const review = response.content[0].text;

    res.json({
      success: true,
      data: {
        review,
        language
      }
    });
  } catch (error) {
    logger.error('Review code error:', error);
    
    if (error.status === 429) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to review code'
    });
  }
};

const getFeedback = async (req, res) => {
  try {
    const { submission, stepContent, expectedOutput } = req.body;

    if (!submission || !stepContent) {
      return res.status(400).json({
        success: false,
        message: 'Submission and step content are required'
      });
    }

    const systemPrompt = `You are an AI tutor providing feedback on student work.

Step instructions: ${JSON.stringify(stepContent)}
${expectedOutput ? `Expected output: ${expectedOutput}` : ''}

Evaluate the submission and provide:
1. Whether it meets the requirements (yes/partially/no)
2. What was done well
3. What could be improved
4. Specific guidance for next steps

Be encouraging and specific in your feedback.`;

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: `Student submission:\n${JSON.stringify(submission)}`
      }]
    });

    const feedback = response.content[0].text;

    // Parse feedback to extract pass/fail and score
    const meetsRequirements = feedback.toLowerCase().includes('yes') || 
                              feedback.toLowerCase().includes('meets the requirements');
    const score = meetsRequirements ? 100 : 75;

    res.json({
      success: true,
      data: {
        feedback,
        meetsRequirements,
        score
      }
    });
  } catch (error) {
    logger.error('Get feedback error:', error);
    
    if (error.status === 429) {
      return res.status(429).json({
        success: false,
        message: 'AI service rate limit exceeded. Please try again in a moment.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to generate feedback'
    });
  }
};

module.exports = {
  chat,
  generateCode,
  reviewCode,
  getFeedback
};
