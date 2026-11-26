#!/usr/bin/env bash
set -euo pipefail
exec "${PYTHON:-python}" "$(dirname "${BASH_SOURCE[0]}")/smoke.py" "$@"
