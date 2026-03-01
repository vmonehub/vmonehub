#!/bin/sh
set -e

if [ "${RUN_DB_MIGRATIONS:-true}" = "true" ]; then
  echo "[api] Running Prisma migrations"
  npm run prisma:migrate:deploy
fi

exec node dist/src/main
