#!/bin/bash

# KeTest 测试运行脚本

set -e

echo "=========================================="
echo "KeTest - 自动化测试平台测试套件"
echo "=========================================="

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查Python环境
echo -e "${YELLOW}检查Python环境...${NC}"
python --version
pip --version

# 安装依赖
echo -e "${YELLOW}安装测试依赖...${NC}"
pip install pytest pytest-asyncio httpx -q

# 运行单元测试
echo ""
echo -e "${YELLOW}运行单元测试...${NC}"
python -m pytest tests/test_example.py -v --tb=short -m "not slow"

# 运行API测试（需要后端服务运行）
echo ""
echo -e "${YELLOW}运行API测试...${NC}"
echo -e "${YELLOW}注意：需要后端服务运行在 http://localhost:8087${NC}"

# 检查后端服务是否运行
if curl -s http://localhost:8087/api/health > /dev/null 2>&1; then
    echo -e "${GREEN}后端服务运行正常${NC}"
    python -m pytest tests/test_api.py -v --tb=short
else
    echo -e "${RED}后端服务未运行，跳过API测试${NC}"
    echo -e "${YELLOW}请先运行: docker-compose up -d${NC}"
fi

# 生成测试报告
echo ""
echo -e "${YELLOW}生成测试报告...${NC}"
python -m pytest tests/ --html=reports/test_report.html --self-contained-html 2>/dev/null || \
    echo -e "${YELLOW}HTML报告生成需要pytest-html插件${NC}"

# 运行覆盖率统计
echo ""
echo -e "${YELLOW}运行覆盖率统计...${NC}"
python -m pytest tests/ --cov=backend/app --cov-report=html:reports/coverage 2>/dev/null || \
    echo -e "${YELLOW}覆盖率统计需要pytest-cov插件${NC}"

echo ""
echo "=========================================="
echo -e "${GREEN}测试运行完成！${NC}"
echo "=========================================="

# 显示报告位置
if [ -f "reports/test_report.html" ]; then
    echo -e "${GREEN}测试报告: reports/test_report.html${NC}"
fi

if [ -d "reports/coverage" ]; then
    echo -e "${GREEN}覆盖率报告: reports/coverage/index.html${NC}"
fi
