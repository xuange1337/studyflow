# Автоматические проверки Studyflow

[Пайплайн GitHub Actions](../.github/workflows/ci.yml) запускается при отправке коммитов в `main` и при открытии или обновлении pull request.

| Задача | Проверки | Артефакты |
| --- | --- | --- |
| `backend` | Актуальность `uv.lock`, установка Python 3.12 и зафиксированных зависимостей, Ruff, pytest с контрактными тестами, валидация OpenAPI | Контракт `openapi.json` и `coverage.xml` |
| `frontend` | Установка из `package-lock.json`, сверка типов с OpenAPI, ESLint, `tsc`, Vitest, сборка Vite | |
| `containers` | Сборка обоих образов и старт через Compose. Проверка страницы nginx, CRUD через API, проверка API через nginx | Архив `studyflow-images.tar.gz` |

## Локальный прогон

В корне репозитория открой Bash или Git Bash на Windows. Нужны `uv`, Python 3.12 и Node.js от 22.22.2 в ветке 22 или от 24.15.0 в ветке 24.

```bash
bash scripts/check.sh
```

При необходимости добавь `backend` или `frontend`, чтобы запустить одну задачу. Отчёт о покрытии сохраняется в `.pytest_cache/coverage.xml`. После изменения `docs/openapi.json` обнови типы через `npm --prefix frontend run generate:api` и сохрани изменения в `frontend/src/api/types.ts`.

Для контейнерной задачи запусти Docker и используй отдельный проект Compose с тестовой БД. Если порты 8000 и 8080 заняты, задай `API_PORT` и `WEB_PORT` и подставь их в адреса проверки. На системах с командой `python3` используй `PYTHON=python3` перед `bash scripts/smoke.sh` и `python3` для генерации ключа.

Сборочный этап API устанавливает рабочие зависимости из `requirements.txt`, который экспортируется из `uv.lock`. В итоговый образ переходят установленные пакеты и каталог `backend/`. Базовые образы Python, Node.js и nginx загружаются из Docker Hub.

```bash
export SECRET_KEY=$(python -c 'import secrets; print(secrets.token_hex(32))')
export COMPOSE_PROJECT_NAME=studyflow-smoke
docker compose up --build --wait --wait-timeout 90
docker compose ps
curl --fail --silent --show-error --max-time 5 http://127.0.0.1:8080/ > /dev/null
bash scripts/smoke.sh http://127.0.0.1:8000 --crud
bash scripts/smoke.sh http://127.0.0.1:8080
docker compose down
```

`--crud` создаёт уникальные тестовые курс и задачу, проверяет чтение и валидацию и удаляет записи. Используй этот режим на тестовой БД. Без флага скрипт только читает данные. `docker compose down` завершает работу контейнеров и сохраняет том с SQLite.

## Ошибки и изменение пайплайна

1. Начни с первого упавшего шага. Для `backend` и `frontend` повтори ту же задачу локально. При ошибке запуска выполни `docker compose ps -a` и `docker compose logs --tail=100` с именем тестового проекта.
2. При расхождении между локальным запуском и CI сверь версии Python и Node, рабочий каталог и lock-файлы. Устаревшие типы после изменения контракта пересоздай командой `generate:api`.
3. Новые проверки Python и TypeScript добавляй в `scripts/check.sh`, чтобы локальный прогон и GitHub Actions запускали их одинаково. Проверки работающего API добавляй в `scripts/smoke.py`.
4. Если GitHub Actions недоступен, прогоняй те же команды локально и сохраняй отчёт pytest, результаты smoke-теста и вывод Compose в материалах работы. Если сеть блокирует один из реестров, понадобятся доступный реестр с теми же образами или уже сохранённые базовые образы. Для переноса в GitLab CI эти команды можно поставить в `.gitlab-ci.yml`.

Сборка и локальная проверка воспроизводимы без публикации. Запуск задач на сервере подтверждается записью во вкладке Actions после отправки ветки в репозиторий на GitHub.
