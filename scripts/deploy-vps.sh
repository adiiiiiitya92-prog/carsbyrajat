#!/usr/bin/env bash
# First-time setup of the API on a VPS that already has Docker (with Compose), Nginx and Certbot.
# Usage: bash scripts/deploy-vps.sh api.carsbyrajat.com
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN="${1:?Usage: bash scripts/deploy-vps.sh api.yourdomain.com}"
[ -f .env ] || { echo "No .env: run bash scripts/setup-env.sh first." >&2; exit 1; }

echo "== Building and starting the database"
docker compose build api
docker compose up -d db

echo "== Creating tables"
docker compose run --rm api node_modules/.bin/prisma db push --skip-generate

echo "== Starting the API"
docker compose up -d api
sleep 5
curl -fsS "http://127.0.0.1:$(grep -E '^API_PORT=' .env | cut -d= -f2 || echo 3010)/health" && echo

echo "== Nginx for ${DOMAIN}"
sed "s/api.example.com/${DOMAIN}/" nginx/carsbyrajat-api.conf > /etc/nginx/sites-available/carsbyrajat-api.conf
ln -sf /etc/nginx/sites-available/carsbyrajat-api.conf /etc/nginx/sites-enabled/carsbyrajat-api.conf
nginx -t && systemctl reload nginx

echo "== HTTPS certificate"
certbot --nginx -d "${DOMAIN}" --redirect --non-interactive --agree-tos --register-unsafely-without-email || \
  echo "Certbot failed: check that ${DOMAIN} points to this server, then run: certbot --nginx -d ${DOMAIN}"

echo "Done. Check: curl -s https://${DOMAIN}/health"
