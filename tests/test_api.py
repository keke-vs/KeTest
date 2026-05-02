"""
Integration API tests.

These tests expect a running KeTest backend. They are excluded from the
default unit-test run and executed in CI after uvicorn starts.
"""

import uuid

import pytest
from httpx import AsyncClient

try:
    import pytest_asyncio
except ModuleNotFoundError:
    pytest_asyncio = pytest

pytestmark = [pytest.mark.integration, pytest.mark.asyncio]


def unique_name(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


class TestAuthAPI:
    async def test_register_success(self, authenticated_client: AsyncClient):
        username = unique_name("newuser")
        response = await authenticated_client.post(
            "/api/auth/register",
            json={
                "username": username,
                "email": f"{username}@example.com",
                "password": "Test123456",
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["username"] == username
        assert "password" not in data

    async def test_register_duplicate_username(self, authenticated_client: AsyncClient):
        username = unique_name("dupuser")
        payload = {
            "username": username,
            "email": f"{username}@example.com",
            "password": "Test123456",
        }
        assert (await authenticated_client.post("/api/auth/register", json=payload)).status_code == 200

        response = await authenticated_client.post(
            "/api/auth/register",
            json={**payload, "email": f"{username}.other@example.com"},
        )

        assert response.status_code == 400
        assert "already exists" in response.json()["detail"]

    async def test_register_rejects_invalid_password(self, authenticated_client: AsyncClient):
        response = await authenticated_client.post(
            "/api/auth/register",
            json={
                "username": unique_name("weakuser"),
                "email": "weak@example.com",
                "password": "12345678",
            },
        )

        assert response.status_code == 422

    async def test_login_wrong_password(self, authenticated_client: AsyncClient):
        response = await authenticated_client.post(
            "/api/auth/login",
            data={"username": unique_name("missing"), "password": "wrongpassword"},
        )

        assert response.status_code == 401

    async def test_get_me_requires_token(self, base_url):
        async with AsyncClient(base_url=base_url, timeout=30.0) as client:
            response = await client.get("/api/auth/me")

        assert response.status_code == 401

    async def test_get_me_with_token(self, authenticated_client: AsyncClient):
        response = await authenticated_client.get("/api/auth/me")

        assert response.status_code == 200
        assert "username" in response.json()


class TestProjectAPI:
    async def test_project_crud_requires_authentication(self, base_url):
        async with AsyncClient(base_url=base_url, timeout=30.0) as client:
            response = await client.get("/api/projects")

        assert response.status_code == 401

    async def test_create_list_update_delete_project(self, authenticated_client: AsyncClient):
        create_response = await authenticated_client.post(
            "/api/projects",
            json={"name": "测试项目", "description": "项目描述"},
        )
        assert create_response.status_code == 201
        project_id = create_response.json()["id"]

        list_response = await authenticated_client.get("/api/projects")
        assert list_response.status_code == 200
        assert any(project["id"] == project_id for project in list_response.json())

        update_response = await authenticated_client.put(
            f"/api/projects/{project_id}",
            json={"name": "新名称", "description": "新描述"},
        )
        assert update_response.status_code == 200
        assert update_response.json()["name"] == "新名称"

        delete_response = await authenticated_client.delete(f"/api/projects/{project_id}")
        assert delete_response.status_code == 204

        get_response = await authenticated_client.get(f"/api/projects/{project_id}")
        assert get_response.status_code == 404


class TestCaseAPI:
    @pytest_asyncio.fixture
    async def project_id(self, authenticated_client: AsyncClient):
        response = await authenticated_client.post(
            "/api/projects",
            json={"name": unique_name("case_project"), "description": "用于测试用例功能"},
        )
        assert response.status_code == 201
        return response.json()["id"]

    async def test_create_list_update_delete_test_case(self, authenticated_client: AsyncClient, project_id):
        create_response = await authenticated_client.post(
            "/api/test-cases",
            json={
                "project_id": project_id,
                "title": "登录功能测试",
                "description": "验证登录功能",
                "steps": "1. 输入用户名\n2. 输入密码\n3. 点击登录",
                "expected_result": "登录成功",
            },
        )
        assert create_response.status_code == 201
        case_id = create_response.json()["id"]

        list_response = await authenticated_client.get(
            "/api/test-cases",
            params={"project_id": project_id, "page": 1, "page_size": 20},
        )
        assert list_response.status_code == 200
        assert list_response.json()["total"] >= 1

        update_response = await authenticated_client.put(
            f"/api/test-cases/{case_id}",
            json={"title": "新标题", "status": "active"},
        )
        assert update_response.status_code == 200
        assert update_response.json()["status"] == "active"

        delete_response = await authenticated_client.delete(f"/api/test-cases/{case_id}")
        assert delete_response.status_code == 204


class TestAIAPI:
    async def test_generate_test_cases_uses_local_fallback_without_ai_key(self, authenticated_client: AsyncClient):
        response = await authenticated_client.post(
            "/api/ai/generate",
            json={"requirement": "用户登录功能：用户输入用户名和密码进行登录"},
        )

        assert response.status_code == 200
        data = response.json()
        assert data["feature"]
        assert len(data["test_cases"]) >= 3

    async def test_review_test_cases_uses_local_fallback_without_ai_key(self, authenticated_client: AsyncClient):
        response = await authenticated_client.post(
            "/api/ai/review",
            json={
                "requirement": "用户登录功能",
                "test_cases": [
                    {
                        "name": "登录成功测试",
                        "steps": "1. 输入正确用户名\n2. 输入正确密码\n3. 点击登录",
                        "expected_result": "登录成功",
                    }
                ],
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["overall_score"] == 100
        assert data["tier_summary"]["ready"] == 1
