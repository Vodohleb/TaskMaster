# Tasker — задачник (FastAPI + React + PostgreSQL)

Личный трекер задач с обязательной авторизацией, ролями и админ-панелью.
Модели БД и DTO разделены, вся типизация — TypeScript на фронте и Pydantic v2 на бэке.

## Стек

**Backend**
- FastAPI + Uvicorn
- SQLAlchemy 2.0 (async) + `psycopg` 3
- PostgreSQL 16
- Alembic (миграции)
- Pydantic v2 / pydantic-settings (DTO + конфиг)
- JWT (`PyJWT`, HS256) + bcrypt (access 30 мин / refresh 7 дней)

**Frontend**
- React 19 + TypeScript + Vite 7
- Tailwind CSS 3 + shadcn/ui-подход (Radix UI primitives + CVA)
- TanStack Query (данные), Zustand (состояние авторизации)
- React Router 7, Framer Motion (анимации), Sonner (тосты), Lucide (иконки)
- Тёмная/светлая тема, glassmorphism, aurora-градиенты

## Структура

```
PROJECT/
├── backend/
│   ├── alembic/                    миграции
│   │   └── versions/0001_initial_schema.py
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py             зависимости: текущий пользователь, require_admin
│   │   │   ├── mappers.py          ORM -> DTO
│   │   │   ├── router.py
│   │   │   └── routes/             auth, users, tasks, admin
│   │   ├── core/                   config, security, enums, loop (event loop для psycopg)
│   │   ├── crud/                   доступ к данным (users, tasks)
│   │   ├── db/                     Base, engine, session, text (ICU-коллация для поиска)
│   │   ├── models/                 модели БД: User, Task
│   │   ├── schemas/                DTO: auth, user, task, admin, common
│   │   ├── scripts/create_admin.py создание администратора
│   │   └── main.py
│   ├── scripts/e2e_check.py        сквозная проверка API (stdlib, без зависимостей)
│   ├── .env.example
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/endpoints.ts        типизированные вызовы API
│   │   ├── components/             ui/ (shadcn-стиль), layout/, tasks/, admin/, common/
│   │   ├── hooks/                  React Query хуки
│   │   ├── lib/                    api-клиент, tokens, format, constants, utils
│   │   ├── pages/                  Login, Register, Tasks, Profile, Admin, NotFound
│   │   ├── store/auth.ts           Zustand-стор авторизации
│   │   └── types/api.ts            TS-типы, повторяющие DTO бэкенда
│   ├── .env.example
│   └── vite.config.ts              alias @/ + прокси /api -> 127.0.0.1:8000
├── docker-compose.yml              PostgreSQL для локальной разработки
└── .env.example
```

## Модель данных

**users**

| поле | тип | примечание |
|---|---|---|
| id | UUID | PK |
| email | varchar(255) | unique, вход по email |
| full_name | varchar(120) | отображаемое имя |
| hashed_password | varchar(255) | bcrypt |
| role | enum `user_role` | `user` / `admin` |
| is_active | boolean | блокировка входа |
| last_login_at | timestamptz | обновляется при входе |
| created_at / updated_at | timestamptz | |

**tasks**

| поле | тип | примечание |
|---|---|---|
| id | UUID | PK |
| owner_id | UUID | FK -> users.id, ON DELETE CASCADE |
| title | varchar(200) | обязательное |
| description | text | опционально |
| is_completed | boolean | |
| priority | enum `task_priority` | `low` / `medium` / `high` |
| due_at | timestamptz | срок |
| completed_at | timestamptz | проставляется автоматически |
| position | integer | ручной порядок |
| tags | varchar(32)[] | до 10 тегов |
| created_at / updated_at | timestamptz | |

Индексы: `ix_tasks_owner_id`, `ix_tasks_owner_completed`, `ix_tasks_owner_due_at`.

## Права доступа

| Действие | Пользователь | Администратор |
|---|---|---|
| Свои задачи (CRUD, поиск, фильтры, статистика) | да | да |
| Профиль и смена своего пароля | да | да |
| Список всех задач (`?owner_id=`) | нет | да |
| Чтение/изменение чужих задач по id | нет | да |
| Управление пользователями (роль, блокировка, удаление, сброс пароля) | нет | да |
| Системная статистика `/admin/stats` | нет | да |

Дополнительные правила: нельзя снять роль администратора или заблокировать самого себя,
нельзя удалить/разблокировать последнего активного администратора.

## Быстрый старт

### 1. PostgreSQL

**Вариант A — Docker:**

```powershell
docker compose up -d db
```

**Вариант B — portable-сборка под Windows** (без установки и прав администратора).
Распакуйте `postgresql-<версия>-windows-x64-binaries.zip` и перенесите подпапку `pgsql`
в короткий путь `C:\pgsql`, затем:

