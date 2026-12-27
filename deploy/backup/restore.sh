#!/bin/sh
# restore.sh <file in /backups> [database]
# Restores into a NEW database and never touches the live one.
set -eu
file="/backups/$1"
database="${2:-dowr_restore}"
[ "$database" != dowr ] || { echo "Choose another name than the live database"; exit 1; }
createdb "$database"
pg_restore --exit-on-error --no-owner --dbname="$database" "$file"
echo "restored into $database"
