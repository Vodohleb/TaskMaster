from __future__ import annotations

from enum import StrEnum


class UserRole(StrEnum):
    """Роли пользователя. Роль admin даёт доступ к управлению пользователями."""

    USER = "user"
    ADMIN = "admin"


class TaskPriority(StrEnum):
    """Приоритет задачи."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class TaskStatus(StrEnum):
    """Вычисляемый статус задачи (не хранится в БД)."""

    TODO = "todo"
    DONE = "done"
    OVERDUE = "overdue"
