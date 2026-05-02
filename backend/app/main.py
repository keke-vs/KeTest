from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import auth, projects, test_cases, test_runs, stats, ai, test_reports


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


app = FastAPI(title="KeTest - 自动化测试平台", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3007", "http://127.0.0.1:3007"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(test_cases.router)
app.include_router(test_runs.router)
app.include_router(stats.router)
app.include_router(ai.router)
app.include_router(test_reports.router)


@app.get("/api/health")
async def health():
    return {"status": "ok", "version": "0.1.0"}
