from __future__ import annotations

from pydantic import BaseModel, EmailStr, Field

from app.schemas.user import PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, UserRead


class LoginRequest(BaseModel):
    """Вход по email и паролю."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=PASSWORD_MAX_LENGTH)


class RegisterRequest(BaseModel):
    """Самостоятельная регистрация."""

    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=PASSWORD_MIN_LENGTH, max_length=PASSWORD_MAX_LENGTH)


class RefreshRequest(BaseModel):
    """Обновление пары токенов."""

    refresh_token: str = Field(min_length=10)


class AccessToken(BaseModel):
    """Только access-токен."""

    access_token: str
    token_type: str = "bearer"
    expires_in: int


class TokenPair(AccessToken):
    """Пара access + refresh токенов."""

    refresh_token: str


class AuthResult(TokenPair):
    """Ответ на вход/регистрацию: токены + профиль пользователя."""

    user: UserRead
