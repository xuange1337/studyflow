from typing import Annotated, Literal, Self
from urllib.parse import urlparse

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

from backend.config import API_PREFIX


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore", hide_input_in_errors=True
    )

    app_env: Literal["development", "production"] = "development"
    secret_key: SecretStr = SecretStr("")
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    database_url: str = "sqlite:///./studyflow.db"
    api_prefix: str = Field(default=API_PREFIX, pattern=r"^/[a-z0-9-]+(/[a-z0-9-]+)*$")
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )

    @field_validator("database_url")
    @classmethod
    def sqlite_url(cls, value: str) -> str:
        """Отклоняет неизвестные типы БД и некорректный адрес."""
        try:
            url = make_url(value)
        except ArgumentError:
            raise ValueError("DATABASE_URL должна быть адресом SQLite") from None
        if url.drivername not in {"sqlite", "sqlite+pysqlite"}:
            raise ValueError("DATABASE_URL должна быть адресом SQLite")
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: object) -> object:
        """Преобразует список источников из значений через запятую."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("cors_origins")
    @classmethod
    def validate_origins(cls, value: list[str]) -> list[str]:
        """Разрешает только явно указанные HTTP(S)-источники."""
        for origin in value:
            url = urlparse(origin)
            if (
                url.scheme not in {"http", "https"}
                or not url.hostname
                or url.path
                or url.query
                or url.fragment
                or url.username is not None
                or url.password is not None
            ):
                raise ValueError("CORS_ORIGINS: укажи источники в формате http(s)://host[:port]")
            try:
                _ = url.port
            except ValueError:
                raise ValueError("CORS_ORIGINS: некорректный порт") from None
        return value

    @model_validator(mode="after")
    def require_secret(self) -> Self:
        """Требует отдельный секрет для запуска в production."""
        key = self.secret_key.get_secret_value()
        if self.app_env == "production" and (
            len(key.strip()) < 32 or key.lower().startswith(("change-me", "replace-me"))
        ):
            raise ValueError("SECRET_KEY в production должен содержать минимум 32 символа")
        return self
