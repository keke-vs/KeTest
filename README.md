# KeTest - 自动化测试平台

> 用代码守护品质 — 一站式测试管理与AI辅助测试平台

## 项目简介

KeTest 是一个面向软件测试工程师的自动化测试平台，集成了测试用例管理、测试执行、报告分析和AI辅助测试等核心功能。通过DeepSeek AI能力，实现测试用例的智能生成、质量评审和持续优化。

## 核心功能

### 1. 测试项目管理
- 项目CRUD操作
- 项目维度的用例、执行、报告汇总

### 2. 测试用例管理
- 用例创建、编辑、删除
- 状态流转：草稿 → 启用 → 归档
- Excel批量导入/导出
- 分页查询支持

### 3. 测试执行引擎
- pytest脚本在线执行
- 执行状态实时追踪
- 执行结果结构化存储

### 4. 测试报告管理
- 支持JUnit XML格式上传
- 支持pytest JSON格式上传
- 报告详情查看与分析

### 5. AI辅助测试（核心亮点）
- **AI生成测试用例**：输入需求描述，自动生成结构化测试用例
- **AI评审测试用例**：多维度质量评审，识别问题用例
- **AI项目总结**：分析缺陷分布、覆盖度、执行趋势
- **迭代优化**：基于历史数据持续改进AI生成质量
- **稳定降级**：未配置外部 AI Key 时使用本地规则返回演示结果，避免 CI 和面试演示受外部服务影响

### 6. 数据可视化
- 通过率趋势图（ECharts）
- 测试结果分布饼图
- 统计概览面板

## 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (React)                      │
│  React 18 + TypeScript + Ant Design + ECharts           │
├─────────────────────────────────────────────────────────┤
│                    Backend (FastAPI)                      │
│  FastAPI + SQLAlchemy(async) + Pydantic                 │
├─────────────────────────────────────────────────────────┤
│                    Data Layer                            │
│  PostgreSQL 16 + Redis 7                                │
├─────────────────────────────────────────────────────────┤
│                    AI Service                            │
│  DeepSeek API (test case generation & review)           │
├─────────────────────────────────────────────────────────┤
│                    Testing Plugin                         │
│  ketest-pytest (auto-upload test reports)               │
└─────────────────────────────────────────────────────────┘
```

## 快速开始

### 环境要求
- Docker & Docker Compose
- Node.js 20+ (前端开发)
- Python 3.12+ (后端开发)

### 环境变量

```bash
cp .env.example .env
# 按需填写 SECRET_KEY 和 DEEPSEEK_API_KEY
```

`DEEPSEEK_API_KEY` 可为空；为空时系统会使用本地规则生成演示用例和评审结果，保证本地演示与 CI 稳定运行。

### 启动项目

```bash
# 克隆项目
git clone git@github.com:keke-vs/KeTest.git
cd KeTest

# 启动所有服务
docker-compose up -d

# 访问地址
# 前端: http://localhost:3007
# 后端API: http://localhost:8087
# API文档: http://localhost:8087/docs
```

### 本地开发

```bash
# 后端
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8087

# 前端
cd frontend
npm install
npm run dev -- --port 3007
```

## 测试与质量保障

```bash
# 默认只运行不依赖服务的单元测试
python -m pytest

# 后端服务启动后运行接口集成测试
$env:KETEST_TEST_BASE_URL="http://localhost:8087"
python -m pytest tests/test_api.py -m integration -o addopts="" -v --tb=short --strict-markers -ra

# 前端构建
cd frontend
npm run build
```

当前测试资产覆盖：

- 用户名、邮箱、密码边界值与等价类校验
- JUnit XML / pytest JSON 测试报告解析
- AI 生成、评审、总结的无密钥降级逻辑
- `ketest-pytest` 插件配置读取与 XML 构造
- 认证、项目、测试用例、AI 接口集成测试

### 默认配置

| 服务 | 端口 | 说明 |
|------|------|------|
| Frontend | 3007 | React前端应用 |
| Backend | 8087 | FastAPI后端服务 |
| PostgreSQL | 5432 | 数据库 |
| Redis | 6379 | 缓存 |

## API接口

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/me` - 获取当前用户

