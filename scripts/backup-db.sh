#!/usr/bin/env bash
# Back up the live database (uses the running container when available).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

KEEP="${1:-14}"

if docker compose -f docker-compose.prod.yml ps --status running --quiet 2>/dev/null | grep -q .; then
  docker compose -f docker-compose.prod.yml exec -T api python scripts/backup_db.py --output /data/backups --keep "$KEEP"
else
  PYTHON="$ROOT/backend/.venv/bin/python"
  [[ -x "$PYTHON" ]] || PYTHON="python3"
  "$PYTHON" backend/scripts/backup_db.py --keep "$KEEP"
fi
