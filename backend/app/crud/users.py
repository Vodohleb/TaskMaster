from __future__ import annotations

import uuid
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import Select, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import UserRole
from app.core.security import hash_password
from app.db.text import fold
from app.models.task import Task
from app.models.user import User


async def get_by_id(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    return await session.get(User, user_id)


async def get_by_email(session: AsyncSession, email: str) -> User | None:
    # email хранится в нижнем регистре (см. create/update), поэтому сравнение
    # напрямую использует уникальный индекс uq_users_email.
    stmt = select(User).where(User.email == email.strip().lower())
    return await session.scalar(stmt)


async def exists_email(
    session: AsyncSession, email: str, exclude_id: uuid.UUID | None = None
) -> bool:
    stmt = select(User.id).where(User.email == email.strip().lower())
    if exclude_id is not None:
        stmt = stmt.where(User.id != exclude_id)
    return await session.scalar(stmt) is not None


def _apply_filters(
    stmt: Select,
    search: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> Select:
    if search:
        pattern = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                fold(User.email).like(pattern),
                fold(User.full_name).like(pattern),
            )
        )
    if role is not None:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)
    return stmt


async def list_users(
    session: AsyncSession,
    *,
    offset: int = 0,
    limit: int = 20,
    search: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> tuple[list[User], int]:
    base = _apply_filters(select(User), search, role, is_active)
    total = await session.scalar(
        select(func.count()).select_from(base.subquery())
    )
    stmt = (
        base.order_by(User.created_at.desc()).offset(offset).limit(limit)
    )
    users = list((await session.scalars(stmt)).all())
    return users, int(total or 0)


async def create(
    session: AsyncSession,
    *,
    email: str,
    full_name: str,
    password: str,
    role: UserRole = UserRole.USER,
    is_active: bool = True,
) -> User:
    user = User(
        email=email.strip().lower(),
        full_name=full_name.strip(),
        hashed_password=hash_password(password),
        role=role,
        is_active=is_active,
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


async def update(
    session: AsyncSession,
    user: User,
    *,
    email: str | None = None,
    full_name: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> User:
    if email is not None:
        user.email = email.strip().lower()
    if full_name is not None:
        user.full_name = full_name.strip()
    if role is not None:
        user.role = role
    if is_active is not None:
        user.is_active = is_active
    await session.commit()
    await session.refresh(user)
    return user


async def set_password(session: AsyncSession, user: User, password: str) -> User:
    user.hashed_password = hash_password(password)
    await session.commit()
    await session.refresh(user)
    return user


async def touch_last_login(session: AsyncSession, user: User) -> None:
    user.last_login_at = datetime.now(UTC)
    await session.commit()
    # updated_at объявлен с onupdate=func.now(), поэтому после UPDATE его новое
    # значение неизвестно ORM и помечено устаревшим. Без обновления объекта
    # сериализация в DTO вызовет ленивую загрузку и MissingGreenlet в async.
    await session.refresh(user)


async def delete(session: AsyncSession, user: User) -> None:
    await session.delete(user)
    await session.commit()


async def count_admins(session: AsyncSession) -> int:
    return int(
        await session.scalar(
            select(func.count())
            .select_from(User)
            .where(User.role == UserRole.ADMIN, User.is_active.is_(True))
        )
        or 0
    )


async def task_counters(
    session: AsyncSession, owner_ids: Sequence[uuid.UUID] | None = None
) -> dict[uuid.UUID, tuple[int, int]]:
    """owner_id -> (всего задач, выполнено).

    owner_ids ограничивает агрегат нужными пользователями, чтобы не считать
    счётчики по всей таблице задач.
    """
    if owner_ids is not None and not owner_ids:
        return {}
    stmt = select(
        Task.owner_id,
        func.count(Task.id),
        func.count(Task.id).filter(Task.is_completed.is_(True)),
    ).group_by(Task.owner_id)
    if owner_ids is not None:
        stmt = stmt.where(Task.owner_id.in_(owner_ids))
    rows = (await session.execute(stmt)).all()
    return {row[0]: (int(row[1]), int(row[2])) for row in rows}
