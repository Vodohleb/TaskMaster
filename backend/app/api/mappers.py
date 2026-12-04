from __future__ import annotations

from app.models.user import User
from app.schemas.user import UserRead


def to_user_read(user: User, counters: tuple[int, int] | None = None) -> UserRead:
    """ORM User -> DTO с опциональными счётчиками задач."""
    data = UserRead.model_validate(user)
    if counters is None:
        return data
    return data.model_copy(
        update={"tasks_total": counters[0], "tasks_completed": counters[1]}
    )
