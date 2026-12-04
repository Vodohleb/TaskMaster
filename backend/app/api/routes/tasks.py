from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.api.deps import CurrentUser, DbSession
from app.core.enums import TaskPriority, UserRole
from app.crud import tasks as tasks_crud
from app.crud.tasks import TaskSort, TaskStatusFilter
from app.models.task import Task
from app.schemas.common import Message, Page
from app.schemas.task import TaskCreate, TaskRead, TaskStats, TaskUpdate

router = APIRouter()


async def _get_owned_task(
    session: DbSession, task_id: uuid.UUID, current_user: CurrentUser
) -> Task:
    """Администратор видит любую задачу, пользователь — только свою."""
    owner_scope = None if current_user.role == UserRole.ADMIN else current_user.id
    task = await tasks_crud.get(session, task_id, owner_id=owner_scope)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Задача не найдена"
        )
    return task


@router.get("", response_model=Page[TaskRead], summary="Список задач")
async def list_tasks(
    current_user: CurrentUser,
    session: DbSession,
    page: Annotated[int, Query(ge=1)] = 1,
    size: Annotated[int, Query(ge=1, le=100)] = 50,
    search: Annotated[str | None, Query(max_length=200)] = None,
    status_filter: Annotated[TaskStatusFilter, Query(alias="status")] = "all",
    priority: Annotated[TaskPriority | None, Query()] = None,
    tag: Annotated[str | None, Query(max_length=32)] = None,
    sort: Annotated[TaskSort, Query()] = "position",
    owner_id: Annotated[uuid.UUID | None, Query()] = None,
) -> Page[TaskRead]:
    if current_user.role != UserRole.ADMIN:
        owner_id = current_user.id

    items, total = await tasks_crud.list_tasks(
        session,
        owner_id=owner_id,
        offset=(page - 1) * size,
        limit=size,
        search=search,
        status=status_filter,
        priority=priority,
        tag=tag,
        sort=sort,
    )
    return Page.create(
        [TaskRead.model_validate(item) for item in items], total, page, size
    )


@router.get("/stats", response_model=TaskStats, summary="Статистика по задачам")
async def read_stats(
    current_user: CurrentUser,
    session: DbSession,
    owner_id: Annotated[uuid.UUID | None, Query()] = None,
) -> TaskStats:
    if current_user.role != UserRole.ADMIN:
        owner_id = current_user.id
    data = await tasks_crud.stats(session, owner_id or current_user.id)
    return TaskStats.model_validate(data)


@router.post(
    "",
    response_model=TaskRead,
    status_code=status.HTTP_201_CREATED,
    summary="Создать задачу",
)
async def create_task(
    payload: TaskCreate, current_user: CurrentUser, session: DbSession
) -> TaskRead:
    task = await tasks_crud.create(
        session,
        owner_id=current_user.id,
        title=payload.title,
        description=payload.description,
        priority=payload.priority,
        due_at=payload.due_at,
        tags=payload.tags,
    )
    return TaskRead.model_validate(task)


@router.post("/reorder", response_model=Message, summary="Изменить порядок задач")
async def reorder_tasks(
    ordered_ids: list[uuid.UUID], current_user: CurrentUser, session: DbSession
) -> Message:
    await tasks_crud.reorder(session, current_user.id, ordered_ids)
    return Message(detail="Порядок сохранён")


@router.delete(
    "/completed", response_model=Message, summary="Удалить выполненные задачи"
)
async def delete_completed(current_user: CurrentUser, session: DbSession) -> Message:
    removed = await tasks_crud.delete_completed(session, current_user.id)
    return Message(detail=f"Удалено задач: {removed}")


@router.get("/{task_id}", response_model=TaskRead, summary="Получить задачу")
async def read_task(
    task_id: uuid.UUID, current_user: CurrentUser, session: DbSession
) -> TaskRead:
    task = await _get_owned_task(session, task_id, current_user)
    return TaskRead.model_validate(task)


@router.patch("/{task_id}", response_model=TaskRead, summary="Обновить задачу")
async def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdate,
    current_user: CurrentUser,
    session: DbSession,
) -> TaskRead:
    task = await _get_owned_task(session, task_id, current_user)
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        return TaskRead.model_validate(task)
    updated = await tasks_crud.update(session, task, changes=changes)
    return TaskRead.model_validate(updated)


@router.post(
    "/{task_id}/toggle", response_model=TaskRead, summary="Переключить выполнение"
)
async def toggle_task(
    task_id: uuid.UUID, current_user: CurrentUser, session: DbSession
) -> TaskRead:
    task = await _get_owned_task(session, task_id, current_user)
    updated = await tasks_crud.update(
        session, task, changes={"is_completed": not task.is_completed}
    )
    return TaskRead.model_validate(updated)


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить задачу",
)
async def delete_task(
    task_id: uuid.UUID, current_user: CurrentUser, session: DbSession
) -> None:
    task = await _get_owned_task(session, task_id, current_user)
    await tasks_crud.delete_task(session, task)
