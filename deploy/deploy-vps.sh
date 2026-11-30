#!/usr/bin/env bash
set -euo pipefail

DOMAIN="bintangcasn.com"
APP_DIR="/var/www/${DOMAIN}"

echo "=== 1. Update system & install dependencies ==="
sudo apt-get update -y
sudo apt-get install -y curl git nginx mysql-server certbot python3-certbot-nginx

if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

echo "=== 2. Setup MySQL Database ==="
sudo systemctl enable --now mysql
sudo mysql -e "CREATE DATABASE IF NOT EXISTS cpns_tryout_2026 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
sudo mysql -e "CREATE USER IF NOT EXISTS 'cpns_user'@'localhost' IDENTIFIED BY 'GantiPasswordKuat2026!';"
sudo mysql -e "GRANT ALL PRIVILEGES ON cpns_tryout_2026.* TO 'cpns_user'@'localhost'; FLUSH PRIVILEGES;"

echo "=== 3. Backend install, migrate & seed ==="
cd "${APP_DIR}/backend"
if [ ! -f .env ]; then
  cp .env.production.example .env
  echo "PENTING: Sesuaikan .env di ${APP_DIR}/backend/.env (DB_PASSWORD, JWT_SECRET, SMTP_*)"
fi
npm ci --omit=dev
npm run migrate
npm run seed

echo "=== 4. Frontend build ==="
cd "${APP_DIR}/frontend"
npm ci
npm run build

echo "=== 5. Start Backend with PM2 ==="
sudo mkdir -p /var/log/pm2
pm2 start "${APP_DIR}/deploy/ecosystem.config.cjs"
pm2 save
pm2 startup systemd -u "$USER" --hp "$HOME" || true

echo "=== 6. Configure Nginx & SSL HTTPS ==="
sudo cp "${APP_DIR}/deploy/nginx-bintangcasn.com.conf" "/etc/nginx/sites-available/${DOMAIN}"
sudo ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

echo "=== 7. Issue SSL Certificate (pastikan DNS A record sudah mengarah ke IP VPS) ==="
sudo certbot --nginx -d "${DOMAIN}" -d "www.${DOMAIN}" --non-interactive --agree-tos -m "admin@${DOMAIN}" || {
  echo "Certbot dilewati/gagal. Pastikan DNS A record ${DOMAIN} sudah mengarah ke IP VPS ini, lalu jalankan:"
  echo "sudo certbot --nginx -d ${DOMAIN} -d www.${DOMAIN}"
}

echo "=== DEPLOY SELESAI: https://${DOMAIN} ==="