### 项目接口
- `GET /api/projects` - 项目列表
- `POST /api/projects` - 创建项目
- `GET /api/projects/{id}` - 项目详情
- `PUT /api/projects/{id}` - 更新项目
- `DELETE /api/projects/{id}` - 删除项目

### 测试用例接口
- `GET /api/test-cases` - 用例列表（支持分页）
- `POST /api/test-cases` - 创建用例
- `PUT /api/test-cases/{id}` - 更新用例
- `DELETE /api/test-cases/{id}` - 删除用例
- `GET /api/test-cases/export` - 导出Excel
- `POST /api/test-cases/import` - 导入Excel

### 测试执行接口
- `GET /api/test-runs` - 执行记录列表
- `POST /api/test-runs` - 创建执行
- `POST /api/test-runs/{id}/execute` - 执行测试

### 测试报告接口
- `POST /api/test-reports/upload` - 上传报告
- `GET /api/test-reports` - 报告列表
- `GET /api/test-reports/{id}` - 报告详情

### AI接口
- `POST /api/ai/generate` - AI生成用例
- `POST /api/ai/review` - AI评审用例
- `POST /api/ai/review-project/{id}` - 评审项目用例
- `POST /api/ai/summarize/{id}` - AI项目总结

## pytest插件使用

项目提供 `ketest-pytest` 插件，可自动上传测试报告到平台。

### 安装
```bash
pip install ketest-pytest
```

### 配置
```ini
# pytest.ini
[pytest]
ketest_url = http://localhost:8087
ketest_token = your_token
ketest_project_id = 1
```

或使用环境变量：
```bash
export KETEST_URL=http://localhost:8087
export KETEST_TOKEN=your_token
export KETEST_PROJECT_ID=1
```

### 运行
```bash
pytest --junitxml=report.xml
# 报告将自动上传到KeTest平台
```

## 项目结构

```
KeTest/
├── backend/                    # 后端服务
│   ├── app/
│   │   ├── main.py            # FastAPI入口
│   │   ├── config.py          # 配置管理
│   │   ├── database.py        # 数据库连接
│   │   ├── models/            # 数据模型
│   │   ├── routers/           # API路由
│   │   ├── schemas/           # Pydantic模型
│   │   ├── auth.py            # 认证逻辑
│   │   ├── ai_service.py      # AI服务
│   │   ├── executor.py        # 测试执行器
│   │   └── excel_generator.py # Excel生成器
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   # 前端应用
│   ├── src/
│   │   ├── App.tsx            # 路由配置
│   │   ├── api/               # API接口
│   │   ├── components/        # 公共组件
│   │   └── pages/             # 页面组件
│   ├── package.json
│   └── Dockerfile
├── ketest_pytest/              # pytest插件
│   └── src/ketest_pytest/
│       └── plugin.py
├── docker-compose.yml
└── README.md
```

## 测试技能展示

本项目展示了以下软件测试工程师核心技能：

### 1. 测试用例设计
- 等价类划分
- 边界值分析
- 场景法设计
- AI辅助用例生成

### 2. 测试自动化
- pytest框架使用
- 自定义pytest插件开发
- 测试脚本在线执行

### 3. 测试管理
- 用例生命周期管理
- 测试执行追踪
- 测试报告分析

### 4. 质量保障
- AI用例质量评审
- 缺陷分析与根因定位
- 覆盖度评估

### 5. 持续改进
- 基于执行数据的迭代优化
- AI生成质量持续提升
- 评审标准动态调整

### 6. 工程化质量保障
- GitHub Actions 区分单元测试与接口集成测试
- Docker Compose 一键启动完整测试环境
- 敏感配置通过环境变量注入，仓库不保存真实密钥
- 在线脚本执行增加超时与临时目录隔离

更多求职讲解要点见 [docs/portfolio_review.md](docs/portfolio_review.md)。

## 后续规划

- [ ] 添加测试计划功能
- [ ] 支持更多测试框架（JUnit、TestNG）
- [ ] 集成CI/CD流水线
- [ ] 添加缺陷管理模块
- [ ] 支持多环境测试执行
- [ ] 添加权限管理与团队协作

## 许可证

MIT License
