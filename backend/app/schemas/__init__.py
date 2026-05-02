from datetime import datetime
from pydantic import BaseModel, ConfigDict


# ── Project ──

class ProjectCreate(BaseModel):
    name: str
    description: str = ""


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str
    created_at: datetime
    updated_at: datetime


# ── TestCase ──

class TestCaseCreate(BaseModel):
    project_id: int
    title: str
    description: str = ""
    steps: str = ""
    expected_result: str = ""
    script_content: str = ""


class TestCaseUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    steps: str | None = None
    expected_result: str | None = None
    status: str | None = None


class ScriptUpdate(BaseModel):
    script_content: str


class TestCaseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    title: str
    description: str
    steps: str
    expected_result: str
    status: str
    script_path: str
    script_content: str
    created_at: datetime
    updated_at: datetime


# ── TestRun ──

class TestRunCreate(BaseModel):
    project_id: int


class TestRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    project_id: int
    status: str
    total: int
    passed: int
    failed: int
    errors: int
    summary: str
    details: list
    started_at: datetime | None
    finished_at: datetime | None
    created_at: datetime
