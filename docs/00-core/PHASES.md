# PHASES.md: Core

> **Template with sensible default core phases.** Adjusted by the agent in `MODE: INIT` / `MODE: IMPORT` to fit the project.

---

## Phase 1: Repository and Foundations
**Goal:** a clean project that runs locally with one command.
### Tasks
- [ ] Repository structure from ARCHITECTURE.md §2
- [ ] Strict typing, lint, formatter
- [ ] Local services (docker-compose: DB, cache, storage, mail catcher)
- [ ] DB/ORM setup + first migration
- [ ] `.env.example` files
- [ ] Health endpoint
- [ ] i18n setup (+ RTL if needed)
- [ ] UI base (layout, theme, components)
- [ ] Test setup (unit + integration + one e2e smoke test)
- [ ] CI: lint + typecheck + tests on every push
### Acceptance criteria
- [ ] One command starts everything with no errors
- [ ] Every UI language renders (RTL correct if any)
- [ ] CI green

---

## Phase 2: Accounts and Access
**Goal:** users can sign up, log in, and only see their own data.
### Tasks
- [ ] Shared models from REQUIREMENTS.md §4 (users, organizations/accounts, roles…)
- [ ] Register / login / logout / refresh / password reset
- [ ] Roles and permissions
- [ ] Ownership guard on every query
- [ ] Rate limiting on auth
- [ ] App shell (navigation, settings, profile)
### Acceptance criteria
- [ ] Sign up → log in → see the app in every language
- [ ] User A cannot access User B's data (test)
- [ ] Tests pass

---

## Phase 3: Shared Services, Admin and Deploy
**Goal:** everything modules need, live on a staging server.
### Tasks
- [ ] Shared services from ARCHITECTURE.md §6 needed by the first module (uploads, notifications, billing/plans…)
- [ ] Super-admin basics
- [ ] URL helper + env-based domains (no hard-coded URLs)
- [ ] Deploy: containers, reverse proxy, HTTPS, staging, daily backups, error tracking
### Acceptance criteria
- [ ] Staging online with HTTPS, backups run, errors reported
- [ ] No hard-coded domain (grep check)
- [ ] Tests pass

---

## Phase 4: Backlog (after first launch)
- [ ] 
