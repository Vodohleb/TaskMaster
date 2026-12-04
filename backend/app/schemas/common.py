from __future__ import annotations

import math
from collections.abc import Sequence

from pydantic import BaseModel, ConfigDict, Field, computed_field


class Message(BaseModel):
    """Простой текстовый ответ."""

    detail: str


class Page[T](BaseModel):
    """Универсальная страница пагинации."""

    model_config = ConfigDict(from_attributes=True)

    items: list[T]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    size: int = Field(ge=1)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def pages(self) -> int:
        return max(1, math.ceil(self.total / self.size)) if self.size else 1

    @classmethod
    def create(cls, items: Sequence[T], total: int, page: int, size: int) -> Page[T]:
        return cls(items=list(items), total=total, page=page, size=size)
