import asyncio

from app.ai_service import generate_test_cases, review_test_cases, summarize_project


def test_generate_test_cases_returns_deterministic_fallback_without_key():
    result = asyncio.run(generate_test_cases("用户登录功能", api_key=""))

    assert result["feature"] == "用户登录功能"
    assert len(result["test_cases"]) >= 4
    assert all("expected_result" in case for case in result["test_cases"])


def test_review_test_cases_scores_ready_cases_without_key():
    result = asyncio.run(review_test_cases(
        [{"name": "登录成功", "steps": "1. 输入账号\n2. 提交", "expected_result": "登录成功"}],
        requirement="登录",
        api_key="",
    ))

    assert result["overall_score"] == 100
    assert result["tier_summary"]["ready"] == 1


def test_summarize_project_returns_action_items_without_key():
    result = asyncio.run(summarize_project(
        {"project_name": "Demo", "total_test_cases": 3, "total_test_runs": 1},
        api_key="",
    ))

    assert result["quality_score"] >= 70
    assert result["action_items"]
