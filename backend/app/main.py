from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app import __version__
from app.api.router import api_router
from app.core.config import settings
from app.db.base import Base
from app.db.session import engine

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger("app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Запуск %s v%s", settings.PROJECT_NAME, __version__)
    if settings.AUTO_CREATE_TABLES:
        from app import models as _models  # noqa: F401  (регистрация моделей)

        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.warning("AUTO_CREATE_TABLES включён — таблицы созданы через metadata")
    yield
    await engine.dispose()
    logger.info("Приложение остановлено")


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.PROJECT_NAME,
        version=__version__,
        description=(
            "API задачника: JWT-авторизация, личные задачи, "
            "администрирование пользователей."
        ),
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/health", tags=["Служебные"], summary="Проверка живости")
    async def health() -> dict[str, str]:
        return {"status": "ok", "version": __version__}

    @app.get("/health/db", tags=["Служебные"], summary="Проверка подключения к БД")
    async def health_db() -> JSONResponse:
        try:
            async with engine.connect() as conn:
                await conn.execute(text("SELECT 1"))
        except Exception as exc:  # pragma: no cover
            # Детали подключения остаются только в логах: роут публичный.
            logger.error("Проверка БД не прошла: %s", exc)
            return JSONResponse(status_code=503, content={"status": "error"})
        return JSONResponse(content={"status": "ok", "database": "postgresql"})

    return app


app = create_app()
