# ARCHITECTURE.md: Stack, Structure, Domains, Conventions

> Written in `MODE: IMPORT` on 2026-12-27. Any later change needs an ADR in `DECISIONS.md`.

---

## 1. Stack
| Layer | Choice |
|---|---|
| Monorepo / package manager | pnpm workspaces |
| Web (customer, staff, TV, admin) | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui |
| Mobile | None: mobile-first web |
| Backend / API | NestJS + TypeScript |
| Database / ORM | PostgreSQL + Prisma |
| Cache / realtime / jobs | Redis · Socket.io (Redis adapter) · BullMQ |
| Auth | JWT access + rotating refresh token in secure cookies |
| File storage | S3-compatible (RustFS locally) |
| i18n | next-intl (AR RTL / FR / EN) |
| Forms / validation | React Hook Form + Zod (schemas in `packages/shared`) |
| Web push | `web-push` (VAPID) + service worker |
| QR / poster | `qrcode` + `@react-pdf/renderer` |
| NFC | Web NFC (`NDEFReader`), Chrome on Android only |
| SMS / WhatsApp | Provider adapters: Tunisian gateway (Phase 5), WhatsApp Cloud API (Phase 6) |
| Tests | Vitest · Supertest · Playwright |
| Errors / monitoring | Sentry + uptime monitor |
| Deploy | Docker + docker-compose + Nginx + HTTPS on a VPS |
| Payments | Manual activation, then a Tunisian provider (to be chosen) |

Versions: latest stable at core Phase 1, then pinned by the lockfile.

## 2. Repository Structure
```
apps/
  web/                    → Next.js: public pages, app, admin, display
  api/                    → NestJS: REST, Socket.io, BullMQ workers
    prisma/               → schema + migrations
packages/
  shared/                 → Zod schemas, types, plan limits, URL helper
docs/                     → documentation
scripts/dev.mjs           → one-command start
deploy/                   → server setup: compose, Nginx, HTTPS, backups, guide
Dockerfile                → production images (api, web)
docker-compose.yml        → local services
```

## 3. Domains and Routes
| Host | Purpose |
|---|---|
| `{ROOT_DOMAIN}` | Landing + public pages: `/t/:code`, `/q/:slug/:queueId`, `/ticket/:publicToken`, `/display/:queueId` |
| `app.{ROOT_DOMAIN}` | Dashboard and staff console |
| `api.{ROOT_DOMAIN}` | WebSocket, health check, REST API for outside callers |
| `admin.{ROOT_DOMAIN}` | Super admin |

- Pages call the API at `/api/v1/…` on their own host (ADR-013)
- All URLs come from env variables through **one helper**: `packages/shared/src/urls.ts`
- NFC tags and QR codes only ever contain `/t/:code`, so they never need rewriting
- Local dev: `*.localhost`

## 4. Environments
| Env | Where | Notes |
|---|---|---|
| local | docker-compose | PostgreSQL, Redis, RustFS, mail catcher |
| staging | VPS | Password protected, no real customer data |
| production | VPS | Daily backups stored on another machine |

## 5. Conventions
- **API:** REST under `/v1`, JSON
- **Errors:** `{ "error": { "code": "QUEUE_CLOSED", "message": "…", "details": {} } }`. The web app translates `code`
- **Money:** Prisma `Decimal(10,3)`, sent as a string, in TND
- **Dates:** stored in UTC, sent as ISO 8601, displayed in the business timezone. `serviceDate` is the business-local date
- **Translation keys:** `area.screen.element`, e.g. `ticket.called.title`
- **Tenant safety:** every private query is filtered by `businessId` taken from the verified membership, never from the request body alone

### Queue engine rules
- PostgreSQL is the only source of truth. Every ticket action runs in a transaction
- Every action locks its queue row first (ADR-016), so two counters never call the same ticket. Lock order: business → queues → counter → tickets
- Numbers are issued atomically and protected by a unique index on `(queueId, serviceDate, number)`
- Every action checks the current status first; repeating it has no second effect
- Events are sent **after** the transaction commits. Clients reload the full state when they reconnect
- Timers are BullMQ jobs that re-check the ticket status before acting

### Realtime rooms
| Room | Who may join | Content |
|---|---|---|
| `business:{id}` | Members of the business | Business-level changes |
| `queue:{id}` | Members of the business | Full waiting list |
| `ticket:{id}` | Holder of the ticket token | That ticket only |
| `display:{queueId}` | Holder of the display cookie | Numbers and counters only |

## 6. Shared Services
| Service | Responsibility | Used by |
|---|---|---|
| auth | Sessions, password reset, guards | all |
| businesses | Profile, members, roles | all |
| plans | Limits, activation, expiry | all |
| entry-points | Short links, scans, posters | queue |
| notifications | One interface, one adapter per channel, delivery log | queue |
| uploads | Logos: checked, resized, re-encoded | all |
| privacy | Scheduled anonymisation | all |
| audit | Sensitive action log | all |

## 7. Environment Variables
```
# filled progressively; every variable also goes into .env.example
NODE_ENV=
ROOT_DOMAIN=
APP_URL=
API_URL=
ADMIN_URL=
API_INTERNAL_URL=
DATABASE_URL=
REDIS_URL=
JWT_ACCESS_SECRET=
JOIN_SESSION_SECRET=        # 01-queue Phase 2
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=
SMTP_URL=
MAIL_FROM=
VAPID_PUBLIC_KEY=           # web push; optional
VAPID_PRIVATE_KEY=
SENTRY_DSN=
```
