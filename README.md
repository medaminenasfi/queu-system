# Dowr (دور)

> Scan, get your number, and wait wherever you want. We'll tell you when it's your turn.

A digital waiting line for barbers, clinics, labs and shops. Customers join by QR code or NFC, without an app. Tunisia first, in Arabic, French and English.

**Status:** the foundation works (accounts, businesses, teams, plans, codes). The queue itself comes next.

## Modules
| # | Module | Folder | Status |
|---|---|---|---|
| 0 | Core | `docs/00-core/` | ⬜ |
| 1 | Digital queue | `docs/01-queue/` | ⬜ |

## Getting started (dev)
You need Node 24.11 or newer, pnpm 10 and Docker.

```bash
pnpm install
pnpm dev
```

`pnpm dev` creates `.env`, starts the local services, updates the database, then starts the API and the web app.

| What | Address |
|---|---|
| Public site | http://localhost:3100 |
| App (owners and staff) | http://app.localhost:3100 |
| Super admin | http://admin.localhost:3100 |
| API health | http://localhost:4100/v1/health |
| Emails sent locally | http://localhost:8035 |

**Become super admin locally:** sign up in the app, then run `pnpm --filter @dowr/api build` and `pnpm --filter @dowr/api admin:grant you@example.com`.

### Checks
```bash
pnpm lint
pnpm typecheck
pnpm test                      # needs `pnpm services` first
pnpm build && pnpm test:e2e    # stop `pnpm dev` first
```
First time only: `pnpm --filter @dowr/web exec playwright install chromium-headless-shell`

### Put it online
See [`deploy/README.md`](./deploy/README.md).

## Docs
- Rules for AI agents: [`AGENTS.md`](./AGENTS.md)
- Master prompt: [`MASTER-PROMPT.md`](./MASTER-PROMPT.md)
- Roadmap: [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- Requirements: [`docs/00-core/REQUIREMENTS.md`](./docs/00-core/REQUIREMENTS.md)