```powershell
cd C:\pgsql\bin
.\initdb.exe -D C:\pgsql\data -U postgres -E UTF8 --locale-provider=icu --icu-locale=ru-RU
.\pg_ctl.exe -D C:\pgsql\data -l C:\pgsql\data\server.log start
.\psql.exe -U postgres -c "CREATE ROLE tasker WITH LOGIN PASSWORD 'tasker';"
.\psql.exe -U postgres -c "CREATE DATABASE tasker OWNER tasker;"
```

Службой такая сборка не ставится: после перезагрузки поднимайте сервер тем же
`pg_ctl start`, останавливать — `pg_ctl -D C:\pgsql\data stop`.

> **Про локаль.** `--locale-provider=icu --icu-locale=ru-RU` важен для кириллицы:
> при `--locale=C` функция `lower()` не меняет регистр русских букв
> (`lower('П')` возвращает `П`), и регистронезависимый поиск по русским названиям
> молча ничего не находит. Приложение дополнительно страхуется ICU-коллацией в
> запросах поиска (`app/db/text.py`), но правильная локаль базы всё равно надёжнее.

**Вариант C — облачный Postgres** (Neon, Supabase, Railway): подставьте его
`DATABASE_URL` в `backend/.env`. Для облака обычно нужен `?sslmode=require`.

### 2. Backend

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

Copy-Item .env.example .env

# SECRET_KEY обязателен — без него приложение не стартует:
$key = .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(64))"
(Get-Content .env) -replace '^SECRET_KEY=$', "SECRET_KEY=$key" | Set-Content .env

.\.venv\Scripts\python.exe -m alembic upgrade head          # миграции
.\.venv\Scripts\python.exe -m app.scripts.create_admin      # первый администратор
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- Swagger: <http://127.0.0.1:8000/docs>
- Health: <http://127.0.0.1:8000/health>, проверка БД: `/health/db`

> **Запуск на Windows.** Нужен один из двух режимов, иначе первый же запрос к БД
> упадёт с `psycopg.InterfaceError: Psycopg cannot use the 'ProactorEventLoop'`:
>
> - `--reload` — uvicorn сам выберет `SelectorEventLoop`, потому что его
>   `use_subprocess = bool(reload or workers > 1)`, а фабрика цикла для
>   `use_subprocess=True` возвращает `SelectorEventLoop`;
> - либо `--loop app.core.loop:selector_loop_factory` — явная фабрика,
>   работает и без `--reload`.
>
> Голый `uvicorn app.main:app` без этих флагов на Windows с psycopg не работает.
> Скрипты `alembic` и `create_admin` уже используют эту фабрику внутри себя
> (`asyncio.run(..., loop_factory=selector_loop_factory)`).

Альтернатива без Alembic: поставьте `AUTO_CREATE_TABLES=true` в `backend/.env` —
таблицы создадутся из моделей при старте приложения. Схема при этом получается
та же, что и от миграции (проверено сравнением снимков `information_schema` и
`pg_catalog` обеих баз).

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Приложение: <http://127.0.0.1:5173>. Запросы к `/api` проксируются на бэкенд
(см. `vite.config.ts`), поэтому CORS в разработке не мешает.

> В `vite.config.ts` хост задан явно (`host: "127.0.0.1"`, `strictPort: true`).
> По умолчанию Vite слушает `localhost`, который на Windows резолвится в `::1`,
> а IPv6-loopback может быть недоступен (блокировка файрвола) — тогда dev-сервер
> не отвечает ни по одному адресу.

### Доступ администратора

Email администратора по умолчанию — `admin@example.com` (`FIRST_ADMIN_EMAIL`).

Пароль нигде не зашит: если `FIRST_ADMIN_PASSWORD` пуст (значение по умолчанию),
`create_admin` генерирует случайный пароль и печатает его один раз:

```
[+] Создан администратор: admin@example.com

    Временный пароль: k7#mPq2Lx!9a
    Смените его после первого входа в разделе «Профиль».
```

Пароль можно задать заранее: `--password <...>` или `FIRST_ADMIN_PASSWORD` в `.env`.

## API

Префикс: `/api/v1`. Все защищённые методы требуют заголовок `Authorization: Bearer <access_token>`.

