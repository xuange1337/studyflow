#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "${1:-all}" in
  all|backend|frontend) target=${1:-all} ;;
  *) printf 'Usage: %s [backend|frontend]\n' "$0" >&2; exit 2 ;;
esac

if [[ $target != frontend ]]; then
  printf '\n=== Backend: lock, lint, tests, contract ===\n'
  uv lock --check
  uv sync --locked --python 3.12
  uv run --locked --python 3.12 ruff check .
  uv run --locked --python 3.12 ruff format --check .
  mkdir -p .pytest_cache
  COVERAGE_FILE=.pytest_cache/.coverage uv run --locked --python 3.12 pytest -q \
    --cov=backend --cov-report=term-missing --cov-report=xml:.pytest_cache/coverage.xml
  uv run --locked --python 3.12 openapi-spec-validator docs/openapi.json
fi

if [[ $target != backend ]]; then
  printf '\n=== Frontend: lint, tests, types and build ===\n'
  npm --prefix frontend ci
  npm --prefix frontend run generate:api -- --check
  npm --prefix frontend run lint
  npm --prefix frontend run typecheck
  npm --prefix frontend test
  npm --prefix frontend run build
fi
