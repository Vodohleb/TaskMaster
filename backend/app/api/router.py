from __future__ import annotations

from fastapi import APIRouter

from app.api.routes import admin, auth, tasks, users

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Авторизация"])
api_router.include_router(users.router, prefix="/users", tags=["Профиль"])
api_router.include_router(tasks.router, prefix="/tasks", tags=["Задачи"])
api_router.include_router(admin.router, prefix="/admin", tags=["Администрирование"])
