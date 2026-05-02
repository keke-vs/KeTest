# KeTest API文档

## 基础信息

- **Base URL**: `http://localhost:8087`
- **认证方式**: Bearer Token (JWT)
- **内容类型**: application/json

## 认证接口

### 1. 用户注册

**POST** `/api/auth/register`

**请求体**：
```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```

**响应**：
```json
{
  "id": 1,
  "username": "testuser",
  "email": "test@example.com"
}
```

**错误响应**：
- 400: Username or email already exists

### 2. 用户登录

**POST** `/api/auth/login`

**请求体**（form-data）：
```
username: string
password: string
```

**响应**：
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

**错误响应**：
- 401: Incorrect username or password

### 3. 获取当前用户

**GET** `/api/auth/me`

**请求头**：
```
Authorization: Bearer <token>
```

**响应**：
```json
{
  "id": 1,
  "username": "testuser",
  "email": "test@example.com"
}
```

## 项目接口

### 1. 获取项目列表

**GET** `/api/projects`

**响应**：
```json
[
  {
    "id": 1,
    "name": "测试项目",
    "description": "项目描述",
    "created_at": "2024-01-01T00:00:00",
    "updated_at": "2024-01-01T00:00:00"
  }
]
```

### 2. 创建项目

**POST** `/api/projects`

**请求体**：
```json
{
  "name": "string",
  "description": "string"
}
```

**响应**：
```json
{
  "id": 1,
  "name": "测试项目",
  "description": "项目描述",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": "2024-01-01T00:00:00"
}
```

### 3. 获取项目详情

**GET** `/api/projects/{project_id}`

**路径参数**：
- `project_id`: 项目ID

**响应**：
```json
{
  "id": 1,
  "name": "测试项目",
  "description": "项目描述",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": "2024-01-01T00:00:00"
}
```

### 4. 更新项目

**PUT** `/api/projects/{project_id}`

**请求体**：
```json
{
  "name": "string",
  "description": "string"
}
```

**响应**：
```json
{
  "id": 1,
  "name": "新项目名称",
  "description": "新项目描述",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": "2024-01-01T00:00:00"
}
```

### 5. 删除项目

**DELETE** `/api/projects/{project_id}`

**响应**：204 No Content

## 测试用例接口

### 1. 获取测试用例列表

**GET** `/api/test-cases`

**查询参数**：
- `project_id`: 项目ID（可选）
- `page`: 页码（默认1）
- `page_size`: 每页条数（默认20）

**响应**：
```json
{
  "items": [
    {
      "id": 1,
      "project_id": 1,
      "title": "登录测试",
      "description": "验证登录功能",
      "steps": "1. 输入用户名\n2. 输入密码\n3. 点击登录",
      "expected_result": "登录成功",
      "status": "draft",
      "script_path": "",
      "script_content": "",
      "created_at": "2024-01-01T00:00:00",
      "updated_at": "2024-01-01T00:00:00"
    }
  ],
  "total": 100,
  "page": 1,
  "page_size": 20
}
```

### 2. 创建测试用例

**POST** `/api/test-cases`

**请求体**：
```json
{
  "project_id": 1,
  "title": "string",
  "description": "string",
  "steps": "string",
  "expected_result": "string",
  "script_content": "string"
}
```

**响应**：
```json
{
  "id": 1,
  "project_id": 1,
  "title": "登录测试",
  "description": "验证登录功能",
  "steps": "1. 输入用户名\n2. 输入密码\n3. 点击登录",
  "expected_result": "登录成功",
  "status": "draft",
  "script_path": "",
  "script_content": "",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": "2024-01-01T00:00:00"
}
```

### 3. 更新测试用例

**PUT** `/api/test-cases/{case_id}`

**请求体**：
```json
{
  "title": "string",
  "description": "string",
  "steps": "string",
  "expected_result": "string",
  "status": "string"
}
```

**响应**：
```json
{
  "id": 1,
  "project_id": 1,
  "title": "更新后的标题",
  "description": "更新后的描述",
  "steps": "更新后的步骤",
  "expected_result": "更新后的预期结果",
  "status": "active",
  "script_path": "",
  "script_content": "",
  "created_at": "2024-01-01T00:00:00",
  "updated_at": "2024-01-01T00:00:00"
}
```

### 4. 删除测试用例

**DELETE** `/api/test-cases/{case_id}`

**响应**：204 No Content

### 5. 导出Excel

**GET** `/api/test-cases/export`

**查询参数**：
- `project_id`: 项目ID

**响应**：Excel文件（.xlsx）

### 6. 导入Excel

**POST** `/api/test-cases/import`

**请求体**（form-data）：
- `project_id`: 项目ID
- `file`: Excel文件

**响应**：
```json
{
  "imported": 10,
  "message": "成功导入 10 个测试用例"
}
```

## 测试执行接口

### 1. 获取执行记录列表

**GET** `/api/test-runs`

**查询参数**：
- `project_id`: 项目ID（可选）

**响应**：
```json
[
  {
    "id": 1,
    "project_id": 1,
    "status": "passed",
    "total": 10,
    "passed": 8,
    "failed": 1,
    "errors": 1,
    "summary": "Total: 10 | Passed: 8 | Failed: 1 | Errors: 1",
    "details": [],
    "started_at": "2024-01-01T00:00:00",
    "finished_at": "2024-01-01T00:01:00",
    "created_at": "2024-01-01T00:00:00"
  }
]
```

### 2. 创建执行记录

**POST** `/api/test-runs`

**请求体**：
```json
{
  "project_id": 1
}
```

