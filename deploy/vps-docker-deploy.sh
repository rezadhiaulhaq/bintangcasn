#!/usr/bin/env bash
set -euo pipefail

# Script deploy otomatis yang dijalankan GitHub Actions (atau manual) di VPS
APP_DIR="${1:-$(pwd)}"
BRANCH="${DEPLOY_BRANCH:-production}"
COMPOSE_FILE="docker-compose.prod.yml"

cd "$APP_DIR"

echo "=== [1/5] Pull update terbaru dari branch $BRANCH ==="
git fetch origin "$BRANCH"
git reset --hard "origin/$BRANCH"

if [ ! -f .env ]; then
  echo "ERROR: File $APP_DIR/.env belum ada!"
  echo "Salin .env.docker.example menjadi $APP_DIR/.env dan isi password DB, JWT, serta SMTP."
  exit 1
fi

set -a
. ./.env
set +a

echo "=== [2/5] Build & jalankan container Docker (production) ==="
docker compose -f "$COMPOSE_FILE" up -d --build --remove-orphans

echo "=== [3/5] Tunggu backend siap & cek health endpoint ==="
PORT_CHECK="${FRONTEND_PORT:-8095}"
for i in $(seq 1 24); do
  if curl -fsS "http://127.0.0.1:${PORT_CHECK}/api/health" >/dev/null 2>&1; then
    echo "Health check OK!"
    break
  fi
  if [ "$i" -eq 24 ]; then
    echo "ERROR: Health check gagal setelah 48 detik."
    docker compose -f "$COMPOSE_FILE" logs --tail=60 backend
    exit 1
  fi
  sleep 2
done

echo "=== [4/5] Status container ==="
docker compose -f "$COMPOSE_FILE" ps

echo "=== [5/5] Bersihkan image Docker lama ==="
docker image prune -f >/dev/null 2>&1 || true

echo "Deploy selesai!"
