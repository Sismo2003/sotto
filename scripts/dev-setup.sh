#!/usr/bin/env bash
# Prepares local development: .env.dev with random secrets, Postgres + Redis, Prisma client and migrations.
# Safe to run again: it keeps an existing .env.dev and its data.
set -euo pipefail
cd "$(dirname "$0")/.."

major=$(node -p 'process.versions.node.split(".")[0]')
if [ "$major" -lt 24 ]; then echo "Node 24+ is required (found $(node -v))." >&2; exit 1; fi

if [ ! -f .env.dev ]; then
  pg=$(openssl rand -hex 16)
  (umask 077; cat > .env.dev <<ENV
POSTGRES_PASSWORD=$pg
DATABASE_URL=postgresql://sotto:$pg@127.0.0.1:55432/sotto
REDIS_URL=redis://127.0.0.1:56379
GATEWAY_HMAC_SECRET=$(openssl rand -hex 32)
API_PORT=3100
CORE_URL=http://127.0.0.1:3100
SIM_PORT=3101
WORKER_MAX_CONCURRENT_RUNS=4
ENV
  )
  echo "Created .env.dev"
fi

docker compose --env-file .env.dev -f docker-compose.dev.yml up -d --wait
set -a; . ./.env.dev; set +a
npm run -s db:generate
npm run -s -w @sotto/db migrate:deploy
echo "Ready: npm run dev"
