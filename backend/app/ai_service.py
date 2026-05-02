"""AI Service - calls DeepSeek API to generate and review test cases."""

import json
from typing import Any

import httpx

DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"
MODEL = "deepseek-chat"

SYSTEM_PROMPT = """你是一个专业的软件测试工程师。根据用户提供的需求描述，生成全面的测试用例。

请严格按照以下JSON格式返回测试用例列表（返回纯JSON，不要包含markdown代码块标记）：

{
  "feature": "功能名称",
  "summary": "测试概述",
  "test_cases": [
    {
      "name": "功能模块-测试场景-具体条件",
      "test_type": "功能测试",
      "preconditions": "前置条件描述",
      "steps": "1. 步骤一\\n2. 步骤二\\n3. 步骤三",
      "expected_result": "预期结果描述",
      "priority": "P0"
    }
  ]
}

测试用例设计原则：
1. 覆盖正向流程、负向流程、边界值
2. 用例名称格式："功能模块-测试场景-具体条件"
3. 优先级：P0(核心功能)、P1(重要功能)、P2(次要功能)
4. 每个需求至少生成6-12个测试用例
5. 步骤要具体、可操作
6. 预期结果要明确、可验证"""


async def generate_test_cases(requirement: str, api_key: str) -> dict[str, Any]:
    """Call DeepSeek API to generate test cases from a requirement description."""
    if not api_key:
        return _fallback_generated_cases(requirement)

    async with httpx.AsyncClient(timeout=60) as client:
        resp = await client.post(
            DEEPSEEK_API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": MODEL,
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": f"请为以下需求生成测试用例：\n\n{requirement}"},
                ],
                "temperature": 0.3,
                "max_tokens": 8192,
            },
        )

    if resp.status_code != 200:
        raise RuntimeError(f"API error {resp.status_code}: {resp.text}")

    data = resp.json()
    content = data["choices"][0]["message"]["content"]

    # Strip markdown code block if present
    content = content.strip()
    if content.startswith("```"):
        # Remove ```json ... ``` or ``` ... ```
        lines = content.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        content = "\n".join(lines)

    result = json.loads(content)

    # Ensure required fields
    if "test_cases" not in result:
        result["test_cases"] = []
    if "feature" not in result:
        result["feature"] = "未命名功能"

    return result


def _fallback_generated_cases(requirement: str) -> dict[str, Any]:
    """Deterministic demo mode used when no AI key is configured."""
    feature = (requirement.strip().splitlines()[0] if requirement.strip() else "未命名功能")[:40]
    return {
        "feature": feature,
        "summary": "未配置 DEEPSEEK_API_KEY，已使用本地规则生成演示测试用例。",
        "test_cases": [
            {
                "name": f"{feature}-正向流程-有效输入",
                "test_type": "功能测试",
                "preconditions": "用户具备访问该功能的权限，测试环境数据已准备。",
                "steps": "1. 打开目标功能页面\n2. 输入一组有效业务数据\n3. 提交请求\n4. 查看页面反馈和接口响应",
                "expected_result": "提交成功，页面展示成功提示，接口返回成功状态且关键字段正确。",
                "priority": "P0",
            },
            {
                "name": f"{feature}-异常流程-必填项为空",
                "test_type": "功能测试",
                "preconditions": "用户已登录并进入目标功能页面。",
                "steps": "1. 清空必填字段\n2. 提交请求\n3. 查看前端校验和接口响应",
                "expected_result": "系统阻止提交并提示必填项不能为空，后端不产生脏数据。",
                "priority": "P0",
            },
            {
                "name": f"{feature}-边界值-字段长度上下限",
                "test_type": "边界值测试",
                "preconditions": "已明确字段长度限制。",
                "steps": "1. 分别输入最小长度、最大长度、超出最大长度的数据\n2. 提交请求\n3. 检查响应和持久化结果",
                "expected_result": "边界内数据处理成功，越界数据被拒绝并返回明确错误信息。",
                "priority": "P1",
            },
            {
                "name": f"{feature}-安全场景-非法字符输入",
                "test_type": "安全测试",
                "preconditions": "用户已登录。",
                "steps": "1. 输入 SQL 注入和 XSS 特征字符串\n2. 提交请求\n3. 查看页面渲染、接口响应和日志",
                "expected_result": "系统安全过滤或转义非法输入，不执行脚本，不暴露异常堆栈。",
                "priority": "P1",
            },
        ],
    }


