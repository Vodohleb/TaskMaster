from __future__ import annotations

from pydantic import BaseModel


class AdminStats(BaseModel):
    """Сводная статистика по всей системе (только для администратора)."""

    users_total: int
    users_active: int
    users_blocked: int
    users_admins: int
    users_new_7d: int
    tasks_total: int
    tasks_active: int
    tasks_completed: int
    tasks_overdue: int
