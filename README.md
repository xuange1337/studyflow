# Studyflow

Учебный трекер дедлайнов. ЛР № 5 подготовила каркас проекта и настройки инструментов.
Текущая страница показывает доступность API. Учёт дисциплин и задач относится к следующим лабораторным.

## Запуск

Понадобятся Python 3.12, [uv](https://docs.astral.sh/uv/) и Node.js 22.12 или новее.

Из корня репозитория установи зависимости и запусти бэкенд:

```sh
uv sync --locked --python 3.12
uv run --locked uvicorn backend.main:app --reload --port 8000
```

Во втором терминале:

```sh
cd frontend
npm ci
npm run dev
```

- Страница — [localhost:5173](http://localhost:5173/).
- Проверка доступности — [GET /api/health](http://127.0.0.1:8000/api/health).
- OpenAPI — [localhost:8000/docs](http://127.0.0.1:8000/docs).

## Проверки

```sh
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked pytest -q
npm --prefix frontend test
npm --prefix frontend run build
```

## OpenCode и Continue

1. Установи [Ollama](https://ollama.com/download). Загрузи `ollama pull qwen3:1.7b` и
   `ollama pull qwen2.5-coder:1.5b`. Ollama должен отвечать на `http://127.0.0.1:11434`.
2. Установи CLI [OpenCode](https://opencode.ai/docs/) и открой проект командой `opencode` из его корня.
   Проектный провайдер описан в `opencode.json`, ключ для локального Ollama не нужен.
3. В VS Code открой корень `studyflow`. Установи `sst-dev.opencode` и `Continue.continue`.
   Для Continue используй модели из [.continue/config.yaml](.continue/config.yaml).
   При чистой установке скопируй файл в `~/.continue/config.yaml`. Если там уже есть настройки,
   перенеси нужные записи в секцию `models`. Правило берётся из `.continue/rules/` рабочего каталога.

В OpenCode 2.1.2 конфигурация и состав расширений видны без запроса к модели:

```sh
opencode debug config
opencode debug agents
opencode models
```

Чтобы получить списки команд и навыков через API OpenCode из PowerShell, укажи каталог проекта:

```powershell
$location = '?location%5Bdirectory%5D=' + [uri]::EscapeDataString((Get-Location).Path)
opencode api GET ("/api/command" + $location)
opencode api GET ("/api/skill" + $location)
```

В меню команд доступны `/test`, `/feature` и `/api-design`. Пробный запрос
`/feature Добавить GET /api/tasks с фильтром course_id` должен остановиться на уточнении:
требование к списку задач предстоит оформить в ЛР № 6. `@code-reviewer` читает
изменения и выдаёт замечания, право редактирования у него отключено.

[Отчёт по ЛР № 5](docs/lab5-report.md) · [Журнал промптов](docs/prompts.md) · [Материал к защите](docs/lab5-defense.md)
