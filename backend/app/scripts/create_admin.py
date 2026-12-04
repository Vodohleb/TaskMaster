"""Создание (или повышение) первого администратора.

Запуск из каталога backend:

    py -m app.scripts.create_admin
    py -m app.scripts.create_admin --email admin@example.com --password secret123

Если пароль не передан ни в --password, ни в FIRST_ADMIN_PASSWORD, скрипт
генерирует случайный и печатает его один раз.
"""

from __future__ import annotations

import argparse
import asyncio

from app.core.config import settings
from app.core.enums import UserRole
from app.core.loop import selector_loop_factory
from app.core.security import generate_password
from app.crud import users as users_crud
from app.db.base import Base
from app.db.session import async_session_factory, engine


async def _ensure_schema() -> None:
    from app import models as _models  # noqa: F401  (регистрация моделей)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


async def create_admin(
    email: str, password: str, full_name: str, *, generated: bool = False
) -> None:
    await _ensure_schema()
    async with async_session_factory() as session:
        user = await users_crud.get_by_email(session, email)
        if user is None:
            user = await users_crud.create(
                session,
                email=email,
                full_name=full_name,
                password=password,
                role=UserRole.ADMIN,
            )
            print(f"[+] Создан администратор: {user.email}")
        else:
            user.role = UserRole.ADMIN
            user.is_active = True
            await users_crud.set_password(session, user, password)
            print(
                f"[~] Пользователь {user.email} повышен до администратора, "
                "пароль обновлён"
            )

        if generated:
            print()
            print(f"    Временный пароль: {password}")
            print("    Смените его после первого входа в разделе «Профиль».")

    await engine.dispose()


async def main() -> None:
    parser = argparse.ArgumentParser(description="Создать администратора")
    parser.add_argument("--email", default=settings.FIRST_ADMIN_EMAIL)
    parser.add_argument(
        "--password",
        default=settings.FIRST_ADMIN_PASSWORD,
        help="Если не указан, будет сгенерирован случайный пароль",
    )
    parser.add_argument("--full-name", default=settings.FIRST_ADMIN_FULL_NAME)
    args = parser.parse_args()

    password = args.password or generate_password()
    await create_admin(
        args.email,
        password,
        args.full_name,
        generated=not args.password,
    )


if __name__ == "__main__":
    # loop_factory обязателен на Windows: psycopg не работает в ProactorEventLoop.
    asyncio.run(main(), loop_factory=selector_loop_factory)
