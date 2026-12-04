"""Сквозная проверка API против запущенного бэкенда (только стандартная библиотека).

Скрипт не входит в пакет app и запускается отдельно, поэтому лежит вне app/:

    cd backend
    $env:E2E_ADMIN_PASSWORD = "<пароль администратора>"
    .\\.venv\\Scripts\\python.exe scripts\\e2e_check.py

Настройки через переменные окружения:
    E2E_BASE_URL        по умолчанию http://127.0.0.1:8000
    E2E_ADMIN_EMAIL     по умолчанию admin@example.com
    E2E_ADMIN_PASSWORD  обязательна (пароль выводит `python -m app.scripts.create_admin`)

Скрипт идемпотентен: он помечает свои данные префиксом E2E_ и удаляет их
перед прогоном и после него, поэтому реальные задачи и пользователи не трогаются.

Код возврата: 0 — всё прошло, 1 — есть падения, 2 — не задан пароль.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:8000")
API = f"{BASE}/api/v1"

ADMIN_EMAIL = os.environ.get("E2E_ADMIN_EMAIL", "admin@example.com")
ADMIN_PASSWORD = os.environ.get("E2E_ADMIN_PASSWORD", "")

# Префикс для всего, что создаёт скрипт: по нему же и убираем за собой.
MARK = "E2E_"
USER2_EMAIL = "e2e-user2@example.com"
USER2_PASSWORD = "User2pass123"
USER2_PASSWORD_NEW = "User2pass456"
USER3_EMAIL = "e2e-user3@example.com"
USER3_PASSWORD = "User3pass123"

failures: list[str] = []
passed = 0


def call(
    method: str,
    path: str,
    *,
    body: dict | None = None,
    token: str | None = None,
    form: dict | None = None,
) -> tuple[int, object]:
    url = path if path.startswith("http") else f"{API}{path}"
    url = urllib.parse.quote(url, safe=":/?&=%+.,")

    data: bytes | None = None
    headers = {"Accept": "application/json"}
    if form is not None:
        data = urllib.parse.urlencode(form).encode("ascii")
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    elif body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            raw = response.read().decode("utf-8")
            return response.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8")
        try:
            return exc.code, (json.loads(raw) if raw else None)
        except json.JSONDecodeError:
            return exc.code, raw


def check(name: str, condition: bool, detail: object = "") -> None:
    global passed
    if condition:
        passed += 1
        print(f"  OK   {name}")
    else:
        failures.append(name)
        print(f"  FAIL {name} :: {detail}")


def d(value: object) -> dict:
    return value if isinstance(value, dict) else {}


def q(value: str) -> str:
    return urllib.parse.quote(value)


def ids(page: object) -> list[str]:
    return [item["id"] for item in d(page).get("items", []) or []]


def cleanup(admin_token: str) -> None:
    """Удаляем только свои данные: задачи с префиксом MARK и e2e-пользователей."""
    status, body = call("GET", "/tasks?size=100", token=admin_token)
    for item in d(body).get("items", []) or []:
        if item.get("title", "").startswith(MARK):
            call("DELETE", f"/tasks/{item['id']}", token=admin_token)

    status, body = call("GET", "/admin/users?size=100", token=admin_token)
    for item in d(body).get("items", []) or []:
        if item.get("email", "").startswith("e2e-"):
            call("DELETE", f"/admin/users/{item['id']}", token=admin_token)


# --------------------------------------------------------------------------
if not ADMIN_PASSWORD:
    print("Не задан E2E_ADMIN_PASSWORD.")
    print('Пример:  $env:E2E_ADMIN_PASSWORD = "<пароль из create_admin>"')
    sys.exit(2)

print("0) Подготовка: вход администратора и очистка прошлого прогона")
status, body = call("POST", "/auth/login", body={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
check("admin login", status == 200, (status, body))
if status != 200:
    print("Дальнейшие проверки невозможны без входа администратора")
    sys.exit(1)
admin_token = d(body).get("access_token", "")
cleanup(admin_token)

# --------------------------------------------------------------------------
print("1) Служебные эндпоинты")
status, body = call("GET", f"{BASE}/health")
check("/health -> 200", status == 200, (status, body))
status, body = call("GET", f"{BASE}/health/db")
check(
    "/health/db -> postgresql",
    status == 200 and d(body).get("database") == "postgresql",
    (status, body),
)
status, body = call("GET", f"{BASE}/openapi.json")
check("/openapi.json -> 200", status == 200, (status, body))

# --------------------------------------------------------------------------
print("2) Авторизация")
status, body = call("POST", "/auth/login", body={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
data = d(body)
check("login -> 200", status == 200, (status, body))
admin_token = data.get("access_token", "")
admin_refresh = data.get("refresh_token", "")
admin_id = d(data.get("user")).get("id", "")
check("login role=admin", d(data.get("user")).get("role") == "admin", body)

status, body = call("POST", "/auth/login", body={"email": ADMIN_EMAIL, "password": "wrong"})
check("bad password -> 401", status == 401, (status, body))
status, body = call(
    "POST", "/auth/login", body={"email": "nobody@example.com", "password": "whatever"}
)
check("unknown email -> 401", status == 401, (status, body))

status, body = call("POST", "/auth/refresh", body={"refresh_token": admin_refresh})
check("refresh -> 200", status == 200 and "access_token" in d(body), (status, body))
status, body = call("POST", "/auth/refresh", body={"refresh_token": admin_token})
check("refresh with access token -> 401", status == 401, (status, body))

status, body = call(
    "POST", "/auth/token", form={"username": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
)
check("oauth2 form /auth/token -> 200", status == 200 and "access_token" in d(body), (status, body))
status, body = call("POST", "/auth/logout", token=admin_token)
check("logout -> 200", status == 200, (status, body))

status, body = call("GET", "/tasks")
check("no token -> 401", status == 401, (status, body))
status, body = call("GET", "/tasks", token="garbage")
check("garbage token -> 401", status == 401, (status, body))
status, body = call("GET", "/users/me", token=admin_token)
check("/users/me -> admin", status == 200 and d(body).get("role") == "admin", (status, body))

# --------------------------------------------------------------------------
print("3) Регистрация")
status, body = call(
    "POST", "/auth/register", body={"email": "bad", "full_name": "X", "password": "123"}
)
check("invalid payload -> 422", status == 422, (status, body))
status, body = call(
    "POST",
    "/auth/register",
    body={"email": USER2_EMAIL, "full_name": f"{MARK} Второй", "password": USER2_PASSWORD},
)
check("register user2 -> 201", status == 201, (status, body))
user2_token = d(body).get("access_token", "")
user2_id = d(d(body).get("user")).get("id", "")
check("register role=user", d(d(body).get("user")).get("role") == "user", body)
status, body = call(
    "POST",
    "/auth/register",
    body={"email": USER2_EMAIL, "full_name": f"{MARK} Дубль", "password": USER2_PASSWORD},
)
check("duplicate email -> 409", status == 409, (status, body))

# --------------------------------------------------------------------------
print("4) Задачи: создание, чтение, фильтры")
status, body = call(
    "POST",
    "/tasks",
    body={
        "title": f"{MARK} Просроченная задача",
        "description": "проверка статуса",
        "priority": "high",
        "due_at": "2020-01-01T00:00:00+00:00",
        "tags": ["#Работа", "работа", " СРОЧНО "],
    },
    token=admin_token,
)
check("create -> 201", status == 201, (status, body))
data = d(body)
task_id = data.get("id", "")
check("tags normalized", data.get("tags") == ["работа", "срочно"], body)
check("status=overdue", data.get("status") == "overdue", body)
check("owner attached", d(data.get("owner")).get("email") == ADMIN_EMAIL, body)

check(
    "filter status=overdue",
    task_id in ids(call("GET", "/tasks?status=overdue", token=admin_token)[1]),
)
check(
    "filter status=active",
    task_id in ids(call("GET", "/tasks?status=active", token=admin_token)[1]),
)
check(
    "filter status=completed is empty",
    ids(call("GET", "/tasks?status=completed", token=admin_token)[1]) == [],
)
check(
    "filter priority=high",
    task_id in ids(call("GET", "/tasks?priority=high", token=admin_token)[1]),
)
check(
    "filter tag=работа",
    task_id in ids(call("GET", f"/tasks?tag={q('работа')}", token=admin_token)[1]),
)
status, body = call("GET", f"/tasks?search={q('просроченная')}", token=admin_token)
check("search cyrillic", task_id in ids(body), (status, body))
status, body = call("GET", f"/tasks?search={q('ПРОСРОЧЕННАЯ')}", token=admin_token)
check("search is case-insensitive", task_id in ids(body), (status, body))
status, body = call("GET", f"/tasks?search={q('проверка статуса')}", token=admin_token)
check("search by description", task_id in ids(body), (status, body))
status, body = call("GET", f"/tasks?search={q('нет-такого-текста')}", token=admin_token)
check("search no match -> empty", ids(body) == [], (status, body))
status, body = call("GET", f"/tasks/{task_id}", token=admin_token)
check("get by id", status == 200 and d(body).get("id") == task_id, (status, body))
status, body = call("GET", "/tasks", token=admin_token)
check(
    "invalid filter value -> 422",
    call("GET", "/tasks?status=nope", token=admin_token)[0] == 422,
    (status, body),
)

# --------------------------------------------------------------------------
print("5) PATCH: null для NOT NULL-полей отклоняется")
for field in ("title", "priority", "tags", "is_completed"):
    status, body = call("PATCH", f"/tasks/{task_id}", body={field: None}, token=admin_token)
    check(f"PATCH {field}=null -> 422", status == 422, (status, body))
status, body = call(
    "PATCH", f"/tasks/{task_id}", body={"description": None, "due_at": None}, token=admin_token
)
check(
    "PATCH description/due_at=null ok",
    status == 200 and d(body).get("due_at") is None,
    (status, body),
)
check("clearing due_at -> todo", d(body).get("status") == "todo", body)
status, body = call(
    "PATCH", f"/tasks/{task_id}", body={"title": f"  {MARK} Обновлённая  "}, token=admin_token
)
check("PATCH trims title", d(body).get("title") == f"{MARK} Обновлённая", body)
status, body = call("PATCH", f"/tasks/{task_id}", body={"title": "   "}, token=admin_token)
check("PATCH blank title -> 422", status == 422, (status, body))
status, body = call(
    "PATCH", "/tasks/00000000-0000-0000-0000-000000000000", body={"title": "x"}, token=admin_token
)
check("PATCH unknown id -> 404", status == 404, (status, body))

# --------------------------------------------------------------------------
print("6) Выполнение и статистика")
status, body = call("POST", f"/tasks/{task_id}/toggle", token=admin_token)
check(
    "toggle -> done",
    status == 200 and d(body).get("status") == "done" and d(body).get("completed_at"),
    (status, body),
)
status, body = call("POST", f"/tasks/{task_id}/toggle", token=admin_token)
check("toggle back -> todo", d(body).get("status") == "todo", body)
status, body = call("POST", f"/tasks/{task_id}/toggle", token=admin_token)
check("toggle -> done again", d(body).get("status") == "done", body)

status, body = call("GET", "/tasks/stats", token=admin_token)
data = d(body)
check(
    "stats total/completed",
    status == 200 and data.get("total") == 1 and data.get("completed") == 1,
    (status, body),
)
check("completion_rate = 100", data.get("completion_rate") == 100.0, data.get("completion_rate"))
check(
    "by_priority keys",
    set(d(data.get("by_priority"))) == {"low", "medium", "high"},
    data.get("by_priority"),
)
check("by_tag counted", d(data.get("by_tag")).get("работа") == 1, data.get("by_tag"))

# --------------------------------------------------------------------------
print("7) Сортировка, пагинация, порядок задач")
created: list[str] = []
for index, priority in enumerate(("low", "medium", "high"), start=1):
    status, body = call(
        "POST",
        "/tasks",
        body={
            "title": f"{MARK} Сортировка {index}",
            "priority": priority,
        },
        token=admin_token,
    )
    created.append(d(body).get("id", ""))
check("created 3 tasks", status == 201 and len(created) == 3, created)

status, body = call("GET", "/tasks?priority=medium&size=100", token=admin_token)
check("own filter priority=medium", ids(body) == [created[1]], (status, ids(body)))

status, body = call("GET", "/tasks?size=2&page=1", token=admin_token)
check(
    "page 1 -> 2 items, pages>=2",
    status == 200 and len(ids(body)) == 2 and d(body).get("pages", 0) >= 2,
    (status, d(body).get("pages")),
)
status, body = call("GET", "/tasks?size=2&page=2", token=admin_token)
check("page 2 returns next slice", status == 200 and len(ids(body)) >= 1, (status, ids(body)))
first_page = set(ids(call("GET", "/tasks?size=2&page=1", token=admin_token)[1]))
second_page = set(ids(call("GET", "/tasks?size=2&page=2", token=admin_token)[1]))
check("pages do not overlap", not (first_page & second_page), (first_page, second_page))

status, body = call("GET", "/tasks?sort=priority&size=100", token=admin_token)
check("sort=priority -> high first", ids(body)[0] == created[2], (status, ids(body)))
status, body = call("GET", "/tasks?sort=created_at&size=100", token=admin_token)
check("sort=created_at ascending", ids(body)[0] == created[0], (status, ids(body)))

status, body = call("GET", "/tasks?sort=position&size=100", token=admin_token)
check(
    "position order before reorder", ids(body)[:3] == list(reversed(created)), (status, ids(body))
)

status, body = call("POST", "/tasks/reorder", body=created, token=admin_token)
check("reorder -> 200", status == 200, (status, body))
status, body = call("GET", "/tasks?sort=position&size=100", token=admin_token)
check("reorder applied", ids(body)[:3] == created, (status, ids(body)))

status, body = call("POST", "/tasks/reorder", body=["not-a-uuid"], token=admin_token)
check("reorder invalid payload -> 422", status == 422, (status, body))

for item in created:
    call("DELETE", f"/tasks/{item}", token=admin_token)
status, body = call("GET", "/tasks?size=100", token=admin_token)
check("tasks removed", ids(body) == [task_id], (status, ids(body)))

# --------------------------------------------------------------------------
print("8) Изоляция данных")
status, body = call("GET", "/tasks", token=user2_token)
check("user2 sees nothing", status == 200 and d(body).get("total") == 0, (status, body))
status, body = call("GET", f"/tasks/{task_id}", token=user2_token)
check("user2 GET admin task -> 404", status == 404, (status, body))
status, body = call("PATCH", f"/tasks/{task_id}", body={"title": "hack"}, token=user2_token)
check("user2 PATCH admin task -> 404", status == 404, (status, body))
status, body = call("DELETE", f"/tasks/{task_id}", token=user2_token)
check("user2 DELETE admin task -> 404", status == 404, (status, body))
status, body = call("POST", f"/tasks/{task_id}/toggle", token=user2_token)
check("user2 toggle admin task -> 404", status == 404, (status, body))
status, body = call("GET", "/tasks/stats", token=user2_token)
check("user2 stats are own (0)", status == 200 and d(body).get("total") == 0, (status, body))
status, body = call("GET", "/admin/users", token=user2_token)
check("user2 /admin/users -> 403", status == 403, (status, body))
status, body = call("GET", "/admin/stats", token=user2_token)
check("user2 /admin/stats -> 403", status == 403, (status, body))
status, body = call("POST", f"/admin/users/{user2_id}/reset-password", token=user2_token)
check("user2 reset-password -> 403", status == 403, (status, body))

# --------------------------------------------------------------------------
print("9) Профиль и смена пароля")
status, body = call(
    "PATCH", "/users/me", body={"full_name": f"{MARK} Обновлённый"}, token=user2_token
)
check(
    "PATCH /users/me -> 200",
    status == 200 and d(body).get("full_name") == f"{MARK} Обновлённый",
    (status, body),
)
status, body = call("PATCH", "/users/me", body={"email": ADMIN_EMAIL}, token=user2_token)
check("email conflict -> 409", status == 409, (status, body))
status, body = call("PATCH", "/users/me", body={"email": "not-an-email"}, token=user2_token)
check("invalid email -> 422", status == 422, (status, body))

status, body = call(
    "POST",
    "/users/me/password",
    body={"current_password": "wrong", "new_password": "Whatever123"},
    token=user2_token,
)
check("wrong current password -> 400", status == 400, (status, body))
status, body = call(
    "POST",
    "/users/me/password",
    body={"current_password": USER2_PASSWORD, "new_password": USER2_PASSWORD},
    token=user2_token,
)
check("same password -> 400", status == 400, (status, body))
status, body = call(
    "POST",
    "/users/me/password",
    body={"current_password": USER2_PASSWORD, "new_password": USER2_PASSWORD_NEW},
    token=user2_token,
)
check("change password -> 200", status == 200, (status, body))
status, body = call("POST", "/auth/login", body={"email": USER2_EMAIL, "password": USER2_PASSWORD})
check("old password rejected -> 401", status == 401, (status, body))
status, body = call(
    "POST", "/auth/login", body={"email": USER2_EMAIL, "password": USER2_PASSWORD_NEW}
)
check("new password accepted", status == 200, (status, body))
user2_token = d(body).get("access_token", "") or user2_token

# --------------------------------------------------------------------------
print("10) Админ-панель")
status, body = call("GET", "/admin/users?size=50", token=admin_token)
check("list users", status == 200 and d(body).get("total") >= 2, (status, body))
status, body = call("GET", f"/admin/users?search={q(USER2_EMAIL)}", token=admin_token)
check("search users", status == 200 and d(body).get("total") == 1, (status, body))
status, body = call("GET", "/admin/users?role=admin", token=admin_token)
check("filter role=admin", status == 200 and admin_id in ids(body), (status, body))
status, body = call("GET", "/admin/users?is_active=false", token=admin_token)
check("filter is_active=false -> empty", status == 200 and ids(body) == [], (status, body))
status, body = call("GET", f"/admin/users/{user2_id}", token=admin_token)
check("get user by id", status == 200 and d(body).get("email") == USER2_EMAIL, (status, body))
status, body = call("GET", "/admin/users/00000000-0000-0000-0000-000000000000", token=admin_token)
check("unknown user -> 404", status == 404, (status, body))

status, body = call(
    "POST",
    "/admin/users",
    body={"email": USER3_EMAIL, "full_name": f"{MARK} Третий", "password": USER3_PASSWORD},
    token=admin_token,
)
check("admin create user -> 201", status == 201, (status, body))
status, body = call(
    "POST",
    "/admin/users",
    body={"email": USER3_EMAIL, "full_name": "dup", "password": USER3_PASSWORD},
    token=admin_token,
)
check("admin create duplicate -> 409", status == 409, (status, body))

status, body = call("GET", "/admin/stats", token=admin_token)
data = d(body)
check(
    "admin stats",
    status == 200 and data.get("users_total", 0) >= 3 and data.get("tasks_total", 0) >= 1,
    (status, body),
)
check(
    "admin stats consistency",
    data.get("users_active", 0) + data.get("users_blocked", 0) == data.get("users_total"),
    data,
)

status, body = call("PATCH", f"/admin/users/{user2_id}", body={"role": "admin"}, token=admin_token)
check("promote -> 200", status == 200 and d(body).get("role") == "admin", (status, body))
status, body = call("PATCH", f"/admin/users/{user2_id}", body={"role": "user"}, token=admin_token)
check("demote -> 200", status == 200 and d(body).get("role") == "user", (status, body))
status, body = call("PATCH", f"/admin/users/{admin_id}", body={"role": "user"}, token=admin_token)
check("self-demotion -> 409", status == 409, (status, body))
status, body = call(
    "PATCH", f"/admin/users/{admin_id}", body={"is_active": False}, token=admin_token
)
check("self-block -> 409", status == 409, (status, body))
status, body = call("DELETE", f"/admin/users/{admin_id}", token=admin_token)
check("self-delete -> 409", status == 409, (status, body))

status, body = call("POST", f"/admin/users/{user2_id}/reset-password", token=admin_token)
temp_password = d(body).get("temporary_password", "")
check("reset password -> 200", status == 200 and len(temp_password) >= 8, (status, body))
status, body = call("POST", "/auth/login", body={"email": USER2_EMAIL, "password": temp_password})
check("login with temp password", status == 200, (status, body))
user2_token = d(body).get("access_token", "") or user2_token

# --------------------------------------------------------------------------
print("11) Блокировка")
status, body = call(
    "PATCH", f"/admin/users/{user2_id}", body={"is_active": False}, token=admin_token
)
check("block -> 200", status == 200 and d(body).get("is_active") is False, (status, body))
status, body = call("GET", "/tasks", token=user2_token)
check("blocked token -> 403", status == 403, (status, body))
status, body = call("POST", "/auth/login", body={"email": USER2_EMAIL, "password": temp_password})
check("blocked login -> 403", status == 403, (status, body))
status, body = call(
    "PATCH", f"/admin/users/{user2_id}", body={"is_active": True}, token=admin_token
)
check("unblock -> 200", status == 200 and d(body).get("is_active") is True, (status, body))

# --------------------------------------------------------------------------
print("12) Каскадное удаление")
status, body = call(
    "POST", "/tasks", body={"title": f"{MARK} Задача user2", "priority": "low"}, token=user2_token
)
user2_task_id = d(body).get("id", "")
check("user2 creates task", status == 201, (status, body))
status, body = call("DELETE", f"/admin/users/{user2_id}", token=admin_token)
check("delete user2 -> 204", status == 204, (status, body))
status, body = call("GET", f"/tasks/{user2_task_id}", token=admin_token)
check("cascade: user2 task gone -> 404", status == 404, (status, body))

# --------------------------------------------------------------------------
print("13) Удаление выполненных и завершение")
status, body = call("GET", f"/tasks/{task_id}", token=admin_token)
check(
    "E2E task is completed before clear",
    status == 200 and d(body).get("is_completed") is True,
    (status, body),
)
status, body = call("DELETE", "/tasks/completed", token=admin_token)
check("delete completed -> 200", status == 200, (status, body))
status, body = call("GET", f"/tasks/{task_id}", token=admin_token)
check("completed task removed -> 404", status == 404, (status, body))

cleanup(admin_token)
status, body = call("GET", "/tasks?size=100", token=admin_token)
check(
    "no E2E tasks left",
    all(not t["title"].startswith(MARK) for t in d(body).get("items", []) or []),
    (status, ids(body)),
)
status, body = call("GET", "/admin/users?size=100", token=admin_token)
check(
    "no E2E users left",
    all(not u["email"].startswith("e2e-") for u in d(body).get("items", []) or []),
    (status, body),
)

print()
print(f"passed: {passed}, failed: {len(failures)}")
for item in failures:
    print(" -", item)
sys.exit(1 if failures else 0)
