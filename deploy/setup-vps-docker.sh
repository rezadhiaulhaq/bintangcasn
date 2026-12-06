#!/usr/bin/env bash
set -euo pipefail

# Bootstrap awal VPS Ubuntu/Debian untuk menjalankan Bintang CASN via Docker + GitHub Actions CI/CD
DOMAIN="${DOMAIN:-bintangcasn.com}"
APP_DIR="${APP_DIR:-/opt/bintangcasn}"
REPO_URL="${REPO_URL:-}"

echo "=== 1. Install Docker, Docker Compose, Git, Nginx, dan Certbot ==="
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg git nginx certbot python3-certbot-nginx

if ! command -v docker >/dev/null 2>&1; then
  if ! curl -4 -fsSL --retry 3 https://get.docker.com | sudo sh; then
    echo "Fallback: install docker.io & docker-compose-v2 dari repo Ubuntu..."
    sudo apt-get install -y docker.io docker-compose-v2
    sudo apt-get install -y docker-buildx || true
  fi
  sudo usermod -aG docker "$USER" || true
fi

sudo systemctl enable --now docker

echo "=== 2. Siapkan direktori aplikasi di $APP_DIR ==="
sudo mkdir -p "$APP_DIR"
sudo chown -R "$USER":"$USER" "$APP_DIR"

if [ ! -d "$APP_DIR/.git" ]; then
  if [ -z "$REPO_URL" ]; then
    echo "Jalankan script ini dengan REPO_URL=git@github.com:USER/REPO.git atau clone manual ke $APP_DIR"
    exit 1
  fi
  git clone -b production "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"

if [ ! -f .env ]; then
  cp .env.docker.example .env
  JWT_A=$(openssl rand -hex 48)
  JWT_B=$(openssl rand -hex 48)
  DB_PASS=$(openssl rand -hex 16)
  ROOT_PASS=$(openssl rand -hex 16)
  sed -i "s|GANTI_JWT_SECRET_ACAK_MINIMAL_64_KARAKTER|${JWT_A}|g" .env
  sed -i "s|GANTI_JWT_REFRESH_SECRET_ACAK_MINIMAL_64_KARAKTER|${JWT_B}|g" .env
  sed -i "s|GANTI_PASSWORD_DB_KUAT_2026|${DB_PASS}|g" .env
  sed -i "s|GANTI_ROOT_PASSWORD_DB_KUAT_2026|${ROOT_PASS}|g" .env
  echo "PENTING: Edit $APP_DIR/.env untuk mengisi SMTP_PASS & IMAP_PASS Hostinger sebelum deploy!"
fi

echo "=== 3. Pasang Nginx Reverse Proxy Host (aman untuk app & SSL existing) ==="
# JANGAN menimpa config Nginx yang sudah memiliki SSL Certbot aktif, dan JANGAN hapus site lain
if [ -f "/etc/nginx/sites-available/${DOMAIN}" ] && grep -q "ssl_certificate" "/etc/nginx/sites-available/${DOMAIN}"; then
  echo "INFO: /etc/nginx/sites-available/${DOMAIN} sudah memiliki SSL Certbot."
  echo "Membuat backup di /etc/nginx/sites-available/${DOMAIN}.bak dan memakai template SSL Docker."
  sudo cp "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-available/${DOMAIN}.bak.$(date +%Y%m%d%H%M%S)"
  sudo cp "$APP_DIR/deploy/nginx-docker-bintangcasn-ssl.conf" "/etc/nginx/sites-available/${DOMAIN}"
else
  sudo cp "$APP_DIR/deploy/nginx-docker-bintangcasn.conf" "/etc/nginx/sites-available/${DOMAIN}"
fi
sudo ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
if sudo nginx -t; then
  sudo systemctl reload nginx
else
  echo "PERINGATAN: Konfigurasi Nginx bermasalah, cek /etc/nginx/sites-available/${DOMAIN}"
  exit 1
fi

echo "=== 4. Setup SSH Key untuk GitHub Actions ==="
mkdir -p ~/.ssh && chmod 700 ~/.ssh
if [ ! -f ~/.ssh/github_deploy_ed25519 ]; then
  ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/github_deploy_ed25519 -N ""
  cat ~/.ssh/github_deploy_ed25519.pub >> ~/.ssh/authorized_keys
  chmod 600 ~/.ssh/authorized_keys
fi

echo ""
echo "=========================================================="
echo "SETUP VPS SELESAI!"
echo "1. Edit $APP_DIR/.env (isi SMTP_PASS / APP_URL)."
echo "2. Jalankan pertama kali dengan seed awal:"
echo "   cd $APP_DIR && RUN_SEED=true docker compose -f docker-compose.prod.yml up -d --build"
echo "3. Pasang SSL HTTPS (jika DNS sudah mengarah ke VPS):"
echo "   sudo certbot --nginx -d ${DOMAIN} -d www.${DOMAIN}"
echo "4. Salin private key di bawah ini ke GitHub Secret VPS_SSH_KEY:"
echo "   cat ~/.ssh/github_deploy_ed25519"
echo "=========================================================="
