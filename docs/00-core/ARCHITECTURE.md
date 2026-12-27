# ARCHITECTURE.md: Stack, Structure, Domains, Conventions

> **Template.** Filled in `MODE: INIT` / `MODE: IMPORT`. Any change later needs an ADR in `DECISIONS.md`.
> The default stack below is a suggestion. The agent proposes, the owner confirms.

---

## 1. Stack
| Layer | Choice | Default suggestion |
|---|---|---|
| Monorepo / package manager | | pnpm workspaces |
| Web frontend | | Next.js (App Router) + TypeScript + Tailwind + shadcn/ui |
| Mobile | | React Native (Expo) or Flutter |
| Backend / API | | NestJS + TypeScript |
| Database / ORM | | PostgreSQL + Prisma |
| Cache / realtime / jobs | | Redis · Socket.io · BullMQ |
| Auth | | JWT access + refresh, (OAuth later) |
| File storage | | S3-compatible (Cloudflare R2 / MinIO locally) |
| i18n | | next-intl (web) / i18next (mobile) |
| Forms / validation | | React Hook Form + Zod |
| Tests | | Vitest/Jest · Supertest · Playwright |
| Errors / monitoring | | Sentry + uptime monitor |
| Deploy | | Docker + docker-compose + Nginx/Caddy on a VPS |
| Payments | | (depends on country) |

## 2. Repository Structure
```
apps/
  web/          → web app
  api/          → backend
  mobile/       → (if any)
packages/
  shared/       → shared types, schemas, constants, limits, URL helper
docs/           → documentation (this folder)
```

## 3. Domains and Subdomains (if web)
| Host | Purpose |
|---|---|
| `{{DOMAIN}}` | Marketing / landing |
| `app.{{DOMAIN}}` | Logged-in app / dashboard |
| `api.{{DOMAIN}}` | API |
| `admin.{{DOMAIN}}` | Super admin |
| `<module>.{{DOMAIN}}` | Public pages of a module (optional) |

- All URLs come from env variables (`ROOT_DOMAIN`, `APP_URL`, `API_URL`…) through **one helper** (`packages/shared/src/urls.ts`)
- Wildcard DNS + HTTPS if subdomains are used
- Local dev: `*.localhost` subdomains

## 4. Environments
| Env | Where | Notes |
|---|---|---|
| local | docker-compose | DB, cache, storage, mail catcher |
| staging | | protected |
| production | | backups daily |

## 5. Conventions (project-specific additions to AGENTS.md §6)
- Naming:
- API style (REST/GraphQL, versioning `/v1`):
- Error format:
- Money type:
- Date/time handling:
- Translation keys:

## 6. Shared Modules / Services
| Service | Responsibility | Used by |
|---|---|---|
| auth | | |
| users / orgs | | |
| notifications | | |
| uploads | | |
| billing | | |

## 7. Environment Variables
```
# filled progressively; every variable also goes into .env.example
ROOT_DOMAIN=
DATABASE_URL=
```
