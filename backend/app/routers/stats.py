from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import TestRun, User

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("/summary")
async def get_stats_summary(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Return aggregate statistics across all test runs."""
    total_runs = await db.scalar(select(func.count(TestRun.id)))
    total_runs = total_runs or 0

    total_passed = await db.scalar(
        select(func.coalesce(func.sum(TestRun.passed), 0))
    )
    total_failed = await db.scalar(
        select(func.coalesce(func.sum(TestRun.failed), 0))
    )
    total_errors = await db.scalar(
        select(func.coalesce(func.sum(TestRun.errors), 0))
    )

    # Recent runs for trend
    result = await db.execute(
        select(TestRun).order_by(TestRun.created_at.desc()).limit(20)
    )
    recent_runs = result.scalars().all()

    return {
        "total_runs": total_runs,
        "total_passed": total_passed or 0,
        "total_failed": total_failed or 0,
        "total_errors": total_errors or 0,
        "total_tests": (total_passed or 0) + (total_failed or 0) + (total_errors or 0),
        "recent_runs": [
            {
                "id": r.id,
                "status": r.status.value,
                "total": r.total,
                "passed": r.passed,
                "failed": r.failed,
                "errors": r.errors,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in recent_runs
        ],
    }
