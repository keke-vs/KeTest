import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.excel_generator import ExcelTestCaseGenerator
from app.models import TestCase, TestCaseStatus, User
from app.schemas import ScriptUpdate, TestCaseCreate, TestCaseOut, TestCaseUpdate

router = APIRouter(prefix="/api/test-cases", tags=["test-cases"])


@router.get("")
async def list_test_cases(
    project_id: int | None = None,
    page: int = Query(1, ge=1, description="页码"),
    page_size: int = Query(20, ge=1, le=200, description="每页条数"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """List test cases with optional project filter and pagination."""
    base_query = select(TestCase).order_by(TestCase.created_at.desc())
    if project_id is not None:
        base_query = base_query.where(TestCase.project_id == project_id)

    # Total count
    count_query = select(func.count()).select_from(base_query.subquery())
    total = await db.scalar(count_query) or 0

    # Paginated results
    offset = (page - 1) * page_size
    result = await db.execute(base_query.offset(offset).limit(page_size))
    items = result.scalars().all()

    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("", response_model=TestCaseOut, status_code=201)
async def create_test_case(
    data: TestCaseCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    tc = TestCase(
        project_id=data.project_id,
        title=data.title,
        description=data.description,
        steps=data.steps,
        expected_result=data.expected_result,
        script_content=data.script_content,
        status=TestCaseStatus.DRAFT,
    )
    db.add(tc)
    await db.commit()
    await db.refresh(tc)
    return tc


# ── Import / Export (must be before /{case_id} routes) ──


@router.get("/export")
async def export_test_cases(
    project_id: int = Query(..., description="项目 ID"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Export all test cases for a project as an Excel file."""
    result = await db.execute(
        select(TestCase)
        .where(TestCase.project_id == project_id)
        .order_by(TestCase.created_at.desc())
    )
    cases = result.scalars().all()

    if not cases:
        raise HTTPException(status_code=404, detail="该项目没有测试用例")

    with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp_file:
        file_path = Path(tmp_file.name)
    ExcelTestCaseGenerator.export_test_cases(cases, file_path, feature=f"project_{project_id}")

    return FileResponse(
        str(file_path),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"project_{project_id}_test_cases.xlsx",
    )


@router.post("/import")
async def import_test_cases(
    project_id: int = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Import test cases from an Excel file."""
    if not file.filename or not file.filename.endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="请上传 .xlsx 或 .xls 格式的 Excel 文件")

    # Save uploaded file temporarily
    with tempfile.NamedTemporaryFile(delete=False, suffix=".xlsx") as tmp_file:
        tmp = Path(tmp_file.name)
    try:
        content = await file.read()
        tmp.write_bytes(content)

        test_cases_data = ExcelTestCaseGenerator.read_excel(tmp)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"解析 Excel 失败: {str(e)}")
    finally:
        if tmp.exists():
            tmp.unlink()

    if not test_cases_data:
        raise HTTPException(status_code=400, detail="Excel 文件中没有有效的测试用例数据")

    saved = []
    for tc in test_cases_data:
        case = TestCase(
            project_id=project_id,
            title=tc.get("name", ""),
            description=tc.get("preconditions", ""),
            steps=tc.get("steps", ""),
            expected_result=tc.get("expected_result", ""),
            status=TestCaseStatus.DRAFT,
        )
        db.add(case)
        saved.append(case)

    await db.commit()
    for c in saved:
        await db.refresh(c)

    return {"imported": len(saved), "message": f"成功导入 {len(saved)} 个测试用例"}


@router.get("/{case_id}", response_model=TestCaseOut)
async def get_test_case(
    case_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestCase).where(TestCase.id == case_id))
    tc = result.scalar_one_or_none()
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    return tc


@router.put("/{case_id}", response_model=TestCaseOut)
async def update_test_case(
    case_id: int,
    data: TestCaseUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestCase).where(TestCase.id == case_id))
    tc = result.scalar_one_or_none()
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")

    if data.title is not None:
        tc.title = data.title
    if data.description is not None:
        tc.description = data.description
    if data.steps is not None:
        tc.steps = data.steps
    if data.expected_result is not None:
        tc.expected_result = data.expected_result
    if data.status is not None:
        tc.status = TestCaseStatus(data.status)

    await db.commit()
    await db.refresh(tc)
    return tc


@router.put("/{case_id}/script", response_model=TestCaseOut)
async def save_script(
    case_id: int,
    data: ScriptUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestCase).where(TestCase.id == case_id))
    tc = result.scalar_one_or_none()
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")

    tc.script_content = data.script_content
    tc.status = TestCaseStatus.ACTIVE
    await db.commit()
    await db.refresh(tc)
    return tc


@router.delete("/{case_id}", status_code=204)
async def delete_test_case(
    case_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestCase).where(TestCase.id == case_id))
    tc = result.scalar_one_or_none()
    if not tc:
        raise HTTPException(status_code=404, detail="Test case not found")
    await db.delete(tc)
    await db.commit()
