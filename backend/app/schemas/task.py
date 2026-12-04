from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.enums import TaskPriority, TaskStatus
from app.schemas.user import UserShort

MAX_TAGS = 10
TAG_MAX_LENGTH = 32

# Поля задачи, которые в БД объявлены NOT NULL: явный null для них запрещён.
NON_NULLABLE_FIELDS = frozenset({"title", "priority", "tags", "is_completed"})


def normalize_tags(tags: list[str]) -> list[str]:
    """Единое правило нормализации тегов для создания и обновления задачи."""
    result: list[str] = []
    for tag in tags:
        cleaned = tag.strip().lstrip("#").lower()
        if not cleaned:
            continue
        if len(cleaned) > TAG_MAX_LENGTH:
            raise ValueError(f"Тег длиннее {TAG_MAX_LENGTH} символов")
        if cleaned not in result:
            result.append(cleaned)
    return result


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    priority: TaskPriority = TaskPriority.MEDIUM
    due_at: datetime | None = None
    tags: list[str] = Field(default_factory=list, max_length=MAX_TAGS)

    @field_validator("title")
    @classmethod
    def _strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Название задачи не может быть пустым")
        return cleaned

    @field_validator("description")
    @classmethod
    def _normalize_description(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("tags")
    @classmethod
    def _validate_tags(cls, value: list[str]) -> list[str]:
        return normalize_tags(value)


class TaskCreate(TaskBase):
    """DTO создания задачи."""


class TaskUpdate(BaseModel):
    """DTO частичного обновления задачи."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    is_completed: bool | None = None
    priority: TaskPriority | None = None
    due_at: datetime | None = None
    tags: list[str] | None = Field(default=None, max_length=MAX_TAGS)

    @field_validator("title")
    @classmethod
    def _strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Название задачи не может быть пустым")
        return cleaned

    @field_validator("tags")
    @classmethod
    def _validate_tags(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return normalize_tags(value)

    @model_validator(mode="after")
    def _reject_explicit_null(self) -> TaskUpdate:
        """null допустим только для обнуляемых полей (description, due_at)."""
        for field in NON_NULLABLE_FIELDS & self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"Поле «{field}» не может быть null")
        return self


class TaskRead(BaseModel):
    """Представление задачи в API."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str | None
    is_completed: bool
    priority: TaskPriority
    status: TaskStatus
    due_at: datetime | None
    completed_at: datetime | None
    position: int
    tags: list[str]
    created_at: datetime
    updated_at: datetime
    owner: UserShort


class TaskStats(BaseModel):
    """Сводная статистика по задачам пользователя."""

    total: int
    completed: int
    active: int
    overdue: int
    high_priority: int
    completion_rate: float
    by_priority: dict[TaskPriority, int]
    by_tag: dict[str, int]
