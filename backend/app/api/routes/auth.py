from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import CurrentUser, DbSession, unauthorized_error
from app.core.config import settings
from app.core.enums import UserRole
from app.core.security import (
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    verify_password,
)
from app.crud import users as users_crud
from app.schemas.auth import (
    AuthResult,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenPair,
)
from app.schemas.common import Message
from app.schemas.user import UserRead

router = APIRouter()


def _issue_tokens(user_id: uuid.UUID, role: UserRole) -> TokenPair:
    return TokenPair(
        access_token=create_access_token(user_id, role=role.value),
        refresh_token=create_refresh_token(user_id),
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


@router.post(
    "/register",
    response_model=AuthResult,
    status_code=status.HTTP_201_CREATED,
    summary="Регистрация нового пользователя",
)
async def register(payload: RegisterRequest, session: DbSession) -> AuthResult:
    if await users_crud.exists_email(session, payload.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Пользователь с таким email уже зарегистрирован",
        )
    user = await users_crud.create(
        session,
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
        role=UserRole.USER,
    )
    return AuthResult(
        **_issue_tokens(user.id, user.role).model_dump(),
        user=UserRead.model_validate(user),
    )


async def _authenticate(
    session: DbSession, email: str, password: str
):
    user = await users_crud.get_by_email(session, email)
    if user is None or not verify_password(password, user.hashed_password):
        raise unauthorized_error("Неверный email или пароль")
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Учётная запись заблокирована",
        )
    await users_crud.touch_last_login(session, user)
    return user


@router.post("/login", response_model=AuthResult, summary="Вход по email и паролю")
async def login(payload: LoginRequest, session: DbSession) -> AuthResult:
    user = await _authenticate(session, payload.email, payload.password)
    return AuthResult(
        **_issue_tokens(user.id, user.role).model_dump(),
        user=UserRead.model_validate(user),
    )


@router.post(
    "/token",
    response_model=TokenPair,
    summary="Вход для Swagger UI (OAuth2 password flow)",
    include_in_schema=True,
)
async def login_form(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], session: DbSession
) -> TokenPair:
    user = await _authenticate(session, form.username, form.password)
    return _issue_tokens(user.id, user.role)


@router.post("/refresh", response_model=TokenPair, summary="Обновление пары токенов")
async def refresh(payload: RefreshRequest, session: DbSession) -> TokenPair:
    try:
        decoded = decode_token(payload.refresh_token, expected_type="refresh")
        user_id = uuid.UUID(str(decoded["sub"]))
    except (TokenError, ValueError) as exc:
        raise unauthorized_error(str(exc) or "Некорректный refresh-токен") from exc

    user = await users_crud.get_by_id(session, user_id)
    if user is None or not user.is_active:
        raise unauthorized_error("Пользователь не найден или заблокирован")
    return _issue_tokens(user.id, user.role)


@router.post("/logout", response_model=Message, summary="Выход (клиент удаляет токены)")
async def logout(current_user: CurrentUser) -> Message:
    return Message(detail="Вы вышли из системы")
