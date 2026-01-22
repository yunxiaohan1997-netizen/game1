# CodeQuest 部署指南

## Railway 部署（推荐）

### 1. 准备工作

确保你有：
- [Railway](https://railway.app) 账号
- PostgreSQL 数据库（Railway可以自动创建）
- Anthropic API Key

### 2. 项目结构

确保你的项目根目录包含以下文件：
```
your-project/
├── backend/                 # 后端代码目录
│   ├── src/
│   ├── prisma/
│   ├── package.json
│   └── ...
├── package.json            # 根目录package.json
├── railway.json            # Railway配置
├── nixpacks.toml          # 构建配置
├── Procfile               # 进程配置
└── start.sh               # 启动脚本
```

### 3. Railway 部署步骤

#### 方式一：通过 Railway CLI

```bash
# 安装 Railway CLI
npm install -g @railway/cli

# 登录
railway login

# 初始化项目
railway init

# 添加 PostgreSQL
railway add

# 设置环境变量
railway variables set ANTHROPIC_API_KEY=sk-ant-your-key-here
railway variables set JWT_SECRET=your-super-secret-key-change-this
railway variables set NODE_ENV=production

# 部署
railway up
```

#### 方式二：通过 Railway 网页

1. 访问 https://railway.app/new
2. 选择 "Deploy from GitHub repo" 或 "Empty Project"
3. 如果选择 GitHub，连接你的仓库
4. 添加 PostgreSQL 数据库：
   - 点击 "+ New" → "Database" → "Add PostgreSQL"
5. 设置环境变量（Variables 标签页）：
   ```
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   ANTHROPIC_API_KEY=sk-ant-your-key-here
   JWT_SECRET=your-random-secret-key
   JWT_REFRESH_SECRET=your-refresh-secret-key
   NODE_ENV=production
   PORT=3000
   FRONTEND_URL=https://your-frontend-url.com
   ```
6. Railway会自动检测并部署

### 4. 验证部署

部署完成后，Railway会给你一个URL，比如：
```
https://your-app.railway.app
```

测试健康检查：
```bash
curl https://your-app.railway.app/health
```

应该返回：
```json
{
  "status": "ok",
  "timestamp": "...",
  "uptime": ...
}
```

---

## Render 部署

### 1. 创建 render.yaml

在项目根目录创建 `render.yaml`：

```yaml
services:
  - type: web
    name: codequest-backend
    env: node
    buildCommand: cd backend && npm install && npx prisma generate
    startCommand: cd backend && npx prisma migrate deploy && node src/server.js
    envVars:
      - key: NODE_ENV
        value: production
      - key: DATABASE_URL
        fromDatabase:
          name: codequest-db
          property: connectionString
      - key: ANTHROPIC_API_KEY
        sync: false
      - key: JWT_SECRET
        generateValue: true
      - key: JWT_REFRESH_SECRET
        generateValue: true

databases:
  - name: codequest-db
    plan: free
```

### 2. 部署步骤

1. 访问 https://render.com
2. 点击 "New +" → "Blueprint"
3. 连接你的 GitHub 仓库
4. Render 会自动读取 render.yaml 并部署

---

## Heroku 部署

### 1. 安装 Heroku CLI

```bash
brew install heroku/brew/heroku
```

### 2. 部署步骤

```bash
# 登录
heroku login

# 创建应用
heroku create codequest-backend

# 添加 PostgreSQL
heroku addons:create heroku-postgresql:mini

# 设置环境变量
heroku config:set ANTHROPIC_API_KEY=sk-ant-your-key
heroku config:set JWT_SECRET=your-secret-key
heroku config:set NODE_ENV=production

# 部署
git push heroku main

# 运行数据库迁移
heroku run cd backend && npx prisma migrate deploy

# 打开应用
heroku open
```

---

## Vercel 部署（适合 Serverless）

**注意**：Vercel 主要用于前端，但可以通过 API Routes 部署后端。

### vercel.json

```json
{
  "version": 2,
  "builds": [
    {
      "src": "backend/src/server.js",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "backend/src/server.js"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  }
}
```

**限制**：
- 不适合需要持续运行的服务
- 每个请求都是独立的
- 不推荐用于这个项目（因为需要 WebSocket 和持久连接）

---

## DigitalOcean App Platform

### 1. app.yaml

```yaml
name: codequest
services:
- name: backend
  github:
    repo: your-username/codequest
    branch: main
    deploy_on_push: true
  source_dir: /backend
  build_command: npm install && npx prisma generate
  run_command: npx prisma migrate deploy && node src/server.js
  environment_slug: node-js
  instance_count: 1
  instance_size_slug: basic-xxs
  envs:
  - key: DATABASE_URL
    value: ${db.DATABASE_URL}
  - key: ANTHROPIC_API_KEY
    value: your-api-key
    type: SECRET
  - key: JWT_SECRET
    type: SECRET
    value: your-jwt-secret

databases:
- name: db
  engine: PG
  production: false
```

---

## Docker 部署（任意平台）

### docker-compose.yml

```yaml
version: '3.8'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@db:5432/codequest
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
      - JWT_SECRET=${JWT_SECRET}
    depends_on:
      - db

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=codequest
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

volumes:
  postgres_data:
```

### backend/Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Generate Prisma Client
RUN npx prisma generate

# Expose port
EXPOSE 3000

# Run migrations and start
CMD npx prisma migrate deploy && node src/server.js
```

部署：
```bash
docker-compose up -d
```

---

## 环境变量清单

部署时需要设置这些环境变量：

### 必需的：
```
DATABASE_URL=postgresql://user:pass@host:5432/dbname
ANTHROPIC_API_KEY=sk-ant-your-key-here
JWT_SECRET=your-super-secret-key
JWT_REFRESH_SECRET=your-refresh-secret-key
NODE_ENV=production
```

### 可选的：
```
PORT=3000
FRONTEND_URL=https://your-frontend.com
API_VERSION=v1
REDIS_URL=redis://localhost:6379
SENTRY_DSN=https://your-sentry-dsn
```

---

## 数据库迁移

首次部署后，需要运行数据库迁移：

```bash
# Railway
railway run npx prisma migrate deploy

# Heroku
heroku run cd backend && npx prisma migrate deploy

# 或直接在服务器上
cd backend && npx prisma migrate deploy
```

---

## 故障排查

### 问题：构建失败

检查：
1. Node.js 版本是否正确（≥18.0.0）
2. package.json 是否存在
3. 构建命令是否正确

### 问题：数据库连接失败

检查：
1. DATABASE_URL 环境变量是否正确
2. 数据库是否在运行
3. 网络访问是否正常

### 问题：API 请求 401

检查：
1. JWT_SECRET 是否设置
2. Token 是否过期
3. 认证头格式是否正确

### 问题：AI 功能不工作

检查：
1. ANTHROPIC_API_KEY 是否有效
2. API 配额是否用完
3. 网络是否可以访问 Anthropic API

---

## 监控和日志

### Railway
```bash
railway logs
```

### Heroku
```bash
heroku logs --tail
```

### 健康检查端点
```bash
curl https://your-app.com/health
```

---

## 域名配置

### Railway
1. 进入项目 Settings
2. 添加自定义域名
3. 配置 CNAME 记录指向 Railway

### Heroku
```bash
heroku domains:add your-domain.com
```

---

## 性能优化建议

1. **启用 HTTP/2**
2. **使用 CDN**（如 Cloudflare）
3. **配置 Redis 缓存**
4. **数据库连接池**（Prisma 自动处理）
5. **监控工具**（Sentry, DataDog）

---

## 成本估算

### Railway（推荐新手）
- Hobby Plan: $5/月
- 包含 500小时运行时间
- PostgreSQL 免费

### Render
- Free tier: $0（有限制）
- Starter: $7/月

### Heroku
- Eco: $5/月
- PostgreSQL: $5/月

---

## 快速开始（Railway）

最快的部署方式：

```bash
# 1. 安装 CLI
npm i -g @railway/cli

# 2. 登录
railway login

# 3. 初始化
railway init

# 4. 添加数据库
railway add

# 5. 一键部署
railway up
```

完成！🎉
