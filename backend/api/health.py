from datetime import UTC, datetime
from time import monotonic
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from backend.errors import ErrorResponse, Problem
from backend.models.study import Course, Task

router = APIRouter()


class ReadyView(BaseModel):
    status: Literal["ok"]


class HealthView(ReadyView):
    version: str
    uptime_seconds: float
    timestamp: datetime


@router.get("/health", summary="Проверка живости процесса")
def health_check(request: Request) -> HealthView:
    """FR-001. Подтверждает, что процесс отвечает, без обращения к БД."""
    return HealthView(
        status="ok",
        version=request.app.version,
        uptime_seconds=round(monotonic() - request.app.state.started_at, 3),
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/health/ready",
    summary="Проверка готовности сервиса",
    responses={503: {"model": ErrorResponse, "description": "Хранилище недоступно"}},
)
def readiness_check(request: Request) -> ReadyView:
    """FR-001. Проверяет соединение и доступность рабочих таблиц SQLite."""
    try:
        with request.app.state.engine.connect() as connection:
            connection.execute(select(Course.id).limit(1))
            connection.execute(select(Task.id).limit(1))
    except SQLAlchemyError as exc:
        raise Problem(503, "database_unavailable", "Хранилище временно недоступно") from exc
    return ReadyView(status="ok")
