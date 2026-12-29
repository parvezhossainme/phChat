#!/usr/bin/env bash
# phChat local runner
# Usage:
#   ./run.sh          Build and start the production server (default port 3000)
#   ./run.sh dev      Start the Next.js development server
#   ./run.sh build    Build only
#   PORT=4000 ./run.sh   Use a custom port
set -euo pipefail
cd "$(dirname "$0")"

YARN=(npx --yes yarn@1.22.19)
PORT="${PORT:-3000}"
MODE="${1:-start}"

if [ ! -f .env.local ]; then
  echo "phChat: .env.local not found." >&2
  echo "Copy .env.template to .env.local and set OPENAI_API_KEY and DATABASE_URL." >&2
  exit 1
fi

if ! grep -qE '^OPENAI_API_KEY=.+' .env.local || ! grep -qE '^DATABASE_URL=.+' .env.local; then
  echo "phChat: OPENAI_API_KEY and DATABASE_URL must be set in .env.local." >&2
  echo "Run 'npx prisma migrate deploy' (with DATABASE_URL/DIRECT_URL exported) once to create tables." >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "==> Installing dependencies"
  "${YARN[@]}" install --frozen-lockfile
fi

case "$MODE" in
  dev)
    echo "==> Starting development server on http://localhost:${PORT}"
    exec npx next dev -p "${PORT}"
    ;;
  build)
    echo "==> Building phChat"
    "${YARN[@]}" build
    ;;
  start)
    echo "==> Building phChat"
    "${YARN[@]}" build
    echo "==> Starting phChat on http://localhost:${PORT}"
    PORT="${PORT}" exec node scripts/start-standalone.mjs
    ;;
  *)
    echo "Usage: ./run.sh [start|dev|build]" >&2
    exit 1
    ;;
esac
