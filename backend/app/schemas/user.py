from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.enums import UserRole

PASSWORD_MIN_LENGTH = 8
PASSWORD_MAX_LENGTH = 128


class UserCreate(BaseModel):
    """DTO для регистрации / создания пользователя."""

    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)

    @field_validator("full_name")
    @classmethod
    def _strip_full_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Имя должно содержать минимум 2 символа")
        return cleaned


class UserShort(BaseModel):
    """Краткое представление пользователя (вложенные объекты)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    role: UserRole


class UserRead(UserShort):
    """Полное представление пользователя для API."""

    is_active: bool
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    tasks_total: int = 0
    tasks_completed: int = 0


class ProfileUpdate(BaseModel):
    """Обновление собственного профиля."""

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None


class PasswordChange(BaseModel):
    """Смена собственного пароля."""

    current_password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)
    new_password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)


class UserAdminUpdate(BaseModel):
    """Изменение пользователя администратором."""

    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    role: UserRole | None = None
    is_active: bool | None = None


class AdminPasswordReset(BaseModel):
    """Результат сброса пароля администратором."""

    user: UserRead
    temporary_password: str
