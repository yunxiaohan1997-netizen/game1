# CodeQuest Backend API

完整的后端系统，用于支持CodeQuest AI编程学习平台。

## 技术栈

- **Node.js** v18+
- **Express.js** - Web框架
- **PostgreSQL** - 主数据库
- **Prisma** - ORM
- **Redis** (可选) - 缓存
- **Anthropic Claude API** - AI功能

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 环境配置

复制 `.env.example` 到 `.env` 并配置:

```bash
cp .env.example .env
```

必需配置项:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/codequest"
JWT_SECRET="your-secret-key"
ANTHROPIC_API_KEY="sk-ant-your-key"
```

### 3. 数据库设置

```bash
# 生成Prisma Client
npm run prisma:generate

# 运行数据库迁移
npm run prisma:migrate

# (可选) 打开Prisma Studio查看数据
npm run prisma:studio
```

### 4. 启动服务器

```bash
# 开发模式 (热重载)
npm run dev

# 生产模式
npm start
```

服务器将在 `http://localhost:3000` 启动

## API 文档

### 基础URL

```
http://localhost:3000/api/v1
```

### 认证

所有需要认证的接口需要在请求头中包含JWT token:

```
Authorization: Bearer <your-jwt-token>
```

---

## API 接口

### 认证 `/auth`

#### 注册
```http
POST /auth/register
Content-Type: application/json

{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

响应:
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": { "id": "...", "username": "johndoe", "email": "..." },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

#### 登录
```http
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

#### 刷新Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJ..."
}
```

#### 获取当前用户信息
```http
GET /auth/me
Authorization: Bearer <token>
```

---

### 课程 `/courses`

#### 获取所有课程
```http
GET /courses
```

可选查询参数:
- `difficulty`: beginner, intermediate, advanced
- `published`: true, false

#### 获取单个课程
```http
GET /courses/:id
```

#### 获取课程的所有课节
```http
GET /courses/:id/lessons
```

---

### 学习 `/lessons`

#### 获取课节详情
```http
GET /lessons/:id
Authorization: Bearer <token>
```

#### 开始课节
```http
POST /lessons/:id/start
Authorization: Bearer <token>
```

#### 获取学习进度
```http
GET /lessons/:id/progress
Authorization: Bearer <token>
```

#### 更新学习进度
```http
PUT /lessons/:id/progress
Authorization: Bearer <token>
Content-Type: application/json

{
  "currentStepIndex": 3,
  "completionPercentage": 60,
  "timeSpentMinutes": 25
}
```

#### 提交步骤答案
```http
POST /lessons/steps/:stepId/submit
Authorization: Bearer <token>
Content-Type: application/json

{
  "content": {
    "code": "console.log('Hello World');",
    "answer": "..."
  }
}
```

---

### AI 交互 `/ai`

#### AI对话
```http
POST /ai/chat
Authorization: Bearer <token>
Content-Type: application/json

{
  "message": "How do I create a variable in JavaScript?",
  "lessonId": "...",
  "stepId": "...",
  "context": { "topic": "JavaScript basics" }
}
```

#### 生成代码
```http
POST /ai/generate-code
Authorization: Bearer <token>
Content-Type: application/json

{
  "prompt": "Create a function that reverses a string",
  "language": "javascript",
  "framework": null
}
```

#### 代码审查
```http
POST /ai/review-code
Authorization: Bearer <token>
Content-Type: application/json

{
  "code": "function reverse(str) { return str.split('').reverse().join(''); }",
  "language": "javascript",
  "focusAreas": ["performance", "readability"]
}
```

---

### 项目 `/projects`

#### 创建项目
```http
POST /projects
Authorization: Bearer <token>
Content-Type: application/json

