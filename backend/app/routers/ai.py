"""AI Router - generate test cases using AI and Excel export."""
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai_service import generate_test_cases, review_test_cases, summarize_project
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.excel_generator import ExcelTestCaseGenerator
from app.models import Project, ProjectIteration, TestCase, TestCaseStatus, TestRun

router = APIRouter(prefix="/api/ai", tags=["ai"])


class GenerateRequest(BaseModel):
    requirement: str
    project_id: int | None = None


@router.post("/generate")
async def ai_generate(
    data: GenerateRequest,
    user=Depends(get_current_user),
):
    """Generate test cases from a requirement description using AI."""
    if not data.requirement or not data.requirement.strip():
        raise HTTPException(status_code=400, detail="需求描述不能为空")

    try:
        api_key = settings.DEEPSEEK_API_KEY
        result = await generate_test_cases(data.requirement, api_key)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 生成失败: {str(e)}")


@router.post("/generate-and-save")
async def ai_generate_and_save(
    data: GenerateRequest,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Generate test cases, save to project, and return Excel download URL."""
    if not data.requirement or not data.requirement.strip():
        raise HTTPException(status_code=400, detail="需求描述不能为空")

    if not data.project_id:
        raise HTTPException(status_code=400, detail="请指定目标项目")

    # Verify project exists
    proj_result = await db.execute(select(Project).where(Project.id == data.project_id))
    project = proj_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    # Generate via AI
    try:
        api_key = settings.DEEPSEEK_API_KEY
        result = await generate_test_cases(data.requirement, api_key)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 生成失败: {str(e)}")

    test_cases_data = result.get("test_cases", [])
    if not test_cases_data:
        raise HTTPException(status_code=400, detail="AI 未生成任何测试用例")

    # Save to database
    saved = []
    for tc in test_cases_data:
        case = TestCase(
            project_id=data.project_id,
            title=tc.get("name", ""),
            description=f"AI 生成 - {result.get('feature', '')}",
            steps=tc.get("steps", ""),
            expected_result=tc.get("expected_result", ""),
            status=TestCaseStatus.ACTIVE,
            script_content="",
        )
        db.add(case)
        saved.append(case)

    await db.commit()
    for c in saved:
        await db.refresh(c)

    # Generate Excel
    try:
        generator = ExcelTestCaseGenerator()
        excel_path = generator.generate(
            test_cases_data,
            feature=result.get("feature", "测试用例"),
        )
    except Exception as e:
        excel_path = None

    return {
        "feature": result.get("feature", ""),
        "summary": result.get("summary", ""),
        "test_cases": [
            {"id": c.id, "title": c.title, "steps": c.steps, "expected_result": c.expected_result}
            for c in saved
        ],
        "excel_url": f"/api/ai/download/{result.get('feature', 'test_cases')}_test_cases.xlsx"
        if excel_path
        else None,
        "count": len(saved),
    }


@router.get("/download/{filename}")
async def download_excel(
    filename: str,
    user=Depends(get_current_user),
):
    """Download generated Excel file."""
    file_path = ExcelTestCaseGenerator.EXPORT_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="文件不存在或已过期")
    return FileResponse(
        str(file_path),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=filename,
    )


# ── AI Review ──


class ReviewRequest(BaseModel):
    requirement: str = ""
    test_cases: list[dict[str, Any]] = []


class ReviewProjectRequest(BaseModel):
    project_id: int


@router.post("/review")
async def ai_review(
    data: ReviewRequest,
    user=Depends(get_current_user),
):
    """Review provided test cases and return analysis."""
    if not data.test_cases:
        raise HTTPException(status_code=400, detail="请提供要评审的测试用例")

    try:
        api_key = settings.DEEPSEEK_API_KEY
        result = await review_test_cases(data.test_cases, data.requirement, api_key)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 评审失败: {str(e)}")


@router.post("/review-project/{project_id}")
async def ai_review_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Review all test cases in a project."""
    result = await db.execute(
        select(TestCase)
        .where(TestCase.project_id == project_id)
        .order_by(TestCase.created_at.desc())
    )
    cases = result.scalars().all()

    if not cases:
        raise HTTPException(status_code=404, detail="该项目没有测试用例")

    test_cases_data = [
        {
            "name": c.title,
            "steps": c.steps,
            "expected_result": c.expected_result,
            "preconditions": c.description,
            "status": c.status,
        }
        for c in cases
    ]

    # Get project name for context
    proj_result = await db.execute(select(Project).where(Project.id == project_id))
    project = proj_result.scalar_one_or_none()
    requirement = f"项目名称：{project.name if project else ''}，共 {len(cases)} 个测试用例"

    # Inject iteration notes if available
    iter_result = await db.execute(
        select(ProjectIteration)
        .where(ProjectIteration.project_id == project_id)
        .order_by(ProjectIteration.updated_at.desc())
    )
    iteration = iter_result.scalar_one_or_none()
    if iteration:
        notes = []
        if iteration.prompt_adjustments:
            notes.append("【历史迭代改进—生成优化建议】\n" + "\n".join(f"- {a}" for a in iteration.prompt_adjustments))
        if iteration.review_criteria_adjustments:
            notes.append("【历史迭代改进—评审标准优化】\n" + "\n".join(f"- {a}" for a in iteration.review_criteria_adjustments))
        if iteration.lessons_learned:
            notes.append("【历史经验教训】\n" + "\n".join(f"- {l}" for l in iteration.lessons_learned))
        if notes:
            requirement += "\n\n=== 历史迭代改进要点（请在评审中重点关注）===\n" + "\n\n".join(notes)

    try:
        api_key = settings.DEEPSEEK_API_KEY
        result = await review_test_cases(test_cases_data, requirement, api_key)
        result["project_id"] = project_id
        result["total_cases"] = len(cases)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 评审失败: {str(e)}")


@router.post("/summarize/{project_id}")
async def ai_summarize_project(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """AI-powered project summary: analyze defects, coverage, execution trends,
    and generate optimization recommendations for AI generation/review."""
    # Fetch project
    proj_result = await db.execute(select(Project).where(Project.id == project_id))
    project = proj_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    # Fetch all test cases
    tc_result = await db.execute(
        select(TestCase)
        .where(TestCase.project_id == project_id)
        .order_by(TestCase.created_at.desc())
    )
    test_cases = tc_result.scalars().all()

    # Fetch all test runs
    run_result = await db.execute(
        select(TestRun)
        .where(TestRun.project_id == project_id)
        .order_by(TestRun.created_at.desc())
    )
    test_runs = run_result.scalars().all()

    # Build project data payload for AI
    project_data = {
        "project_name": project.name,
        "project_description": project.description or "",
        "created_at": str(project.created_at),
        "total_test_cases": len(test_cases),
        "test_cases": [
            {
                "id": c.id,
                "title": c.title,
                "description": c.description,
                "steps": c.steps,
                "expected_result": c.expected_result,
                "status": c.status,
            }
            for c in test_cases
        ],
        "total_test_runs": len(test_runs),
        "test_runs": [
            {
                "id": r.id,
                "status": r.status,
                "total": r.total,
                "passed": r.passed,
                "failed": r.failed,
                "errors": r.errors,
                "summary": r.summary,
                "details": r.details,
                "started_at": str(r.started_at) if r.started_at else None,
                "finished_at": str(r.finished_at) if r.finished_at else None,
                "created_at": str(r.created_at),
            }
            for r in test_runs
        ],
    }

    try:
        api_key = settings.DEEPSEEK_API_KEY
        result = await summarize_project(project_data, api_key)
        result["project_id"] = project_id
        result["project_name"] = project.name
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI 总结失败: {str(e)}")


class IterateSaveRequest(BaseModel):
    prompt_adjustments: list[str] = []
    review_criteria_adjustments: list[str] = []
    lessons_learned: list[str] = []
    action_items: list[dict[str, str]] = []


@router.post("/iterate/{project_id}")
async def ai_save_iteration(
    project_id: int,
    data: IterateSaveRequest,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Save AI summary optimization notes for future review iteration."""
    proj_result = await db.execute(select(Project).where(Project.id == project_id))
    project = proj_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    # Upsert: find existing or create new
    iter_result = await db.execute(
        select(ProjectIteration)
        .where(ProjectIteration.project_id == project_id)
    )
    iteration = iter_result.scalar_one_or_none()
    if iteration:
        iteration.prompt_adjustments = data.prompt_adjustments
        iteration.review_criteria_adjustments = data.review_criteria_adjustments
        iteration.lessons_learned = data.lessons_learned
        iteration.action_items = data.action_items
    else:
        iteration = ProjectIteration(
            project_id=project_id,
            prompt_adjustments=data.prompt_adjustments,
            review_criteria_adjustments=data.review_criteria_adjustments,
            lessons_learned=data.lessons_learned,
            action_items=data.action_items,
        )
        db.add(iteration)

    await db.commit()
    await db.refresh(iteration)
    return {
        "message": "迭代笔记已保存，后续评审将自动参考这些改进要点",
        "iteration": {
            "id": iteration.id,
            "prompt_adjustments": iteration.prompt_adjustments,
            "review_criteria_adjustments": iteration.review_criteria_adjustments,
            "lessons_learned": iteration.lessons_learned,
            "action_items": iteration.action_items,
            "updated_at": str(iteration.updated_at),
        },
    }


@router.get("/iterate/{project_id}")
async def ai_get_iteration(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Get saved iteration notes for a project."""
    iter_result = await db.execute(
        select(ProjectIteration)
        .where(ProjectIteration.project_id == project_id)
    )
    iteration = iter_result.scalar_one_or_none()
    if not iteration:
        return {"has_iteration": False, "iteration": None}

    return {
        "has_iteration": True,
        "iteration": {
            "id": iteration.id,
            "prompt_adjustments": iteration.prompt_adjustments,
            "review_criteria_adjustments": iteration.review_criteria_adjustments,
            "lessons_learned": iteration.lessons_learned,
            "action_items": iteration.action_items,
            "updated_at": str(iteration.updated_at),
        },
    }


@router.delete("/iterate/{project_id}")
async def ai_delete_iteration(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Delete saved iteration notes for a project."""
    iter_result = await db.execute(
        select(ProjectIteration)
        .where(ProjectIteration.project_id == project_id)
    )
    iteration = iter_result.scalar_one_or_none()
    if iteration:
        await db.delete(iteration)
        await db.commit()
    return {"message": "迭代笔记已清除"}
