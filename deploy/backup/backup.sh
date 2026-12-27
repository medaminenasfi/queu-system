#!/bin/sh
set -eu
umask 077
name="dowr-$(date -u +%Y%m%d-%H%M%S).dump"
file="/backups/$name"

pg_dump --format=custom --file="$file.part" dowr
# A file that can't be listed can't be restored
pg_restore --list "$file.part" >/dev/null
mv "$file.part" "$file"
find /backups -name 'dowr-*.dump' -mtime +14 -delete

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy "$file" "$BACKUP_REMOTE/database"
  rclone delete --min-age 30d "$BACKUP_REMOTE/database"
  # Logos: nothing is deleted on the other side
  rclone copy ":s3,provider=Other,endpoint='http://storage:9000',access_key_id=dowr,secret_access_key='$S3_SECRET_KEY':dowr" "$BACKUP_REMOTE/files"
  touch /backups/last-success
else
  touch /backups/last-success
  echo "backup: WARNING, BACKUP_REMOTE is empty: the only copy is on this server"
fi
echo "backup: $name ($(wc -c <"$file") bytes)"
