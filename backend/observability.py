import json
import logging
import sys
from datetime import UTC, datetime
from time import perf_counter
from traceback import format_tb
from uuid import UUID, uuid4

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response

from backend.settings import Settings


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return json.dumps(
            {
                "timestamp": datetime.fromtimestamp(record.created, UTC).isoformat(),
                "level": record.levelname,
                "event": record.getMessage(),
                **getattr(record, "fields", {}),
            },
            ensure_ascii=False,
        )


def correlation_id(value: str | None) -> str:
    """Принимает UUID запроса и заменяет недопустимый заголовок."""
    if value is not None and len(value) <= 36:
        try:
            return str(UUID(value))
        except ValueError:
            pass
    return str(uuid4())


def install_logging(app: FastAPI, settings: Settings) -> logging.Logger:
    """Логирует метаданные запросов и восстанавливает ответ при внутренних ошибках."""
    handler = logging.StreamHandler(sys.stdout)
    if settings.app_env == "production":
        handler.setFormatter(JsonFormatter())
    else:
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s %(fields)s"))
    logger = logging.Logger("studyflow", level=settings.log_level)
    logger.addHandler(handler)

    @app.middleware("http")
    async def access_log(request: Request, call_next: RequestResponseEndpoint) -> Response:
        start = perf_counter()
        request_id = correlation_id(request.headers.get("X-Request-ID"))
        failure = {}
        try:
            response = await call_next(request)
        except Exception as exc:
            failure = {
                "error_type": type(exc).__name__,
                "traceback": "".join(format_tb(exc.__traceback__)),
            }
            response = JSONResponse(
                {"detail": "Внутренняя ошибка сервиса", "code": "internal_error"},
                status_code=500,
            )
        response.headers["X-Request-ID"] = request_id
        route = request.scope.get("route")
        path = route.path if isinstance(route, APIRoute) else "-"
        if isinstance(route, APIRoute) and not path.startswith(f"{settings.api_prefix}/"):
            path = settings.api_prefix + path
        fields = {
            "method": request.method,
            "path": path,
            "status": response.status_code,
            "duration_ms": round((perf_counter() - start) * 1000, 3),
            "request_id": request_id,
            **failure,
        }
        level = logging.ERROR if response.status_code >= 500 else logging.INFO
        logger.log(level, "request", extra={"fields": fields})
        return response

    return logger
