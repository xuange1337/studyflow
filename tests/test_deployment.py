import json
import logging
from uuid import UUID, uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError

from backend.main import create_app
from backend.settings import Settings


@pytest.fixture
def anyio_backend():
    return "asyncio"


def test_production_requires_secret_and_env_errors_hide_input(tmp_path):
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(_env_file=None, app_env="production", secret_key="")
    env_file = tmp_path / ".env"
    env_file.write_text("APP_ENV=demo-mode-invalid\n", encoding="utf-8")
    with pytest.raises(ValidationError, match="app_env") as error:
        Settings(_env_file=env_file)
    assert "demo-mode-invalid" not in str(error.value)


@pytest.mark.anyio
async def test_readiness_reports_real_unavailable_sqlite(tmp_path):
    invalid_db = tmp_path / "missing" / "unavailable.db"
    app = create_app(f"sqlite:///{invalid_db.as_posix()}")
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            live = await client.get("/api/health")
            ready = await client.get("/api/health/ready")
            tasks = await client.get("/api/tasks")

    assert live.status_code == 200 and live.json()["status"] == "ok"
    assert ready.status_code == 503 and ready.json()["code"] == "database_unavailable"
    assert tasks.status_code == 500
    assert set(tasks.json()) == {"detail", "code"}
    assert "sqlite" not in tasks.text.lower()


@pytest.mark.anyio
async def test_json_access_log_uses_route_template_and_excludes_request_data(tmp_path, capsys):
    settings = Settings(_env_file=None, app_env="production", secret_key="s" * 48)
    app = create_app(f"sqlite:///{(tmp_path / 'log.db').as_posix()}", settings=settings)
    request_id = str(uuid4())
    async with app.router.lifespan_context(app):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            course = await client.post("/api/courses", json={"name": "Дисциплина"})
            response = await client.post(
                "/api/tasks",
                headers={"X-Request-ID": request_id},
                json={"course_id": course.json()["id"], "title": "Иван Петров, ivan@example.com"},
            )
            invalid = await client.get("/private/ivan@example.com")
            assert invalid.status_code == 404
            UUID(invalid.headers["X-Request-ID"])

    assert response.status_code == 201 and response.headers["X-Request-ID"] == request_id
    output = capsys.readouterr().out
    assert "ivan@example.com" not in output and "Иван Петров" not in output
    records = [json.loads(row) for row in output.splitlines()]
    record = next(row for row in records if row.get("request_id") == request_id)
    assert record["method"] == "POST"
    assert record["path"] == "/api/tasks" and record["status"] == 201
    assert record["duration_ms"] >= 0 and record["level"] == logging.getLevelName(logging.INFO)
