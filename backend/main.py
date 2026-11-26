from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from time import monotonic

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from backend.api.health import router as health_router
from backend.api.router import router
from backend.config import APP_TITLE, APP_VERSION
from backend.database import make_engine, make_sessions
from backend.errors import register_handlers
from backend.models.study import Base
from backend.observability import install_logging
from backend.settings import Settings


def create_app(database_url: str | None = None, *, settings: Settings | None = None) -> FastAPI:
    """Собирает приложение и проверяет SQLite при старте и в запросах готовности."""
    config = settings if settings is not None else Settings()
    engine = make_engine(database_url if database_url is not None else config.database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.started_at = monotonic()
        try:
            try:
                Base.metadata.create_all(engine)
            except SQLAlchemyError as exc:
                logger.error(
                    "database_initialization_failed",
                    extra={"fields": {"error_type": type(exc).__name__}},
                )
            yield
        finally:
            engine.dispose()

    app = FastAPI(title=APP_TITLE, version=APP_VERSION, lifespan=lifespan)
    app.state.engine = engine
    app.state.started_at = monotonic()
    app.state.sessions = make_sessions(engine)
    app.include_router(health_router, prefix=config.api_prefix)
    app.include_router(router, prefix=config.api_prefix)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=config.cors_origins,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
        expose_headers=["X-Total-Count", "X-Request-ID"],
    )
    register_handlers(app)
    logger = install_logging(app, config)
    return app


app = create_app()
