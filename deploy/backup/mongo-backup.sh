#!/usr/bin/env bash
# Daily MongoDB + uploads backup with retention.  Cron:  0 2 * * * /opt/shop/deploy/backup/mongo-backup.sh
# Restore DB:  docker compose exec -T mongo mongorestore --gzip --archive --drop < shop-YYYYmmdd.archive.gz
set -euo pipefail
DEST="${BACKUP_DIR:-/var/backups/shop}"; KEEP_DAYS="${KEEP_DAYS:-14}"; STAMP="$(date +%Y%m%d)"
mkdir -p "$DEST"
docker compose exec -T mongo mongodump --db shop --gzip --archive > "$DEST/shop-$STAMP.archive.gz"
docker run --rm -v "$(docker compose ps -q backend | xargs -I{} docker inspect -f '{{range .Mounts}}{{if eq .Destination "/data/uploads"}}{{.Name}}{{end}}{{end}}' {})":/u:ro -v "$DEST":/b alpine tar czf "/b/uploads-$STAMP.tar.gz" -C /u .
find "$DEST" -type f -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $DEST ($STAMP)"   # TODO: copy $DEST off-host (rclone/S3) - a backup on the same disk is not a backup
