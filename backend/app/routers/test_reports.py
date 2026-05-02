"""Test Reports Router - upload (JUnit XML / pytest JSON) and aggregate timeline."""

import json
import xml.etree.ElementTree as ET

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Project, TestReport

router = APIRouter(prefix="/api/test-reports", tags=["test-reports"])

# ── Parsers ──


def _parse_junit_xml(content: str) -> dict:
    """Parse JUnit XML (pytest --junitxml) into a report dict."""
    root = ET.fromstring(content)
    total = int(root.get("tests", 0))
    failures = int(root.get("failures", 0))
    errors = int(root.get("errors", 0))
    skipped = int(root.get("skipped", 0))
    duration = float(root.get("time", 0))
    passed = total - failures - errors - skipped
    name = root.get("name", "pytest")

    details = []
    for tc in root.iter("testcase"):
        class_name = tc.get("classname", "")
        test_name = tc.get("name", "")
        full_name = f"{class_name}::{test_name}" if class_name else test_name
        time_sec = float(tc.get("time", 0))
        result = "passed"
        message = ""
        log = ""
        failure = tc.find("failure")
        error_el = tc.find("error")
        skipped_el = tc.find("skipped")
        if failure is not None:
            result = "failed"
            message = failure.get("message", "")
            log = (failure.text or "").strip()
        elif error_el is not None:
            result = "error"
            message = error_el.get("message", "")
            log = (error_el.text or "").strip()
        elif skipped_el is not None:
            result = "skipped"
        details.append({
            "name": full_name,
            "result": result,
            "time": round(time_sec, 3),
            "message": message[:500] if message else "",
            "log": log[:2000] if log else "",
        })

    return {
        "name": name,
        "total": total,
        "passed": passed,
        "failed": failures,
        "errors": errors,
        "skipped": skipped,
        "duration": int(duration) if duration else 0,
        "details": details,
    }


def _parse_pytest_json(content: str) -> dict:
    """Parse pytest JSON (pytest-json-report) into a report dict."""
    data = json.loads(content)

    # Support both direct test list and wrapped formats
    tests = data.get("tests", data.get("report", {}).get("tests", []))
    created = data.get("created", "")
    duration = float(data.get("duration", data.get("report", {}).get("duration", 0)))

    total = len(tests)
    passed = sum(1 for t in tests if t.get("outcome") == "passed"
                 or t.get("call", {}).get("outcome") == "passed")
    failed = sum(1 for t in tests if t.get("outcome") == "failed"
                 or t.get("call", {}).get("outcome") == "failed")
    skipped = sum(1 for t in tests if t.get("outcome") == "skipped"
                  or t.get("call", {}).get("outcome") == "skipped")
    errors = sum(1 for t in tests if t.get("outcome") == "error"
                 or t.get("call", {}).get("outcome") == "error")

    details = []
    for t in tests:
        node_id = t.get("node_id", t.get("name", ""))
        call = t.get("call", {})
        outcome = t.get("outcome", call.get("outcome", "passed"))
        longrepr = t.get("longrepr", call.get("longrepr", ""))
        duration_item = float(t.get("duration", call.get("duration", 0)))
        details.append({
            "name": node_id,
            "result": outcome,
            "time": round(duration_item, 3),
            "message": (longrepr or "")[:500],
            "log": (longrepr or "")[:2000],
        })

    return {
        "name": f"pytest-json {created[:10]}" if created else "pytest",
        "total": total,
        "passed": passed,
        "failed": failed,
        "errors": errors,
        "skipped": skipped,
        "duration": int(duration) if duration else 0,
        "details": details,
    }


def _detect_and_parse(filename: str, content: str) -> dict:
    """Auto-detect format and parse."""
    content_stripped = content.strip()
    if filename.endswith(".xml") or content_stripped.startswith("<"):
        return _parse_junit_xml(content_stripped)
    else:
        return _parse_pytest_json(content_stripped)


# ── Endpoints ──


class ReportOut:
    """Simple dict wrapper for JSON serialization."""
    pass


@router.post("/upload")
async def upload_report(
    project_id: int = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Upload a JUnit XML or pytest JSON report file."""
    # Verify project
    proj_result = await db.execute(select(Project).where(Project.id == project_id))
    project = proj_result.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="项目不存在")

    # Read file content
    raw = await file.read()
    try:
        content = raw.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="文件编码必须是 UTF-8")

    # Parse
    try:
        parsed = _detect_and_parse(file.filename or "", content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"无法解析测试报告文件: {str(e)}")

    # Save to DB
    report = TestReport(
        project_id=project_id,
        name=parsed["name"],
        total=parsed["total"],
        passed=parsed["passed"],
        failed=parsed["failed"],
        errors=parsed["errors"],
        skipped=parsed["skipped"],
        duration=parsed["duration"],
        details=parsed["details"],
        raw_file=file.filename or "",
    )
    db.add(report)
    await db.commit()
    await db.refresh(report)

    return {
        "id": report.id,
        "name": report.name,
        "total": report.total,
        "passed": report.passed,
        "failed": report.failed,
        "errors": report.errors,
        "skipped": report.skipped,
        "duration": report.duration,
        "details": report.details,
        "raw_file": report.raw_file,
        "created_at": str(report.created_at),
        "message": f"报告已导入: {report.total} 个测试, {report.passed} 通过, {report.failed} 失败",
    }


@router.get("")
async def list_reports(
    project_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """List all test reports for a project, newest first."""
    result = await db.execute(
        select(TestReport)
        .where(TestReport.project_id == project_id)
        .order_by(TestReport.created_at.desc())
    )
    reports = result.scalars().all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "total": r.total,
            "passed": r.passed,
            "failed": r.failed,
            "errors": r.errors,
            "skipped": r.skipped,
            "duration": r.duration,
            "raw_file": r.raw_file,
            "created_at": str(r.created_at),
        }
        for r in reports
    ]


@router.get("/{report_id}")
async def get_report(
    report_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Get full report detail including test case results."""
    result = await db.execute(select(TestReport).where(TestReport.id == report_id))
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")

    return {
        "id": report.id,
        "project_id": report.project_id,
        "name": report.name,
        "total": report.total,
        "passed": report.passed,
        "failed": report.failed,
        "errors": report.errors,
        "skipped": report.skipped,
        "duration": report.duration,
        "details": report.details,
        "raw_file": report.raw_file,
        "created_at": str(report.created_at),
    }


@router.delete("/{report_id}")
async def delete_report(
    report_id: int,
    db: AsyncSession = Depends(get_db),
    user=Depends(get_current_user),
):
    """Delete a test report."""
    result = await db.execute(select(TestReport).where(TestReport.id == report_id))
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(status_code=404, detail="报告不存在")
    await db.delete(report)
    await db.commit()
    return {"message": "报告已删除"}
