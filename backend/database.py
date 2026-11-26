import sqlite3

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import Session, sessionmaker


def make_engine(database_url: str) -> Engine:
    """Открывает SQLite с проверкой внешних ключей и транзакциями для чтения."""
    url = make_url(database_url)
    if url.get_backend_name() != "sqlite":
        raise ValueError("DATABASE_URL должна указывать на SQLite")
    engine = create_engine(url, connect_args={"autocommit": False, "check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection: sqlite3.Connection, _: object) -> None:
        original = connection.autocommit
        connection.autocommit = True
        try:
            connection.execute("PRAGMA foreign_keys=ON").close()
        finally:
            connection.autocommit = original

    return engine


def make_sessions(engine: Engine) -> sessionmaker[Session]:
    """Создаёт фабрику сессий, доступную обработчикам запросов."""
    return sessionmaker(engine, expire_on_commit=False)
