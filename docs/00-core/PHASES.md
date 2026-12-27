# PHASES.md: Core

> Spec: `REQUIREMENTS.md` + `ARCHITECTURE.md`

---

## Phase 1: Repository and Foundations
**Goal:** a clean project that runs locally with one command.
### Tasks
- [x] Monorepo from ARCHITECTURE.md §2
- [x] TypeScript strict, lint, formatter
- [x] docker-compose: PostgreSQL, Redis, RustFS, mail catcher
- [x] Prisma setup + first migration
- [x] `.env.example` files + validation of env variables at startup
- [x] Health endpoint (API, database, Redis)
- [x] i18n AR (RTL) / FR / EN
- [x] UI base: layout, theme, components
- [x] URL helper (`packages/shared/src/urls.ts`)
- [x] Test setup: unit, integration, one e2e smoke test
- [x] CI: lint + typecheck + tests on every push
### Acceptance criteria
- [x] One command starts everything with no errors
- [x] The home page renders in AR (RTL), FR and EN at 375 px
- [ ] CI green (written, never run: waits for the private GitHub repository)

---

## Phase 2: Accounts and Access
**Goal:** owners sign up, create a business, invite members, and only see their own data.
### Tasks
- [x] Models: User, Session, PasswordReset, Business, Member, AuditLog
- [x] Register / login / logout / refresh / password reset by email
- [x] Create and edit a business (name, address, hours, languages)
- [x] Roles and permissions (REQUIREMENTS.md §3)
- [x] Ownership guard on every private query
- [x] Invite, change role, remove members
- [x] Rate limiting on auth
- [x] App shell: navigation, settings, profile
### Acceptance criteria
- [x] Sign up → create a business → log out → log in, in every language
- [x] User A cannot read or change Business B's data (tests)
- [x] Staff cannot open owner pages or call owner endpoints (tests)
- [x] Tests pass

---

## Phase 3: Shared Services, Admin and Deploy
**Goal:** everything the queue module needs, live on staging.
### Tasks
- [x] Plans: one limits file, API enforcement, expiry back to Free, PlanChange history
- [x] Super admin: list businesses, activate / extend / end a plan
- [x] Entry points: create, re-point, `/t/:code` redirect, scan counter
- [x] Logo upload
- [x] Notification service: channel interface (the delivery log comes with tickets, 01-queue Phase 3)
- [x] Realtime base: Socket.io with room authorisation
- [ ] Deploy staging: Docker, Nginx, HTTPS, Sentry, uptime check (setup written and rehearsed locally; needs a server and a domain)
- [x] Daily backups + one tested restore
### Acceptance criteria
- [ ] Staging online with HTTPS; a test error appears in Sentry
- [x] A backup was restored successfully
- [x] Re-pointing an entry point works without changing its code
- [x] No hard-coded domain (grep check)
- [x] Tests pass

---

## Phase 4: Payments and More Logins (after launch)
**Goal:** businesses pay by themselves and log in more easily.
### Tasks
- [ ] Online payment + verified, repeat-safe webhooks: built for Konnect, never tried with a real account (Q6)
- [x] Subscription page: renew, history
- [ ] Google login: built, never tried with real Google keys
- [ ] Phone login with SMS code: built, waits for an SMS provider (Q5)
### Acceptance criteria
- [x] A test payment activates the plan once, even if the webhook is sent twice
- [x] Google and phone logins link to the right account
- [x] Tests pass
