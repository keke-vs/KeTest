from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.executor import run_test_script
from app.models import TestCase, TestRun, TestRunStatus, User
from app.schemas import TestRunCreate, TestRunOut
from app.auth import get_current_user

router = APIRouter(prefix="/api/test-runs", tags=["test-runs"])


@router.get("", response_model=list[TestRunOut])
async def list_test_runs(
    project_id: int | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(TestRun).order_by(TestRun.created_at.desc())
    if project_id is not None:
        query = query.where(TestRun.project_id == project_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("", response_model=TestRunOut, status_code=201)
async def create_test_run(
    data: TestRunCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    run = TestRun(
        project_id=data.project_id,
        status=TestRunStatus.PENDING,
        total=0, passed=0, failed=0, errors=0,
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)
    return run


@router.get("/{run_id}", response_model=TestRunOut)
async def get_test_run(
    run_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestRun).where(TestRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")
    return run


@router.post("/{run_id}/start", response_model=TestRunOut)
async def start_test_run(
    run_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(TestRun).where(TestRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")

    run.status = TestRunStatus.RUNNING
    run.started_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(run)
    return run


@router.post("/{run_id}/execute", response_model=TestRunOut)
async def execute_test_run(
    run_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Execute the test run: run all active test case scripts in this project."""
    result = await db.execute(select(TestRun).where(TestRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Test run not found")

    # Get all test cases with scripts in this project
    tc_result = await db.execute(
        select(TestCase).where(
            TestCase.project_id == run.project_id,
            TestCase.script_content != "",
        )
    )
    test_cases = tc_result.scalars().all()

    if not test_cases:
        raise HTTPException(status_code=400, detail="No test cases with scripts found")

    # Run each test case script
    run.status = TestRunStatus.RUNNING
    run.started_at = datetime.now(timezone.utc)
    await db.commit()

    total_passed = 0
    total_failed = 0
    total_errors = 0
    details: list[dict] = []

    for tc in test_cases:
        result_data = await run_test_script(tc.script_content, run.id)
        total_passed += result_data["passed"]
        total_failed += result_data["failed"]
        total_errors += result_data["errors"]
        details.append({
            "test_case_id": tc.id,
            "title": tc.title,
            **result_data,
        })

    total = total_passed + total_failed + total_errors
    run.total = total
    run.passed = total_passed
    run.failed = total_failed
    run.errors = total_errors
    run.summary = f"Total: {total} | Passed: {total_passed} | Failed: {total_failed} | Errors: {total_errors}"
    run.details = details
    run.status = TestRunStatus.PASSED if total_failed == 0 and total_errors == 0 else TestRunStatus.FAILED
    run.finished_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(run)
    return run
