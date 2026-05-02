FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --prefer-binary -r requirements.txt \
    -i https://mirrors.aliyun.com/pypi/simple/

# Install ketest-pytest plugin (auto-upload from pytest runs)
COPY ketest_pytest-0.1.0-py3-none-any.whl /tmp/
RUN pip install --no-cache-dir /tmp/ketest_pytest-0.1.0-py3-none-any.whl && rm /tmp/ketest_pytest-0.1.0-py3-none-any.whl

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
