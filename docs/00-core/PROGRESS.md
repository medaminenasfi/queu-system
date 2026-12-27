# PROGRESS.md: Core

> Updated by the agent at the end of **every** session. Newest log entries at the top.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

## Status summary
| Phase | Name | Status | Branch | Started | Finished |
|---|---|---|---|---|---|
| 1 | Repository & foundations | 🟦 | `feat/core-phase-1` | — | — |
| 2 | Accounts & access | ⬜ | — | — | — |
| 3 | Shared services, admin & deploy | ⬜ | — | — | — |
| 4 | Payments & more logins | ⬜ | — | — | — |

**Current phase:** Phase 1 (planned)
**Next task:** owner approves the Phase 1 plan, then step 1

---

## Current phase plan
### Phase 1: Repository and Foundations (🟦 waiting for the owner's OK)
**Goal:** `pnpm dev` starts everything; an empty but real app runs in AR, FR and EN. No product features.

**Checked on the owner's PC (2026-12-27):** Node 24.19, pnpm 10.30, Docker 29 are installed. The standard ports belong to the `qr-menu` and `wafa` projects, which must not be touched.

| Service | Local port |
|---|---|
| Web | 3100 |
| API | 4100 |
| PostgreSQL | 5442 |
| Redis | 6389 |
| File storage (API / console) | 9010 / 9011 |
| Mail catcher (SMTP / inbox) | 1035 / 8035 |

#### Steps (one commit each)
1. **Monorepo:** `package.json`, `pnpm-workspace.yaml`, strict `tsconfig.base.json`, lint and formatter, `.gitattributes` (stable line endings on Windows). Check that the current major versions work together, then pin them
2. **Shared package:** `packages/shared` with the URL helper and the env schema, both unit tested
3. **Local services:** `docker-compose.yml`, project name `dowr`, health checks, `.env.example` files
4. **API:** `apps/api` (NestJS): env validation at startup, `/v1` prefix, common error format, `GET /v1/health` (API, database, Redis)
5. **Database:** Prisma setup + first migration. No business tables: they come in Phase 2
6. **Web:** `apps/web` (Next.js, Tailwind, shadcn/ui): theme, base layout, simple home page
7. **Languages:** next-intl with FR (default), AR (RTL) and EN, language switcher, test that all three files have the same keys
8. **Tests:** Vitest (unit), Supertest (API with a real database), Playwright (home page in 3 languages at 375 px)
9. **CI:** GitHub Actions: lint, typecheck and tests as parallel jobs
10. **Docs:** getting started in `README.md`, then check every acceptance criterion

#### Data model
First migration only creates the database baseline. No product models.

#### Endpoints and pages
`GET /v1/health` · home page `/fr`, `/ar`, `/en`

#### Tests
- URL helper and env validation, including missing values
- Health answers "ok", and reports a problem when Redis or the database is down
- Home page: correct language and direction, no sideways scrolling at 375 px

#### Risks
| Risk | Answer |
|---|---|
| Very recent major versions (TypeScript 7, Prisma 8, NestJS 12, ESLint 10) may not all work together | Tested in step 1. If one blocks, use the previous major and record an ADR |
| Clash with the owner's other projects | Own ports, own Docker project name and volumes |
| Spaces in the project path | Scripts quote every path; checked on Windows |

---

## Log
### 2026-12-27 · Phase 1 planned
- ✅ Done: docs approved and merged to `main`; plans reduced to Free and Pro Ultimate (ADR-011); Phase 1 plan written
- 🧪 How to test: read "Current phase plan" above
- ⏭️ Next: owner's OK, then step 1
- ⚠️ Notes: no application code yet

### 2026-12-27 · MODE: IMPORT
- ✅ Done: docs written from `docs/inbox/1-Digital-Queue-System-Plan.md`; 4 decisions made by the owner (ADR-002 to ADR-005)
- 🧪 How to test: read `REQUIREMENTS.md` §1 (conflicts and gaps) and `ROADMAP.md`
- ⏭️ Next: owner approves the docs, then core Phase 1
- ⚠️ Notes: documentation only, no application code

## Blockers
_None._

## Questions for owner
- **GitHub:** the "CI green" criterion needs a GitHub repository. None is connected yet
- **Local file storage:** the docs say MinIO, but `qr-menu` and `wafa` use RustFS. Use RustFS here too? Both speak the same S3 protocol
- Q2, Q3 and Q6 in `REQUIREMENTS.md` §11

## Suggestions (not in the plan, for the owner to decide)
_None._

## Real-world feedback (after launch)
_None yet._
