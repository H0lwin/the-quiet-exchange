#!/usr/bin/env bash
# Build the frontend for production and deploy the Cloudflare/Nitro output.
# Set VITE_API_URL in .env.production (or the environment) before running.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ "${1:-}" != "--skip-checks" ]]; then
  npm run typecheck
  npm test
fi

if [[ ! -f .env.production && -z "${VITE_API_URL:-}" ]]; then
  echo "VITE_API_URL is not set: the build will call /api on the same origin."
fi

npm run build
npx nitro deploy --prebuilt
