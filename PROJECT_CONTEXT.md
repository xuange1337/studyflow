# Навигация по Studyflow

- Учебный проект ЛР № 5–8. Запуск, проверка, Compose и ссылки на отчёты находятся в [README](README.md).
- [PRD](docs/PRD.md) описывает поведение, [API](docs/API.md) и [openapi.json](docs/openapi.json) фиксируют контракт. Экспорт: `uv run --locked python -m backend.openapi`.
- FastAPI собирается в `backend/main.py`. Настройки — `backend/settings.py`. Маршруты задач и дисциплин — `backend/api/router.py`, liveness/readiness — `backend/api/health.py`.
- SQLAlchemy и SQLite: `backend/database.py`, модели в `backend/models/study.py`, выборки в `backend/repository/study.py`, транзакции в `backend/services/study.py`. Тесты в `tests/`.
- React/TypeScript: `frontend/src/App.tsx`, экраны в `frontend/src/pages/`, общие компоненты в `frontend/src/ui/`. HTTP-клиент и типы OpenAPI в `frontend/src/api/`.
- Проверки: `bash scripts/check.sh`. Smoke: `bash scripts/smoke.sh http://127.0.0.1:8000 --crud`. CI — `.github/workflows/ci.yml`.
- OpenCode и Continue настроены в `opencode.json`, `.opencode/`, `.continue/`. Для обычной работы трекера Ollama не требуется.
- Памятка по сопровождению — [MAINTENANCE](docs/MAINTENANCE.md), браузерные сценарии — [приёмка ЛР № 7](docs/reviews/lr7-manual.md).