REVIEW_SYSTEM_PROMPT = """你是一个资深的软件测试评审专家，负责对 AI 生成的测试用例进行质量门禁评审。你的评审结果将决定用例能否直接落地执行。

请严格按照以下JSON格式返回评审结果（返回纯JSON，不要包含markdown代码块标记）：

{
  "summary": "总体评价（一句话概括）",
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
  "case_reviews": [
    {
      "name": "用例名称",
      "tier": "可直接落地",
      "issues": ["问题描述（空数组表示无问题）"],
      "suggestions": ["优化建议"]
    }
  ],
  "duplicate_cases": [
    {"cases": ["用例A", "用例B"], "note": "重复说明"}
  ],
  "high_risk_modules": {
    "covered": ["已覆盖的高危模块，如支付、订单、权限"],
    "needs_review": ["需加强审核的高危模块"],
    "missing": ["未覆盖的高危模块"]
  },
  "issues": [
    {
      "severity": "严重/一般/建议",
      "related_case": "相关的用例名称",
      "description": "问题描述",
      "suggestion": "改进建议"
    }
  ],
  "missing_scenarios": [
    "缺失场景1",
    "缺失场景2"
  ],
  "improvements": [
    "优化建议1",
    "优化建议2"
  ]
}

=== 核心评审规则 ===

一、用例分级（最重要的输出）
对每个用例进行三级分类：
1. "可直接落地" — 步骤清晰、预期明确、逻辑正确、覆盖完整，可直接执行
2. "待修改" — 用例方向正确但需细节优化补充，如步骤不够具体、预期结果不够明确
3. "错误无效" — 逻辑错误、边界覆盖明显不足、步骤与预期不匹配、实际不可执行

拒绝全盘接收，必须至少标记 15-30% 的用例为"待修改"或"错误无效"。

二、标准化校验
1. 重复检测：识别标题或步骤高度相似的重复用例
2. 格式规范性：步骤是否量化为数字编号、预期结果是否可验证（避免"应该正常"这种模糊表述）
3. 逻辑合理性：前置条件→操作步骤→预期结果的逻辑链是否自洽

三、高危模块标记
重点审核以下高危模块的用例：
- 支付相关：金额计算、支付状态流转、退款逻辑
- 订单相关：状态机、超时处理、库存扣减
- 权限相关：越权访问、角色权限、数据隔离
- 数据一致性：并发操作、事务回滚、同步延迟
标记这些模块的覆盖情况（已覆盖/需加强审核/未覆盖）

四、评审维度
1. 需求覆盖度 - 是否覆盖了正向、负向、边界场景
2. 用例质量 - 步骤是否清晰、预期结果是否可验证、是否有具体断言
3. 边界覆盖 - 边界值和异常场景覆盖
4. 描述规范性 - 命名和格式是否规范
5. 重复与冗余 - 是否存在重复或高度相似的用例

严重级别说明：严重(功能缺失或错误)、一般(覆盖不全/步骤模糊)、建议(优化项)"""


async def review_test_cases(
    test_cases: list[dict[str, Any]],
    requirement: str = "",
    api_key: str = "",
) -> dict[str, Any]:
    """Call DeepSeek API to review a set of test cases."""
    if not api_key:
        return _fallback_review(test_cases)

    cases_text = json.dumps(test_cases, ensure_ascii=False, indent=2)
    user_prompt = f"请评审以下测试用例：\n\n需求描述：{requirement}\n\n测试用例列表：\n{cases_text}"

    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            DEEPSEEK_API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": MODEL,
                "messages": [
                    {"role": "system", "content": REVIEW_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.3,
                "max_tokens": 8192,
            },
        )

    if resp.status_code != 200:
        raise RuntimeError(f"API error {resp.status_code}: {resp.text}")

    data = resp.json()
    content = data["choices"][0]["message"]["content"]

    # Strip markdown code block if present
    content = content.strip()
    if content.startswith("```"):
        lines = content.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        content = "\n".join(lines)

    result = json.loads(content)

    result.setdefault("summary", "评审完成")
    result.setdefault("overall_score", 0)
    result.setdefault("tier_summary", {"ready": 0, "needs_revision": 0, "invalid": 0})
    result.setdefault("dimensions", [])
    result.setdefault("case_reviews", [])
    result.setdefault("duplicate_cases", [])
    result.setdefault("high_risk_modules", {"covered": [], "needs_review": [], "missing": []})
    result.setdefault("issues", [])
    result.setdefault("missing_scenarios", [])
    result.setdefault("improvements", [])

    return result