**响应**：
```json
{
  "id": 1,
  "project_id": 1,
  "status": "pending",
  "total": 0,
  "passed": 0,
  "failed": 0,
  "errors": 0,
  "summary": "",
  "details": [],
  "started_at": null,
  "finished_at": null,
  "created_at": "2024-01-01T00:00:00"
}
```

### 3. 执行测试

**POST** `/api/test-runs/{run_id}/execute`

**响应**：
```json
{
  "id": 1,
  "project_id": 1,
  "status": "passed",
  "total": 10,
  "passed": 8,
  "failed": 1,
  "errors": 1,
  "summary": "Total: 10 | Passed: 8 | Failed: 1 | Errors: 1",
  "details": [
    {
      "test_case_id": 1,
      "title": "登录测试",
      "passed": 1,
      "failed": 0,
      "errors": 0,
      "total": 1,
      "output": "...",
      "returncode": 0
    }
  ],
  "started_at": "2024-01-01T00:00:00",
  "finished_at": "2024-01-01T00:01:00",
  "created_at": "2024-01-01T00:00:00"
}
```

## 测试报告接口

### 1. 上传测试报告

**POST** `/api/test-reports/upload`

**请求体**（form-data）：
- `project_id`: 项目ID
- `file`: JUnit XML或pytest JSON文件

**响应**：
```json
{
  "id": 1,
  "name": "pytest",
  "total": 10,
  "passed": 8,
  "failed": 1,
  "errors": 1,
  "skipped": 0,
  "duration": 30,
  "details": [],
  "raw_file": "report.xml",
  "created_at": "2024-01-01T00:00:00",
  "message": "报告已导入: 10 个测试, 8 通过, 1 失败"
}
```

### 2. 获取报告列表

**GET** `/api/test-reports`

**查询参数**：
- `project_id`: 项目ID

**响应**：
```json
[
  {
    "id": 1,
    "name": "pytest",
    "total": 10,
    "passed": 8,
    "failed": 1,
    "errors": 1,
    "skipped": 0,
    "duration": 30,
    "raw_file": "report.xml",
    "created_at": "2024-01-01T00:00:00"
  }
]
```

### 3. 获取报告详情

**GET** `/api/test-reports/{report_id}`

**响应**：
```json
{
  "id": 1,
  "project_id": 1,
  "name": "pytest",
  "total": 10,
  "passed": 8,
  "failed": 1,
  "errors": 1,
  "skipped": 0,
  "duration": 30,
  "details": [
    {
      "name": "test_login.py::test_valid_login",
      "result": "passed",
      "time": 0.5,
      "message": "",
      "log": ""
    }
  ],
  "raw_file": "report.xml",
  "created_at": "2024-01-01T00:00:00"
}
```

### 4. 删除报告

**DELETE** `/api/test-reports/{report_id}`

**响应**：
```json
{
  "message": "报告已删除"
}
```

## AI接口

### 1. AI生成测试用例

**POST** `/api/ai/generate`

**请求体**：
```json
{
  "requirement": "string"
}
```

**响应**：
```json
{
  "feature": "用户登录",
  "summary": "测试概述",
  "test_cases": [
    {
      "name": "用户登录-正向流程-正确账号密码",
      "test_type": "功能测试",
      "preconditions": "用户已注册",
      "steps": "1. 输入正确用户名\n2. 输入正确密码\n3. 点击登录",
      "expected_result": "登录成功，跳转到首页",
      "priority": "P0"
    }
  ]
}
```

### 2. AI评审测试用例

**POST** `/api/ai/review`

**请求体**：
```json
{
  "requirement": "string",
  "test_cases": [
    {
      "name": "string",
      "steps": "string",
      "expected_result": "string"
    }
  ]
}
```

**响应**：
```json
{
  "summary": "评审完成",
  "overall_score": 85,
  "tier_summary": {
    "ready": 5,
    "needs_revision": 3,
    "invalid": 1
  },
  "dimensions": [
    {
      "name": "需求覆盖度",
      "score": 80,
      "level": "良好",
      "comment": "评价说明",
      "suggestions": ["改进建议1", "改进建议2"]
    }
  ],
  "case_reviews": [],
  "duplicate_cases": [],
  "high_risk_modules": {
    "covered": [],
    "needs_review": [],
    "missing": []
  },
  "issues": [],
  "missing_scenarios": [],
  "improvements": []
}
```

### 3. AI项目总结

**POST** `/api/ai/summarize/{project_id}`

**响应**：
```json
{
  "summary": "项目测试总体评价",
  "quality_score": 75,
  "defect_analysis": {},
  "coverage_analysis": {},
  "execution_analysis": {},
  "ai_generation_optimization": {},
  "lessons_learned": [],
  "action_items": []
}
```

## 统计接口

### 1. 获取统计概览

**GET** `/api/stats/summary`

**响应**：
```json
{
  "total_runs": 10,
  "total_passed": 80,
  "total_failed": 10,
  "total_errors": 5,
  "total_tests": 95,
  "recent_runs": [
    {
      "id": 1,
      "status": "passed",
      "total": 10,
      "passed": 8,
      "failed": 1,
      "errors": 1,
      "created_at": "2024-01-01T00:00:00"
    }
  ]
}
```

## 错误响应格式

所有错误响应都遵循以下格式：

```json
{
  "detail": "错误信息"
}
```

**常见错误码**：
- 400: Bad Request - 请求参数错误
- 401: Unauthorized - 未认证
- 404: Not Found - 资源不存在
- 500: Internal Server Error - 服务器内部错误
