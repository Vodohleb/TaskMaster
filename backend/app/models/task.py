from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

import sqlalchemy as sa
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import TaskPriority, TaskStatus
from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:  # pragma: no cover
    from app.models.user import User


class Task(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Задача, принадлежащая пользователю."""

    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_owner_completed", "owner_id", "is_completed"),
        Index("ix_tasks_owner_due_at", "owner_id", "due_at"),
    )

    owner_id: Mapped[Uuid] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_completed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default="false", nullable=False
    )
    priority: Mapped[TaskPriority] = mapped_column(
        sa.Enum(
            TaskPriority,
            name="task_priority",
            native_enum=True,
            validate_strings=True,
            values_callable=lambda enum_cls: [member.value for member in enum_cls],
        ),
        default=TaskPriority.MEDIUM,
        server_default=TaskPriority.MEDIUM.value,
        nullable=False,
    )
    due_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    position: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", nullable=False
    )
    tags: Mapped[list[str]] = mapped_column(
        ARRAY(String(32)), default=list, server_default="{}", nullable=False
    )

    owner: Mapped[User] = relationship(back_populates="tasks", lazy="joined")

    @property
    def is_overdue(self) -> bool:
        if self.is_completed or self.due_at is None:
            return False
        due_at = self.due_at
        if due_at.tzinfo is None:
            due_at = due_at.replace(tzinfo=UTC)
        return due_at < datetime.now(UTC)

    @property
    def status(self) -> TaskStatus:
        if self.is_completed:
            return TaskStatus.DONE
        if self.is_overdue:
            return TaskStatus.OVERDUE
        return TaskStatus.TODO

    def __repr__(self) -> str:  # pragma: no cover
        return f"<Task id={self.id} title={self.title!r} done={self.is_completed}>"
