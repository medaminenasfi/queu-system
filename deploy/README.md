# Deploy Dowr on a server

For staging and production. You need a Linux server with Docker, and a domain name.

## 1. Point the domain at the server
Create four DNS `A` records with the server's IP address: `@`, `app`, `admin` and `api`.
For staging, use a subdomain such as `staging.example.com`, with the same four names under it.

## 2. Configure
```bash
cp deploy/.env.example deploy/.env      # then fill it in
chmod 600 deploy/.env
```

**Staging only: add a password** so that nobody finds it by accident.
```bash
docker run --rm httpd:2.4-alpine htpasswd -nbB team 'CHOOSE-A-PASSWORD' > deploy/access/users
printf 'auth_basic "Dowr staging";\nauth_basic_user_file /etc/nginx/access/users;\n' > deploy/access/password.conf
```

## 3. Start
```bash
docker compose -f deploy/compose.yml up -d --build
```
Browsers show a warning at this point: the site uses a temporary certificate.

## 4. Get the real certificate
Replace `example.com` and the email address, then run:
```bash
docker compose -f deploy/compose.yml run --rm --entrypoint certbot certbot certonly \
  --webroot -w /var/www/acme --cert-name dowr --agree-tos -m you@example.com \
  -d example.com -d app.example.com -d admin.example.com -d api.example.com
docker compose -f deploy/compose.yml restart nginx
```
It renews by itself after that.

## 5. Become super admin
Sign up at `https://app.example.com`, then run:
```bash
docker compose -f deploy/compose.yml exec api node dist/cli/grant-admin.js you@example.com
```
Log in at `https://admin.example.com`.

## 6. Send backups to another machine
Backups run at every start and at 02:00 UTC. Without this step they stay on the same server, so losing the server loses them too.

Create `deploy/backup.env` with an [rclone remote](https://rclone.org/docs/#environment-variables) named `offsite`. Example for S3-compatible storage:
```
RCLONE_CONFIG_OFFSITE_TYPE=s3
RCLONE_CONFIG_OFFSITE_PROVIDER=Other
RCLONE_CONFIG_OFFSITE_ENDPOINT=https://...
RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=...
RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=...
```
Set `BACKUP_REMOTE=offsite:dowr-backups` in `deploy/.env`, then:
```bash
docker compose -f deploy/compose.yml up -d backup
docker compose -f deploy/compose.yml logs backup    # must show no WARNING
```

## 7. Check
| Check | How |
|---|---|
| Everything runs | `docker compose -f deploy/compose.yml ps`: all "healthy" or "Up" |
| Health | `https://api.example.com/v1/health` answers `"status":"ok"` |
| Uptime alerts | Add that address to an uptime service |
| Error tracking | `docker compose -f deploy/compose.yml exec api node dist/cli/test-error.js`, then look in Sentry |
| Backups | Do the restore test below |

## Restore test (every month)
It uses a separate database and never touches the live one.
```bash
docker compose -f deploy/compose.yml exec backup ls /backups
docker compose -f deploy/compose.yml exec backup restore.sh dowr-YYYYMMDD-HHMMSS.dump
docker compose -f deploy/compose.yml exec backup psql -d dowr_restore -c 'SELECT count(*) FROM "Business"'
docker compose -f deploy/compose.yml exec backup dropdb dowr_restore
```

## Update to a new version
```bash
git pull
docker compose -f deploy/compose.yml up -d --build
```
Database migrations run before the new API starts.
