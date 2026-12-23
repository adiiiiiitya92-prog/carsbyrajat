#!/usr/bin/env bash
# Creates .env for the VPS with fresh random secrets. Run once on a NEW server only.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  echo ".env already exists. Not overwriting it (it holds the database password)." >&2
  exit 1
fi

rand() { openssl rand -hex "$1"; }

read -rp "First admin email: " ADMIN_EMAIL
read -rsp "First admin password (min 10 characters): " ADMIN_PASSWORD; echo
if [ "${#ADMIN_PASSWORD}" -lt 10 ]; then echo "Password too short." >&2; exit 1; fi

umask 077
cat > .env <<EOF
# Cars By Rajat API on the VPS. Never commit this file.
# Hex only: DB_PASSWORD is placed inside a connection URL.
DB_PASSWORD=$(rand 24)
# Same value goes into Vercel as API_SECRET.
API_SECRET=$(rand 32)
API_PORT=3010
# Used only to create the first admin when there are no users yet.
ADMIN_EMAIL=${ADMIN_EMAIL}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
EOF

echo "Wrote .env. Copy API_SECRET into Vercel:"
grep '^API_SECRET=' .env | cut -d= -f2
