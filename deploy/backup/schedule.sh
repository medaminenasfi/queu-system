#!/bin/sh
# One backup at start, then every day at 02:00 UTC.
trap exit TERM
while :; do
  backup.sh || echo "backup: FAILED"
  now=$(date +%s)
  next=$(( (now / 86400) * 86400 + 7200 ))
  [ "$next" -gt "$now" ] || next=$((next + 86400))
  sleep $((next - now)) & wait $!
done
