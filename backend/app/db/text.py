from __future__ import annotations

from sqlalchemy import ColumnElement, func

# Коллация ICU с Unicode-регистронезависимостью. Нужна потому, что при
# LC_CTYPE=C (например, initdb --locale=C на Windows или база с datctype=C)
# встроенный lower() не приводит кириллицу к нижнему регистру, и поиск
# молча не находит ничего. ICU-коллации есть в любой современной сборке
# PostgreSQL (PostgreSQL 10+).
SEARCH_COLLATION = "und-x-icu"


def fold(expression: ColumnElement[str]) -> ColumnElement[str]:
    """lower() с Unicode-коллацией: регистронезависимый поиск для любого языка."""
    return func.lower(expression.collate(SEARCH_COLLATION))
