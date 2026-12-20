#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
API_DIR="$ROOT/api"
APP_DIR="$ROOT/app"
ENV_EXAMPLE="$ROOT/.env.example"

WITH_TESTS=0
WITH_PERF=0
BUILD_ONLY=0

for arg in "$@"; do
  case "$arg" in
    --with-tests) WITH_TESTS=1 ;;
    --with-perf) WITH_PERF=1 ;;
    --build-only) BUILD_ONLY=1 ;;
  esac
done

for target in "$API_DIR/.env" "$APP_DIR/.env"; do
  if [ ! -f "$target" ] && [ -f "$ENV_EXAMPLE" ]; then
    cp "$ENV_EXAMPLE" "$target"
    echo "Created $target from .env.example"
  fi
done

cd "$API_DIR"

if [ ! -d "node_modules" ]; then
  npm install
fi

npm run build

if [ "$WITH_TESTS" -eq 1 ]; then
  npm run test:all
fi

if [ "$WITH_PERF" -eq 1 ]; then
  npm run perf:explain
fi

if [ "$BUILD_ONLY" -eq 1 ]; then
  exit 0
fi

echo "API listening on http://localhost:3000/health"
exec npm run start:prod
