"""
pytest配置文件 - 测试夹具和配置
"""

import pytest
import asyncio
import os
import sys
import uuid
from pathlib import Path
from httpx import AsyncClient

try:
    import pytest_asyncio
except ModuleNotFoundError:
    pytest_asyncio = pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
PLUGIN_SRC_DIR = ROOT_DIR / "ketest_pytest" / "src"

for path in (BACKEND_DIR, PLUGIN_SRC_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))


@pytest.fixture(scope="session")
def event_loop():
    """创建事件循环"""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="session")
async def base_url():
    """API基础URL"""
    return os.getenv("KETEST_TEST_BASE_URL", "http://localhost:8087")


@pytest_asyncio.fixture(scope="session")
async def auth_token(base_url):
    """获取认证token"""
    username = f"ci_user_{uuid.uuid4().hex[:8]}"
    email = f"{username}@example.com"
    password = "Test123456"
    async with AsyncClient() as client:
        await client.post(
            f"{base_url}/api/auth/register",
            json={"username": username, "email": email, "password": password},
        )
        response = await client.post(
            f"{base_url}/api/auth/login",
            data={"username": username, "password": password}
        )
        if response.status_code == 200:
            return response.json().get("access_token")
        return None


@pytest_asyncio.fixture
async def authenticated_client(base_url, auth_token):
    """带认证的HTTP客户端"""
    headers = {}
    if auth_token:
        headers["Authorization"] = f"Bearer {auth_token}"

    async with AsyncClient(
        base_url=base_url,
        headers=headers,
        timeout=30.0
    ) as client:
        yield client


@pytest.fixture
def sample_project_data():
    """示例项目数据"""
    return {
        "name": "测试项目",
        "description": "这是一个测试项目"
    }


@pytest.fixture
def sample_test_case_data():
    """示例测试用例数据"""
    return {
        "project_id": 1,
        "title": "用户登录测试",
        "description": "验证用户登录功能",
        "steps": "1. 打开登录页面\n2. 输入用户名\n3. 输入密码\n4. 点击登录",
        "expected_result": "登录成功，跳转到首页"
    }


@pytest.fixture
def sample_requirement():
    """示例需求描述"""
    return """
    用户注册功能需求：
    1. 用户输入用户名、邮箱、密码进行注册
    2. 用户名：3-20位字母数字下划线，不能以数字开头
    3. 邮箱：有效的邮箱格式
    4. 密码：8-20位，必须包含大小写字母和数字
    5. 注册成功后发送验证邮件
    6. 用户名和邮箱不能重复
    """