def _fallback_review(test_cases: list[dict[str, Any]]) -> dict[str, Any]:
    case_reviews = []
    ready = 0
    needs_revision = 0
    invalid = 0

    for item in test_cases:
        name = item.get("name") or item.get("title") or "未命名用例"
        steps = item.get("steps", "")
        expected = item.get("expected_result", "")
        issues = []
        suggestions = []

        if not steps or "1." not in steps:
            issues.append("测试步骤不够结构化")
            suggestions.append("按数字编号补充可执行步骤")
        if not expected:
            issues.append("缺少明确预期结果")
            suggestions.append("补充可验证的断言或页面/接口结果")

        if not issues:
            tier = "可直接落地"
            ready += 1
        elif len(issues) == 1:
            tier = "待修改"
            needs_revision += 1
        else:
            tier = "错误无效"
            invalid += 1

        case_reviews.append({
            "name": name,
            "tier": tier,
            "issues": issues,
            "suggestions": suggestions,
        })

    total = len(test_cases) or 1
    score = int((ready / total) * 100)
    return {
        "summary": "未配置 DEEPSEEK_API_KEY，已使用本地规则完成基础评审。",
        "overall_score": score,
        "tier_summary": {
            "ready": ready,
            "needs_revision": needs_revision,
            "invalid": invalid,
        },
        "dimensions": [
            {
                "name": "可执行性",
                "score": score,
                "level": "良好" if score >= 80 else "需改进",
                "comment": "基于步骤结构化和预期结果完整性进行本地评审。",
                "suggestions": ["补充边界值、异常流程和安全场景断言"],
            }
        ],
        "case_reviews": case_reviews,
        "duplicate_cases": [],
        "high_risk_modules": {"covered": [], "needs_review": [], "missing": []},
        "issues": [],
        "missing_scenarios": [],
        "improvements": ["配置真实 AI Key 后可获得更完整的覆盖度和风险分析"],
    }


SUMMARY_SYSTEM_PROMPT = """你是一个资深的测试质量分析专家，负责对项目的完整测试数据进行总结分析，输出质量报告和迭代优化建议。

请严格按照以下JSON格式返回分析结果（返回纯JSON，不要包含markdown代码块标记）：

{
  "summary": "项目测试总体评价（一句话概括）",
  "quality_score": 75,
  "defect_analysis": {
    "total_defects": 10,
    "by_type": [
      {"type": "功能逻辑错误", "count": 4, "ratio": "40%", "examples": ["具体缺陷描述1", "具体缺陷描述2"]},
      {"type": "边界条件遗漏", "count": 3, "ratio": "30%", "examples": ["具体缺陷描述"]},
      {"type": "异常场景缺失", "count": 3, "ratio": "30%", "examples": ["具体缺陷描述"]}
    ],
    "root_causes": [
      "根本原因1（如：需求理解偏差）",
      "根本原因2（如：边界值分析不足）"
    ]
  },
  "coverage_analysis": {
    "overall_coverage": "良好/一般/不足",
    "positive_scenarios": "覆盖情况说明",
    "negative_scenarios": "覆盖情况说明",
    "boundary_scenarios": "覆盖情况说明",
    "risk_modules": [
      {"module": "支付模块", "coverage": "已覆盖/部分覆盖/未覆盖", "risk": "低/中/高", "suggestion": "改进建议"}
    ]
  },
  "execution_analysis": {
    "total_runs": 3,
    "total_cases": 50,
    "pass_rate": "80%",
    "trend": "持续上升/波动/下降",
    "flaky_cases": [
      {"name": "用例名称", "issue": "不稳定表现描述"}
    ]
  },
  "ai_generation_optimization": {
    "strengths": ["生成优势1", "生成优势2"],
    "weaknesses": ["生成不足1", "生成不足2"],
    "prompt_adjustments": [
      "对生成提示词的优化建议1（如：增加对XX场景的覆盖要求）",
      "对生成提示词的优化建议2"
    ],
    "review_criteria_adjustments": [
      "对评审标准的优化建议1",
      "对评审标准的优化建议2"
    ]
  },
  "lessons_learned": [
    "经验教训1（具体可执行的改进项）",
    "经验教训2"
  ],
  "action_items": [
    {"priority": "高/中/低", "item": "具体改进措施", "target": "AI生成/评审流程/用例设计"},
    {"priority": "高/中/低", "item": "具体改进措施", "target": "AI生成/评审流程/用例设计"}
  ]
}

=== 核心分析要求 ===

一、缺陷分析
1. 根据执行记录（pass/fail数据）和评审结果，识别缺陷类型及分布
2. 分析根本原因：是需求理解问题？边界遗漏？异常场景缺失？
3. 给出具体缺陷案例作为示例

二、覆盖度评估
1. 评估正/负向场景、边界值的覆盖完整性
2. 识别高危模块的覆盖风险
3. 对比项目特点给出覆盖度建议

三、AI迭代优化（最重要的输出）
1. 分析当前AI生成用例的优势和不足
2. 基于项目实践数据，给出AI生成提示词的调整建议
3. 基于评审实践中发现的问题，给出评审标准的优化建议
4. 目标是让下次AI生成和评审更准确、更贴合业务

四、可执行改进项
1. 给出高/中/低优先级的改进措施
2. 明确每项改进针对的是AI生成还是评审流程

注意：分析要基于具体数据，避免泛泛而谈。如果没有执行数据，基于用例和评审结果进行分析。"""


