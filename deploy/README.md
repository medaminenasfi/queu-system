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

## 7. SMS and WhatsApp (optional)
Both stay off, and hidden from the pricing page, while their settings in `deploy/.env` are empty.

**SMS:** the request in `apps/api/src/notifications/sms.channel.ts` is generic. Adapt it to the provider's format, then set `SMS_GATEWAY_URL` and `SMS_GATEWAY_TOKEN`.

**WhatsApp:** create a WhatsApp Business account at Meta, then submit these templates (category *Utility*) in French (`fr`), Arabic (`ar`) and English (`en`). `{{1}}` is the number, with the counter when there is one; `{{2}}` is the business.

| Name | French | Arabic | English |
|---|---|---|---|
| `dowr_almost` | Bientôt votre tour, numéro {{1}}, chez {{2}}. Rapprochez-vous. | اقترب دورك، رقم {{1}}، لدى {{2}}. اقترب من المكان. | Almost your turn, number {{1}}, at {{2}}. Please come closer. |
| `dowr_leave` | Partez maintenant : numéro {{1}} chez {{2}}. Scannez le code à l'entrée. | انطلق الآن: رقم {{1}} لدى {{2}}. امسح الرمز عند المدخل. | Leave now: number {{1}} at {{2}}. Scan the code at the door. |
| `dowr_called` | C'est votre tour ! Numéro {{1}} chez {{2}}. Présentez-vous maintenant. | حان دورك! رقم {{1}} لدى {{2}}. تفضّل الآن. | It's your turn! Number {{1}} at {{2}}. Please come in now. |

Once all are approved, set `WHATSAPP_API_URL` and `WHATSAPP_TOKEN`, restart, and send one to your own phone before you sell credits.

## 8. Online payment and Google login (optional)
**Payment:** set `PAYMENT_PROVIDER=konnect`, `KONNECT_API_KEY`, `KONNECT_WALLET_ID` and `PRO_PRICE_TND`. Try it on staging first, with a [sandbox account](https://dashboard.sandbox.konnect.network) and `KONNECT_API_URL=https://api.sandbox.konnect.network/api/v2`. Leave `KONNECT_API_URL` empty for real payments. Check that:
- the plan starts after a successful payment, and not after a refused one;
- the last page of Konnect leads the customer back. If not, they return to Settings > Subscription themselves.

**Google:** in the Google Cloud console, create an OAuth client of type *Web application* with this redirect address, then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`:
```
https://app.example.com/api/v1/auth/google/callback
```

**Phone login** appears by itself once SMS is set up.

## 9. Check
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
