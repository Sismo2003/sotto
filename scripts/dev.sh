#!/usr/bin/env bash
# Runs api and worker together. Ctrl+C stops both.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env.dev ] || { echo "Run npm run setup:dev first." >&2; exit 1; }
node_modules/.bin/tsx --env-file=.env.dev apps/api/src/server.ts & api=$!
node_modules/.bin/tsx --env-file=.env.dev apps/worker/src/server.ts & worker=$!
trap 'kill $api $worker 2>/dev/null || true; wait' EXIT INT TERM
wait -n
