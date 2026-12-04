from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]

MIN_SECRET_KEY_LENGTH = 32
# Значения, которые легко подделать: приложение должно отказаться стартовать с ними.
_FORBIDDEN_SECRET_KEYS = frozenset(
    {
        "change-me-in-production",
        "change-me-in-production-please-use-long-random-string",
        "secret",
        "dev",
    }
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # --- Приложение ---
    PROJECT_NAME: str = "Tasker API"
    API_V1_PREFIX: str = "/api/v1"
    DEBUG: bool = False

    # --- База данных (PostgreSQL) ---
    DATABASE_URL: str = (
        "postgresql+psycopg://tasker:tasker@localhost:5432/tasker"
    )
    DB_ECHO: bool = False
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    # Создавать таблицы при старте приложения (в разработке; в прод — только Alembic).
    AUTO_CREATE_TABLES: bool = False

    # --- Безопасность / JWT ---
    # Обязательно задайте свой ключ в .env:
    #   py -c "import secrets; print(secrets.token_urlsafe(64))"
    SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    BCRYPT_ROUNDS: int = 12

    # --- CORS ---
    # Список через запятую: CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
    CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # --- Первый администратор (создаётся скриптом) ---
    FIRST_ADMIN_EMAIL: str = "admin@example.com"
    # Пустая строка (по умолчанию) — скрипт сгенерирует случайный пароль и напечатает его.
    FIRST_ADMIN_PASSWORD: str = ""
    FIRST_ADMIN_FULL_NAME: str = "Администратор"

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return []
            if stripped.startswith("["):
                return value
            return [item.strip() for item in stripped.split(",") if item.strip()]
        return value

    @model_validator(mode="after")
    def _validate_secret_key(self) -> Settings:
        key = self.SECRET_KEY.strip()
        if not key:
            raise ValueError(
                "SECRET_KEY не задан. Сгенерируйте ключ командой "
                'py -c "import secrets; print(secrets.token_urlsafe(64))" '
                "и добавьте его в backend/.env"
            )
        if key in _FORBIDDEN_SECRET_KEYS or len(key) < MIN_SECRET_KEY_LENGTH:
            raise ValueError(
                f"SECRET_KEY слишком предсказуемый или короче "
                f"{MIN_SECRET_KEY_LENGTH} символов — сгенерируйте новый ключ"
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
