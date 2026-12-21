FROM docker.m.daocloud.io/library/python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.13.5 /uv /bin/uv
ENV UV_PROJECT_ENVIRONMENT=/app/.venv HF_ENDPOINT=https://hf-mirror.com HF_HOME=/app/.cache \
    LAYA_BROWSER_MODEL_PATH=/app/models LAYA_BROWSER_DEVICE=cpu UV_HTTP_TIMEOUT=180 UV_HTTP_RETRIES=5 UV_CONCURRENT_DOWNLOADS=2
WORKDIR /app
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY . ./
RUN uv run --no-sync prepare_model.py
EXPOSE 8791
CMD ["uv", "run", "--no-sync", "uvicorn", "browser_decision_server:app", "--host", "0.0.0.0", "--port", "8791"]
