#!/bin/sh
set -e

mkdir -p /app/uploads/images /app/uploads/private/proofs

echo "[entrypoint] Running database migrations..."
node src/scripts/migrate.js

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "[entrypoint] Running initial database seed..."
  node src/scripts/seed.js
fi

echo "[entrypoint] Starting CPNS Tryout backend server..."
exec node src/server.js
