# PHASES.md: Core

> Spec: `REQUIREMENTS.md` + `ARCHITECTURE.md`

---

## Phase 1: Repository and Foundations
**Goal:** a clean project that runs locally with one command.
### Tasks
- [ ] Monorepo from ARCHITECTURE.md §2
- [ ] TypeScript strict, lint, formatter
- [ ] docker-compose: PostgreSQL, Redis, RustFS, mail catcher
- [ ] Prisma setup + first migration
- [ ] `.env.example` files + validation of env variables at startup
- [ ] Health endpoint (API, database, Redis)
- [ ] i18n AR (RTL) / FR / EN
- [ ] UI base: layout, theme, components
- [ ] URL helper (`packages/shared/src/urls.ts`)
- [ ] Test setup: unit, integration, one e2e smoke test
- [ ] CI: lint + typecheck + tests on every push
### Acceptance criteria
- [ ] One command starts everything with no errors
- [ ] The home page renders in AR (RTL), FR and EN at 375 px
- [ ] CI green

---

## Phase 2: Accounts and Access
**Goal:** owners sign up, create a business, invite members, and only see their own data.
### Tasks
- [ ] Models: User, Session, PasswordReset, Business, Member, AuditLog
- [ ] Register / login / logout / refresh / password reset by email
- [ ] Create and edit a business (name, address, hours, languages)
- [ ] Roles and permissions (REQUIREMENTS.md §3)
- [ ] Ownership guard on every private query
- [ ] Invite, change role, remove members
- [ ] Rate limiting on auth
- [ ] App shell: navigation, settings, profile
### Acceptance criteria
- [ ] Sign up → create a business → log out → log in, in every language
- [ ] User A cannot read or change Business B's data (tests)
- [ ] Staff cannot open owner pages or call owner endpoints (tests)
- [ ] Tests pass

---

## Phase 3: Shared Services, Admin and Deploy
**Goal:** everything the queue module needs, live on staging.
### Tasks
- [ ] Plans: one limits file, API enforcement, expiry back to Free, PlanChange history
- [ ] Super admin: list businesses, activate / extend / end a plan
- [ ] Entry points: create, re-point, `/t/:code` redirect, scan counter
- [ ] Logo upload
- [ ] Notification service: channel interface (the delivery log comes with tickets, 01-queue Phase 3)
- [ ] Realtime base: Socket.io with room authorisation
- [ ] Deploy staging: Docker, Nginx, HTTPS, Sentry, uptime check
- [ ] Daily backups + one tested restore
### Acceptance criteria
- [ ] Staging online with HTTPS; a test error appears in Sentry
- [ ] A backup was restored successfully
- [ ] Re-pointing an entry point works without changing its code
- [ ] No hard-coded domain (grep check)
- [ ] Tests pass

---

## Phase 4: Payments and More Logins (after launch)
**Goal:** businesses pay by themselves and log in more easily.
### Tasks
- [ ] Online payment + verified, repeat-safe webhooks
- [ ] Subscription page: renew, history
- [ ] Google login
- [ ] Phone login with SMS code (needs 01-queue Phase 5)
### Acceptance criteria
- [ ] A test payment activates the plan once, even if the webhook is sent twice
- [ ] Google and phone logins link to the right account
- [ ] Tests pass
