import pytest
from httpx import ASGITransport, AsyncClient

from backend.main import app


@pytest.mark.anyio
@pytest.mark.parametrize("anyio_backend", ["asyncio"])
async def test_health_check() -> None:
    """Сервис отвечает на запрос проверки доступности."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/health")

    assert response.status_code == 200
    payload = response.json()
    assert set(payload) == {"status", "version", "uptime_seconds", "timestamp"}
    assert payload["status"] == "ok"
    assert payload["uptime_seconds"] >= 0
