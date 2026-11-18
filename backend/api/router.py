from typing import Literal

from fastapi import APIRouter

router = APIRouter()


@router.get("/health", summary="Проверка доступности сервиса")
def health_check() -> dict[str, Literal["ok"]]:
    """Сообщает, что HTTP-сервис отвечает."""
    return {"status": "ok"}
