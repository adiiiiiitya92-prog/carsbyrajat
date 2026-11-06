#!/usr/bin/env bash
# Pull the latest code and restart with ~zero downtime.
# Usage (on the server):  cd /var/www/carsbyrajat && bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ Backing up database + photos first"
npm run backup

echo "→ Pulling latest code"
git pull --ff-only

echo "→ Installing dependencies"
npm ci

echo "→ Applying database schema changes"
npx prisma db push --skip-generate

echo "→ Building"
npm run build

echo "→ Restarting"
pm2 reload carsbyrajat --update-env
pm2 save

echo "✓ Deployed. Check: pm2 logs carsbyrajat --lines 30"
