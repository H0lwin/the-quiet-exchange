#!/usr/bin/env bash
# Build and start the production API container.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -f backend/.env.production ]]; then
  echo "Missing backend/.env.production. Copy backend/.env.production.example and fill in SECRET_KEY and ADMIN_PASSWORD first." >&2
  exit 1
fi

if [[ "${1:-}" == "--no-build" ]]; then
  docker compose -f docker-compose.prod.yml up -d
else
  docker compose -f docker-compose.prod.yml up -d --build
fi

docker compose -f docker-compose.prod.yml ps
sleep 2

if command -v curl >/dev/null 2>&1; then
  curl --fail --silent --show-error --max-time 10 http://127.0.0.1:5000/health || {
    echo "API did not answer /health yet. Check: docker compose -f docker-compose.prod.yml logs api" >&2
    exit 1
  }
  echo
fi