{
  "title": "My First App",
  "description": "A simple calculator",
  "code": "<html>...</html>",
  "lessonId": "...",
  "isPublic": true
}
```

响应包含分享链接:
```json
{
  "success": true,
  "data": {
    "project": { "id": "...", "shareToken": "..." },
    "shareUrl": "https://codequest.com/share/abc123"
  }
}
```

#### 获取用户项目列表
```http
GET /projects
Authorization: Bearer <token>
```

#### 获取分享的项目 (无需认证)
```http
GET /projects/share/:token
```

---

### 统计 `/stats`

#### 获取仪表盘统计
```http
GET /stats/dashboard
Authorization: Bearer <token>
```

#### 获取排行榜
```http
GET /stats/leaderboard?limit=50
Authorization: Bearer <token>
```

#### 获取用户活动
```http
GET /stats/activity?days=30
Authorization: Bearer <token>
```

---

## 错误处理

所有API错误响应格式:

```json
{
  "success": false,
  "message": "Error description"
}
```

常见HTTP状态码:
- `200` - 成功
- `201` - 创建成功
- `400` - 请求错误
- `401` - 未认证
- `403` - 无权限
- `404` - 未找到
- `429` - 请求过多
- `500` - 服务器错误

---

## 数据库管理

### 创建新的迁移

```bash
npx prisma migrate dev --name add_new_feature
```

### 重置数据库

```bash
npx prisma migrate reset
```

### 生成测试数据

创建 `prisma/seed.js`:

```javascript
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  // Create test user
  const password = await bcrypt.hash('password123', 10);
  const user = await prisma.user.create({
    data: {
      username: 'testuser',
      email: 'test@example.com',
      passwordHash: password,
      profile: {
        create: {
          displayName: 'Test User',
          totalXp: 1000,
          currentLevel: 5
        }
      }
    }
  });

  // Create test course
  const course = await prisma.course.create({
    data: {
      title: 'JavaScript Basics',
      description: 'Learn JavaScript fundamentals',
      slug: 'javascript-basics',
      difficulty: 'BEGINNER',
      estimatedMinutes: 120,
      orderIndex: 1,
      isPublished: true,
      lessons: {
        create: [
          {
            title: 'Variables and Data Types',
            description: 'Learn about variables',
            content: { sections: [] },
            orderIndex: 1,
            xpReward: 50,
            estimatedMinutes: 30
          }
        ]
      }
    }
  });

  console.log('Seed data created:', { user, course });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

运行:
```bash
node prisma/seed.js
```

---

## 部署

### Docker部署

创建 `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "start"]
```

创建 `docker-compose.yml`:

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/codequest
      - JWT_SECRET=${JWT_SECRET}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
    depends_on:
      - db
      - redis

  db:
    image: postgres:15
    environment:
      - POSTGRES_DB=codequest
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

volumes:
  postgres_data:
```

启动:
```bash
docker-compose up -d
```

---

## 监控和日志

日志文件位置:
- `logs/error.log` - 错误日志
- `logs/combined.log` - 所有日志

查看实时日志:
```bash
tail -f logs/combined.log
```

---

## 测试

运行测试:
```bash
npm test
```

生成覆盖率报告:
```bash
npm test -- --coverage
```

---

## 性能优化建议

1. **数据库索引**: 已在Prisma schema中定义关键索引

2. **缓存策略**: 
   - 课程列表缓存1小时
   - 用户统计缓存5分钟
   - 使用Redis存储会话

3. **API限流**:
   - 普通接口: 60 req/min
   - AI接口: 20 req/min
   - 认证接口: 5 attempts/15min

4. **连接池**: Prisma自动管理连接池

---

## 安全检查清单

- [x] 密码使用bcrypt加密 (10 rounds)
- [x] JWT token有过期时间
- [x] API限流保护
- [x] 输入验证 (express-validator)
- [x] CORS配置
- [x] Helmet安全头
- [x] SQL注入保护 (Prisma ORM)
- [x] 环境变量管理
- [ ] HTTPS强制 (生产环境)
- [ ] 审计日志
- [ ] 定期安全更新

---

## 常见问题

**Q: 如何重置管理员密码?**

```bash
node scripts/reset-password.js admin@example.com
```

**Q: 数据库迁移失败怎么办?**

```bash
# 回滚到上一个迁移
npx prisma migrate resolve --rolled-back <migration-name>

# 重新运行
npm run prisma:migrate
```

**Q: AI请求超时?**

检查ANTHROPIC_API_KEY是否有效，并确认网络连接正常。

---

## 贡献指南

1. Fork项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启Pull Request

---

## 许可证

MIT License - 详见LICENSE文件

---

## 联系方式

- 项目主页: https://github.com/codequest/backend
- 问题反馈: https://github.com/codequest/backend/issues
- 邮件: support@codequest.com
