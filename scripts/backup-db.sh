#!/usr/bin/env bash
# Nightly database backup on the VPS. Keeps the last 14.
# Cron (crontab -e):  0 3 * * *  bash /root/carsbyrajat/scripts/backup-db.sh >> /root/carsbyrajat-backups/backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
DIR=/root/carsbyrajat-backups
mkdir -p "$DIR"
FILE="$DIR/carsbyrajat-$(date +%F-%H%M).sql.gz"
docker compose exec -T db pg_dump -U carsbyrajat carsbyrajat | gzip > "$FILE"
[ -s "$FILE" ] || { echo "Backup is empty: $FILE" >&2; rm -f "$FILE"; exit 1; }
ls -1t "$DIR"/carsbyrajat-*.sql.gz | tail -n +15 | xargs -r rm --
echo "$(date '+%F %T') backup $FILE ($(du -h "$FILE" | cut -f1))"
