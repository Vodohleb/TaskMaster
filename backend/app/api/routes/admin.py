from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select

from app.api.deps import AdminUser, DbSession
from app.api.mappers import to_user_read
from app.core.enums import UserRole
from app.core.security import generate_password
from app.crud import users as users_crud
from app.crud.tasks import overdue_condition
from app.models.task import Task
from app.models.user import User
from app.schemas.admin import AdminStats
from app.schemas.common import Page
from app.schemas.user import AdminPasswordReset, UserAdminUpdate, UserCreate, UserRead

router = APIRouter()


async def _guard_last_admin(
    session: DbSession, user: User, new_role: UserRole | None, new_is_active: bool | None
) -> None:
    """Нельзя лишить систему последнего активного администратора."""
    loses_admin = (
        user.role == UserRole.ADMIN
        and user.is_active
        and ((new_role is not None and new_role != UserRole.ADMIN) or new_is_active is False)
    )
    if loses_admin and await users_crud.count_admins(session) <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя изменить роль или заблокировать последнего администратора",
        )


async def _get_user_or_404(session: DbSession, user_id: uuid.UUID) -> User:
    user = await users_crud.get_by_id(session, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Пользователь не найден"
        )
    return user


@router.get("/stats", response_model=AdminStats, summary="Статистика системы")
async def read_stats(session: DbSession, _: AdminUser) -> AdminStats:
    now = datetime.now(UTC)
    week_ago = now - timedelta(days=7)

    users_row = (
        await session.execute(
            select(
                func.count(User.id),
                func.count(User.id).filter(User.is_active.is_(True)),
                func.count(User.id).filter(User.is_active.is_(False)),
                func.count(User.id).filter(User.role == UserRole.ADMIN),
                func.count(User.id).filter(User.created_at >= week_ago),
            )
        )
    ).one()

    tasks_row = (
        await session.execute(
            select(
                func.count(Task.id),
                func.count(Task.id).filter(Task.is_completed.is_(True)),
                func.count(Task.id).filter(overdue_condition(now)),
            )
        )
    ).one()

    users_total, users_active, users_blocked, users_admins, users_new_7d = (
        int(value or 0) for value in users_row
    )
    tasks_total, tasks_completed, tasks_overdue = (int(value or 0) for value in tasks_row)

    return AdminStats(
        users_total=users_total,
        users_active=users_active,
        users_blocked=users_blocked,
        users_admins=users_admins,
        users_new_7d=users_new_7d,
        tasks_total=tasks_total,
        tasks_active=tasks_total - tasks_completed,
        tasks_completed=tasks_completed,
        tasks_overdue=tasks_overdue,
    )


@router.get("/users", response_model=Page[UserRead], summary="Список пользователей")
async def list_users(
    session: DbSession,
    _: AdminUser,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 20,
    search: Annotated[str | None, Query(max_length=200)] = None,
    role: Annotated[UserRole | None, Query()] = None,
    is_active: Annotated[bool | None, Query()] = None,
) -> Page[UserRead]:
    users, total = await users_crud.list_users(
        session,
        offset=(page - 1) * size,
        limit=size,
        search=search,
        role=role,
        is_active=is_active,
    )
    counters = await users_crud.task_counters(session, [user.id for user in users])
    items = [to_user_read(user, counters.get(user.id)) for user in users]
    return Page.create(items, total, page, size)


@router.post(
    "/users",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Создать пользователя",
)
async def create_user(payload: UserCreate, session: DbSession, _: AdminUser) -> UserRead:
    if await users_crud.exists_email(session, payload.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Пользователь с таким email уже существует",
        )
    user = await users_crud.create(
        session,
        email=payload.email,
        full_name=payload.full_name,
        password=payload.password,
    )
    return to_user_read(user, (0, 0))


@router.get("/users/{user_id}", response_model=UserRead, summary="Получить пользователя")
async def read_user(
    user_id: uuid.UUID, session: DbSession, _: AdminUser
) -> UserRead:
    user = await _get_user_or_404(session, user_id)
    counters = (await users_crud.task_counters(session, [user.id])).get(user.id)
    return to_user_read(user, counters)


@router.patch(
    "/users/{user_id}", response_model=UserRead, summary="Изменить пользователя"
)
async def update_user(
    user_id: uuid.UUID,
    payload: UserAdminUpdate,
    session: DbSession,
    current_admin: AdminUser,
) -> UserRead:
    user = await _get_user_or_404(session, user_id)

    if user.id == current_admin.id:
        if payload.role is not None and payload.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Нельзя снять роль администратора с себя",
            )
        if payload.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Нельзя заблокировать собственную учётную запись",
            )

    await _guard_last_admin(session, user, payload.role, payload.is_active)

    if payload.email is not None and await users_crud.exists_email(
        session, payload.email, exclude_id=user.id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Этот email уже занят"
        )

    updated = await users_crud.update(
        session,
        user,
        email=payload.email,
        full_name=payload.full_name,
        role=payload.role,
        is_active=payload.is_active,
    )
    counters = (await users_crud.task_counters(session, [updated.id])).get(updated.id)
    return to_user_read(updated, counters)


@router.post(
    "/users/{user_id}/reset-password",
    response_model=AdminPasswordReset,
    summary="Сбросить пароль пользователя",
)
async def reset_password(
    user_id: uuid.UUID, session: DbSession, _: AdminUser
) -> AdminPasswordReset:
    user = await _get_user_or_404(session, user_id)
    temporary = generate_password()
    await users_crud.set_password(session, user, temporary)
    counters = (await users_crud.task_counters(session, [user.id])).get(user.id)
    return AdminPasswordReset(
        user=to_user_read(user, counters), temporary_password=temporary
    )


@router.delete(
    "/users/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить пользователя",
)
async def delete_user(
    user_id: uuid.UUID, session: DbSession, current_admin: AdminUser
) -> None:
    if user_id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нельзя удалить собственную учётную запись",
        )
    user = await _get_user_or_404(session, user_id)
    await _guard_last_admin(session, user, UserRole.USER, None)
    await users_crud.delete(session, user)
