from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Literal

from sqlalchemy import Select, and_, delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql.elements import ColumnElement

from app.core.enums import TaskPriority
from app.db.text import fold
from app.models.task import Task

TaskStatusFilter = Literal["all", "active", "completed", "overdue"]
TaskSort = Literal["created_at", "-created_at", "due_at", "-due_at", "priority", "position"]


def overdue_condition(now: datetime | None = None) -> ColumnElement[bool]:
    """Единое определение «просрочено» для списка и всех запросов статистики."""
    moment = now or datetime.now(UTC)
    return and_(
        Task.is_completed.is_(False),
        Task.due_at.is_not(None),
        Task.due_at < moment,
    )

# Поля задачи, которые нельзя обнулить (в БД объявлены NOT NULL).
_NON_NULLABLE_FIELDS = frozenset({"title", "priority", "tags", "is_completed"})

_SORT_COLUMNS = {
    "created_at": Task.created_at.asc(),
    "-created_at": Task.created_at.desc(),
    "due_at": Task.due_at.asc().nulls_last(),
    "-due_at": Task.due_at.desc().nulls_last(),
    "priority": Task.priority.desc(),
    "position": Task.position.asc(),
}


async def get(
    session: AsyncSession, task_id: uuid.UUID, owner_id: uuid.UUID | None = None
) -> Task | None:
    """owner_id=None — без ограничения владельца (для администратора)."""
    stmt = select(Task).where(Task.id == task_id)
    if owner_id is not None:
        stmt = stmt.where(Task.owner_id == owner_id)
    return await session.scalar(stmt)


def _apply_filters(
    stmt: Select,
    *,
    owner_id: uuid.UUID | None,
    search: str | None,
    status: TaskStatusFilter,
    priority: TaskPriority | None,
    tag: str | None,
) -> Select:
    if owner_id is not None:
        stmt = stmt.where(Task.owner_id == owner_id)
    if search:
        pattern = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                fold(Task.title).like(pattern),
                fold(func.coalesce(Task.description, "")).like(pattern),
            )
        )
    if status == "active":
        stmt = stmt.where(Task.is_completed.is_(False))
    elif status == "completed":
        stmt = stmt.where(Task.is_completed.is_(True))
    elif status == "overdue":
        stmt = stmt.where(overdue_condition())
    if priority is not None:
        stmt = stmt.where(Task.priority == priority)
    if tag:
        stmt = stmt.where(Task.tags.any(tag.strip().lstrip("#").lower()))
    return stmt


async def list_tasks(
    session: AsyncSession,
    *,
    owner_id: uuid.UUID | None = None,
    offset: int = 0,
    limit: int = 20,
    search: str | None = None,
    status: TaskStatusFilter = "all",
    priority: TaskPriority | None = None,
    tag: str | None = None,
    sort: TaskSort = "position",
) -> tuple[list[Task], int]:
    base = _apply_filters(
        select(Task),
        owner_id=owner_id,
        search=search,
        status=status,
        priority=priority,
        tag=tag,
    )
    total = int(
        await session.scalar(select(func.count()).select_from(base.subquery())) or 0
    )
    stmt = (
        base.order_by(
            Task.is_completed.asc(),
            _SORT_COLUMNS[sort],
            Task.created_at.desc(),
        )
        .offset(offset)
        .limit(limit)
    )
    items = list((await session.scalars(stmt)).unique().all())
    return items, total


async def create(
    session: AsyncSession,
    *,
    owner_id: uuid.UUID,
    title: str,
    description: str | None = None,
    priority: TaskPriority = TaskPriority.MEDIUM,
    due_at: datetime | None = None,
    tags: list[str] | None = None,
) -> Task:
    min_position = await session.scalar(
        select(func.coalesce(func.min(Task.position), 0)).where(
            Task.owner_id == owner_id
        )
    )
    task = Task(
        owner_id=owner_id,
        title=title,
        description=description,
        priority=priority,
        due_at=due_at,
        tags=tags or [],
        position=int(min_position or 0) - 1,
    )
    session.add(task)
    await session.commit()
    await session.refresh(task)
    return task


async def update(
    session: AsyncSession,
    task: Task,
    *,
    changes: dict[str, object],
) -> Task:
    if "is_completed" in changes:
        completed = changes.pop("is_completed")
        # None означает «поле не задано» и не должен снимать выполнение.
        if isinstance(completed, bool):
            task.is_completed = completed
            task.completed_at = datetime.now(UTC) if completed else None
    for field, value in changes.items():
        # None для NOT NULL-полей отклоняется на уровне DTO, но защищаемся и здесь.
        if value is None and field in _NON_NULLABLE_FIELDS:
            continue
        setattr(task, field, value)
    await session.commit()
    await session.refresh(task)
    return task


async def delete_task(session: AsyncSession, task: Task) -> None:
    await session.delete(task)
    await session.commit()


async def delete_completed(session: AsyncSession, owner_id: uuid.UUID) -> int:
    result = await session.execute(
        delete(Task).where(Task.owner_id == owner_id, Task.is_completed.is_(True))
    )
    await session.commit()
    return int(result.rowcount or 0)


def stats_summary_stmt(owner_id: uuid.UUID) -> Select:
    """Счётчики: всего / выполнено / просрочено / с высоким приоритетом."""
    now = datetime.now(UTC)
    return select(
        func.count(Task.id),
        func.count(Task.id).filter(Task.is_completed.is_(True)),
        func.count(Task.id).filter(overdue_condition(now)),
        func.count(Task.id).filter(Task.priority == TaskPriority.HIGH),
    ).where(Task.owner_id == owner_id)


def stats_by_priority_stmt(owner_id: uuid.UUID) -> Select:
    return (
        select(Task.priority, func.count(Task.id))
        .where(Task.owner_id == owner_id)
        .group_by(Task.priority)
    )


def stats_by_tag_stmt(owner_id: uuid.UUID) -> Select:
    tag = func.unnest(Task.tags).label("tag")
    return (
        select(tag, func.count(Task.id))
        .where(Task.owner_id == owner_id)
        .group_by(tag)
        .order_by(func.count(Task.id).desc(), tag.asc())
        .limit(12)
    )


async def stats(session: AsyncSession, owner_id: uuid.UUID) -> dict[str, object]:
    summary = (await session.execute(stats_summary_stmt(owner_id))).one()
    total, completed, overdue, high_priority = (int(value or 0) for value in summary)

    by_priority = dict.fromkeys(TaskPriority, 0)
    for priority, count in (await session.execute(stats_by_priority_stmt(owner_id))).all():
        by_priority[priority] = int(count)

    by_tag_rows = (await session.execute(stats_by_tag_stmt(owner_id))).all()

    return {
        "total": total,
        "completed": completed,
        "active": total - completed,
        "overdue": overdue,
        "high_priority": high_priority,
        "completion_rate": round(completed / total * 100, 1) if total else 0.0,
        "by_priority": by_priority,
        "by_tag": {tag: int(count) for tag, count in by_tag_rows},
    }


async def reorder(
    session: AsyncSession, owner_id: uuid.UUID, ordered_ids: list[uuid.UUID]
) -> None:
    tasks = list(
        (
            await session.scalars(
                select(Task).where(
                    Task.owner_id == owner_id, Task.id.in_(ordered_ids)
                )
            )
        ).all()
    )
    positions = {task_id: index for index, task_id in enumerate(ordered_ids)}
    for task in tasks:
        task.position = positions[task.id]
    await session.commit()
