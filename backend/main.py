from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from backend.api.router import router
from backend.config import API_PREFIX, APP_TITLE
from backend.database import make_engine, make_sessions
from backend.errors import register_handlers
from backend.models.study import Base


def create_app(database_url: str = "sqlite:///./studyflow.db") -> FastAPI:
    """Собирает приложение и открывает SQLite на время его работы."""
    engine = make_engine(database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        Base.metadata.create_all(engine)
        app.state.sessions = make_sessions(engine)
        yield
        engine.dispose()

    app = FastAPI(title=APP_TITLE, version="0.2.0", lifespan=lifespan)
    app.include_router(router, prefix=API_PREFIX)
    register_handlers(app)
    return app


app = create_app()