| Метод | Путь | Доступ | Назначение |
|---|---|---|---|
| POST | `/auth/register` | все | регистрация (возвращает токены и профиль) |
| POST | `/auth/login` | все | вход по email/паролю |
| POST | `/auth/token` | все | вход для Swagger UI (OAuth2 password flow) |
| POST | `/auth/refresh` | все | обновление пары токенов |
| POST | `/auth/logout` | авторизованные | выход (токены удаляет клиент) |
| GET | `/users/me` | авторизованные | текущий профиль |
| PATCH | `/users/me` | авторизованные | изменить имя/email |
| POST | `/users/me/password` | авторизованные | смена своего пароля |
| GET | `/tasks` | авторизованные | список с фильтрами и пагинацией |
| POST | `/tasks` | авторизованные | создать задачу |
| GET | `/tasks/stats` | авторизованные | статистика (всего/выполнено/просрочено/по тегам) |
| POST | `/tasks/reorder` | авторизованные | изменить порядок |
| DELETE | `/tasks/completed` | авторизованные | удалить все выполненные |
| GET | `/tasks/{id}` | владелец или админ | получить задачу |
| PATCH | `/tasks/{id}` | владелец или админ | обновить задачу |
| POST | `/tasks/{id}/toggle` | владелец или админ | переключить выполнение |
| DELETE | `/tasks/{id}` | владелец или админ | удалить задачу |
| GET | `/admin/stats` | админ | статистика системы |
| GET | `/admin/users` | админ | список пользователей (поиск, фильтры, пагинация) |
| POST | `/admin/users` | админ | создать пользователя |
| GET | `/admin/users/{id}` | админ | получить пользователя |
| PATCH | `/admin/users/{id}` | админ | роль / блокировка / имя / email |
| POST | `/admin/users/{id}/reset-password` | админ | сброс пароля (возвращает временный) |
| DELETE | `/admin/users/{id}` | админ | удалить пользователя вместе с задачами |

Параметры `GET /tasks`: `page`, `size` (1..100), `search`, `status`
(`all` / `active` / `completed` / `overdue`), `priority`, `tag`, `sort`
(`position`, `created_at`, `-created_at`, `due_at`, `-due_at`, `priority`),
`owner_id` (только для администратора).

## Безопасность

- Пароли хранятся только как bcrypt-хеш (`BCRYPT_ROUNDS=12`); длинные пароли
  предварительно сжимаются SHA-256 (ограничение bcrypt в 72 байта).
- JWT подписывается `SECRET_KEY`; access и refresh различаются claim-ом `type`,
  поэтому refresh-токен нельзя использовать как access.
- При 401 клиент один раз пытается обновить токены через `/auth/refresh`;
  если не удалось — сессия очищается и пользователь возвращается на `/login`.
- `SECRET_KEY` обязателен и проверяется при старте: пустой, короче 32 символов или
  известный плейсхолдер приводит к отказу запуска. Генерация:
  `py -c "import secrets; print(secrets.token_urlsafe(64))"`.
- Пароль администратора не имеет значения по умолчанию: `create_admin` либо берёт
  его из `--password` / `FIRST_ADMIN_PASSWORD`, либо генерирует случайный.
- `PATCH /tasks/{id}` не принимает явный `null` для обязательных полей
  (`title`, `priority`, `tags`, `is_completed`) — такие запросы отклоняются с 422.
- Публичный `/health/db` при недоступной БД возвращает только `{"status": "error"}`;
  детали подключения пишутся в лог приложения.
- Для продакшена: HTTPS, `DEBUG=false`, `AUTO_CREATE_TABLES=false`, миграции только Alembic.

## Проверки

```powershell
# backend: линтер
cd backend
.\.venv\Scripts\python.exe -m ruff check app alembic

# frontend: типы + production-сборка
cd frontend
npm.cmd run typecheck
npm.cmd run build
```

Сквозная проверка API против живой БД (108 проверок: авторизация, права, изоляция
данных, CRUD задач, фильтры и поиск, сортировки, пагинация, порядок задач,
профиль и смена пароля, блокировки, каскадное удаление). Бэкенд должен быть запущен:

```powershell
cd backend
$env:E2E_ADMIN_PASSWORD = "<пароль из create_admin>"
.\.venv\Scripts\python.exe scripts\e2e_check.py
```

Скрипт использует только стандартную библиотеку, помечает свои данные префиксом
`E2E_` и `e2e-` и удаляет их перед прогоном и после него, поэтому реальные задачи
и пользователи не затрагиваются. Адрес задаётся через `E2E_BASE_URL`
(по умолчанию `http://127.0.0.1:8000`), email — через `E2E_ADMIN_EMAIL`.

## Возможные доработки

- Refresh-токены в БД с отзывом (сейчас stateless) и «выйти на всех устройствах».
- Подзадачи, повторяющиеся задачи, вложения.
- Виртуальный список для больших объёмов (TanStack Virtual).
- OpenAPI-клиент вместо ручных типов в `src/types/api.ts`.
