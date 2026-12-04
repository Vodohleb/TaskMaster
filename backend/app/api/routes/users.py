from __future__ import annotations

from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentUser, DbSession
from app.api.mappers import to_user_read
from app.core.security import verify_password
from app.crud import users as users_crud
from app.schemas.common import Message
from app.schemas.user import PasswordChange, ProfileUpdate, UserRead

router = APIRouter()


@router.get("/me", response_model=UserRead, summary="Текущий пользователь")
async def read_me(current_user: CurrentUser, session: DbSession) -> UserRead:
    counters = (await users_crud.task_counters(session)).get(current_user.id)
    return to_user_read(current_user, counters)


@router.patch("/me", response_model=UserRead, summary="Обновить свой профиль")
async def update_me(
    payload: ProfileUpdate, current_user: CurrentUser, session: DbSession
) -> UserRead:
    if payload.email is not None and await users_crud.exists_email(
        session, payload.email, exclude_id=current_user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Этот email уже занят",
        )
    user = await users_crud.update(
        session,
        current_user,
        email=payload.email,
        full_name=payload.full_name,
    )
    counters = (await users_crud.task_counters(session, [user.id])).get(user.id)
    return to_user_read(user, counters)


@router.post(
    "/me/password", response_model=Message, summary="Сменить свой пароль"
)
async def change_password(
    payload: PasswordChange, current_user: CurrentUser, session: DbSession
) -> Message:
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Текущий пароль указан неверно",
        )
    if payload.current_password == payload.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Новый пароль не должен совпадать с текущим",
        )
    await users_crud.set_password(session, current_user, payload.new_password)
    return Message(detail="Пароль обновлён")
