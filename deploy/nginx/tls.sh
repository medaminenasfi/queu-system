#!/bin/sh
# Uses the Let's Encrypt certificate, or a temporary self-signed one until it exists.
set -eu
real=/etc/letsencrypt/live/dowr
tls=/etc/nginx/tls

choose() {
  if [ -f "$real/fullchain.pem" ]; then
    cp -L "$real/fullchain.pem" "$real/privkey.pem" "$tls/"
  elif [ ! -f "$tls/fullchain.pem" ]; then
    command -v openssl >/dev/null || apk add --no-cache openssl >/dev/null
    openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=$ROOT_DOMAIN" \
      -keyout "$tls/privkey.pem" -out "$tls/fullchain.pem" 2>/dev/null
    echo "tls: temporary self-signed certificate created"
  fi
}

choose
# Picks up renewed certificates
(while sleep 6h; do choose && nginx -s reload; done) &
