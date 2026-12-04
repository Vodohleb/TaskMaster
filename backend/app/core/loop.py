from __future__ import annotations

import asyncio
import selectors
import sys


def selector_loop_factory() -> asyncio.AbstractEventLoop:
    """Event loop, совместимый с psycopg3 в async-режиме.

    На Windows политика asyncio по умолчанию (а также uvicorn без --reload
    и без --workers) создаёт ProactorEventLoop, который psycopg в async-режиме
    не поддерживает: он падает с
    `psycopg.InterfaceError: Psycopg cannot use the 'ProactorEventLoop'`.

    Функция используется:
      * в alembic/env.py и app/scripts/create_admin.py — как loop_factory
        для asyncio.run();
      * как фабрика цикла для uvicorn:
        `uvicorn app.main:app --loop app.core.loop:selector_loop_factory`.
    """
    if sys.platform == "win32":
        return asyncio.SelectorEventLoop(selectors.SelectSelector())
    return asyncio.new_event_loop()
