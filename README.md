# Studyflow

Учебный трекер дедлайнов. Создавай дисциплины, записывай задания и сроки, меняй статусы,
фильтруй список и следи за ближайшими дедлайнами. Данные хранятся в локальном файле SQLite.

## Быстрый запуск

Нужны Python 3.12, [uv](https://docs.astral.sh/uv/) и Node.js 22.22.2+ в ветке 22 или 24.15.0+ в ветке 24.

В корне репозитория:

```sh
uv sync --locked --python 3.12
uv run --locked uvicorn backend.main:app --port 8000 --no-access-log
```

Во втором терминале:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Открой [Studyflow на localhost:5173](http://localhost:5173/).
[Swagger](http://127.0.0.1:8000/docs) доступен отдельно.
Проверки работы API: [liveness](http://127.0.0.1:8000/api/health)
и [readiness](http://127.0.0.1:8000/api/health/ready).

Параметры можно перенести из `.env.example` в локальный `.env`. В режиме разработки
они необязательны. Если фронтенд запущен отдельно, `VITE_API_URL` можно задать в `frontend/.env.local`;
соответствующий origin нужно добавить в `CORS_ORIGINS` бэкенда. По умолчанию Vite и nginx
проксируют `/api` на бэкенд. Префикс `/api` используется в контракте и прокси фронтенда.

## Docker Compose

Установи Docker с Compose. В PowerShell 7 задай секрет для текущего сеанса и запусти:

```powershell
$env:SECRET_KEY = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
docker compose up -d --build --wait
docker compose ps
```

Фронтенд — [localhost:8080](http://127.0.0.1:8080/), API — [localhost:8000](http://127.0.0.1:8000/docs).
Compose сохраняет SQLite в именованном томе, порты опубликованы на loopback.
В `APP_ENV=production` нужен отдельный `SECRET_KEY` от 32 символов.
`docker compose down` останавливает сервисы, сохраняя том и задачи.

## Проверки

```sh
bash scripts/check.sh
bash scripts/smoke.sh http://127.0.0.1:8000 --crud
bash scripts/smoke.sh http://127.0.0.1:8080
```

Для bash на Windows подойдёт Git Bash. Флаг `--crud` добавляет в стенд отдельную тестовую
дисциплину и задачу, проверяет операции и удаляет только эти данные.

Изменилась форма API: обнови спецификацию, типы, затем запусти полный набор проверок.

```sh
uv run --locked python -m backend.openapi
npm --prefix frontend run generate:api
bash scripts/check.sh
```

## Материалы лабораторных

| ЛР | Материалы |
|---|---|
| 5. Агентная среда | [Отчёт](docs/lab5-report.md), [подготовка к защите](docs/lab5-defense.md) |
| 6. Требования и прототип | [Отчёт](docs/lab6-report.md), [PRD](docs/PRD.md), [API](docs/API.md), [экраны](docs/SCREENS.md), [эксперимент](docs/experiment.md) |
| 7. Реализация | [Отчёт](docs/reviews/lr7-report.md), [дизайн-система](docs/DESIGN.md), [приёмка и скриншоты](docs/reviews/lr7-manual.md) |
| 8. Развёртывание | [Отчёт](docs/lab8-report.md), [CI](docs/CI.md), [сопровождение](docs/MAINTENANCE.md), [разбор инцидента](docs/incidents/INC-001.md) |

[Журнал промптов](docs/prompts.md) · [Архитектура](docs/ARCHITECTURE.md) · [Вопросы к защите ЛР 6–8](docs/lab6-8-defense.md) · [История изменений](CHANGELOG.md)

## OpenCode и Continue

Для отдельной демонстрации ЛР № 5 установи [Ollama](https://ollama.com/download),
запусти локальный сервер и загрузи `ollama pull qwen3:1.7b` и `ollama pull qwen2.5-coder:1.5b`.
`opencode.json` настроен на `http://127.0.0.1:11434`. Для запуска самого трекера модели не нужны.

В VS Code открой корень проекта, установи `sst-dev.opencode` и `Continue.continue`.
Перенеси [.continue/config.yaml](.continue/config.yaml) в пользовательский конфиг
`~/.continue/config.yaml` при чистой установке или добавь записи в раздел `models`.
Правило для общего `AGENTS.md` уже есть в `.continue/rules/`.

`opencode debug config`, `opencode debug agents` и `opencode models` показывают настройки.
Списки команд и навыков в PowerShell:

```powershell
$location = '?location%5Bdirectory%5D=' + [uri]::EscapeDataString((Get-Location).Path)
opencode api GET ("/api/location" + $location)
opencode api GET ("/api/command" + $location)
opencode api GET ("/api/skill" + $location)
```