async def summarize_project(
    project_data: dict[str, Any],
    api_key: str = "",
) -> dict[str, Any]:
    """Call DeepSeek API to summarize project test results and generate optimization insights.

    ``project_data`` should contain: project info, test cases list, test runs list, review results.
    """
    if not api_key:
        total_cases = project_data.get("total_test_cases", 0)
        total_runs = project_data.get("total_test_runs", 0)
        return {
            "summary": "未配置 DEEPSEEK_API_KEY，已使用本地规则生成基础质量总结。",
            "quality_score": 70 if total_cases else 40,
            "defect_analysis": {"total_defects": 0, "by_type": [], "root_causes": []},
            "coverage_analysis": {
                "overall_coverage": "一般" if total_cases else "不足",
                "positive_scenarios": "需结合真实需求继续核对",
                "negative_scenarios": "建议补充异常和越权场景",
                "boundary_scenarios": "建议补充字段长度、空值和非法格式边界",
                "risk_modules": [],
            },
            "execution_analysis": {
                "total_runs": total_runs,
                "total_cases": total_cases,
                "pass_rate": "暂无足够数据",
                "trend": "暂无足够数据",
                "flaky_cases": [],
            },
            "ai_generation_optimization": {
                "strengths": ["已形成用例生成、评审、总结的闭环流程"],
                "weaknesses": ["缺少真实 AI Key 时只能进行基础规则分析"],
                "prompt_adjustments": ["在需求中明确角色、数据约束、异常分支和高危模块"],
                "review_criteria_adjustments": ["要求评审输出可执行性、边界覆盖和风险覆盖结论"],
            },
            "lessons_learned": ["自动生成用例必须经过质量门禁，不能直接进入执行集"],
            "action_items": [
                {"priority": "高", "item": "补充接口鉴权和越权测试", "target": "评审流程"},
                {"priority": "中", "item": "持续沉淀高风险模块提示词", "target": "AI生成"},
            ],
        }

    project_text = json.dumps(project_data, ensure_ascii=False, indent=2)
    user_prompt = f"请对以下项目的测试数据进行全面总结分析和迭代优化：\n\n{project_text}"

    async with httpx.AsyncClient(timeout=120) as client:
        resp = await client.post(
            DEEPSEEK_API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": MODEL,
                "messages": [
                    {"role": "system", "content": SUMMARY_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt},
                ],
                "temperature": 0.3,
                "max_tokens": 8192,
            },
        )

    if resp.status_code != 200:
        raise RuntimeError(f"API error {resp.status_code}: {resp.text}")

    data = resp.json()
    content = data["choices"][0]["message"]["content"]

    # Strip markdown code block if present
    content = content.strip()
    if content.startswith("```"):
        lines = content.split("\n")
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        content = "\n".join(lines)

    result = json.loads(content)

    result.setdefault("summary", "总结完成")
    result.setdefault("quality_score", 0)
    result.setdefault("defect_analysis", {})
    result.setdefault("coverage_analysis", {})
    result.setdefault("execution_analysis", {})
    result.setdefault("ai_generation_optimization", {})
    result.setdefault("lessons_learned", [])
    result.setdefault("action_items", [])

    return result
