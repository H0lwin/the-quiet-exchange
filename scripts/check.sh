#!/usr/bin/env bash
# Full local verification before a release.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SKIP_INSTALL=0
[[ "${1:-}" == "--skip-install" ]] && SKIP_INSTALL=1

PYTHON="$ROOT/backend/.venv/bin/python"
[[ -x "$PYTHON" ]] || PYTHON="python3"

if [[ $SKIP_INSTALL -eq 0 ]]; then
  npm ci
fi

npm run typecheck
npm test
"$PYTHON" -m pytest backend/tests -q
npm run build

echo "All production checks passed."
