# PROGRESS.md: Core

> Updated by the agent at the end of **every** session. Newest log entries at the top.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

## Status summary
| Phase | Name | Status | Branch | Started | Finished |
|---|---|---|---|---|---|
| 1 | Repository & foundations | 🟨 | `feat/core-phase-1` | 2026-12-27 | — |
| 2 | Accounts & access | ✅ | `feat/core-phase-2` | 2026-12-27 | 2026-12-27 |
| 3 | Shared services, admin & deploy | 🟨 | `feat/core-phase-3` | 2026-12-27 | — |
| 4 | Payments & more logins | 🟨 | `feat/core-phase-4` | 2026-12-27 | — |

**Current phase:** Phases 1, 3 and 4, waiting for the owner (see Blockers)
**Next task:** push once the repository is private → CI green → merge to `main` → staging

---

## Current phase plan
_None open. The Phase 1 plan is in the Git history (commit "docs: plan core phase 1"). The owner asked for Phases 1 to 3 in one go on 2026-12-27, so Phases 2 and 3 started before Phase 1 was closed._

---

## Log
### 2026-12-30 · New look for every page
- ✅ Done: the owner asked for a full visual audit and redesign. Every page was redrawn (public, customer, TV, login, staff app, super admin), with a phone menu, a side menu on computers and shared components (ADR-021). No route, API or database change, and no new dependency
- 🧪 How to test: `pnpm dev`, then http://localhost:3100 and http://app.localhost:3100. Automatic: `pnpm lint`, `pnpm typecheck`, `pnpm test`, then `pnpm build && pnpm test:e2e` with `pnpm dev` stopped
- 📋 Evidence
  - 165 API, 22 shared, 11 web and 36 browser tests pass
  - 48 pages and states checked in three languages at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px: nothing overflows
  - The accessibility checker (axe, WCAG 2.2 AA) finds nothing on 192 pages, in French and Arabic, phone and computer
  - On a simulated slow phone, main content appears in 0.87 to 0.96 s. It was 0.70 to 0.76 s: the new fonts are heavier
- 🐛 Found and fixed on the way: three pages too wide at 320 px, keyboard focus hidden behind the bottom bar on phones, chart bars too small to tap
- ⏭️ Next: the owner looks at the pages and confirms ADR-021
- ⚠️ Not done: no real phone, TV or screen reader was used. The new Arabic texts need a native reader

### 2026-12-27 · Phase 4 built (no real payment or Google account yet)
- ✅ Done: paying for 1 or 12 months online (Konnect), plan history, "Continue with Google", phone login by SMS code, privacy policy updated
- 🧪 How to test: in `.env`, set `PAYMENT_PROVIDER=test` and a `PRO_PRICE_TND`, then `pnpm dev` and open Settings > Subscription. Automatic: `apps/api/test/{payments,login-methods}.test.ts`, `apps/web/e2e/billing.spec.ts`
- 📋 Evidence: 8 webhooks at the same moment extend the plan once; a wrong amount, currency or order activates nothing; a late or lost webhook is caught up; forged, expired and replayed Google tokens are refused
- 📦 Production images rebuilt from this code and started locally over HTTPS: a full visit, the PDF poster, backup and restore work, and no login code reaches the logs. 164 API tests, 22 shared, 9 web and 35 browser tests pass
- 🐛 Security point handled: sign-up does not check emails, so someone could open an account with another person's address and wait. The first proof of ownership now closes that account's other ways in
- ⏭️ Next: see "Next task"
- ⚠️ Not done: no real payment, Google login or login SMS was ever made. Konnect's documentation does not describe the page shown after paying, nor a webhook signature

### 2026-12-27 · Phases 1, 2 and 3 built
- ✅ Done
  - **Phase 1:** monorepo, local services, health check, three languages, tests, CI file
  - **Phase 2:** sign up, log in, password reset, businesses, opening hours, team and roles, profile
  - **Phase 3:** plan limits, super admin, entry points, logo, notification and realtime bases, error tracking, server setup with HTTPS and backups
- 🧪 How to test
  - `pnpm dev`, then sign up at http://app.localhost:3100
  - Emails arrive at http://localhost:8035
  - Super admin: see `README.md`, then http://admin.localhost:3100
- 📋 Evidence: 41 API tests, 12 shared tests, 9 web tests, 14 browser tests. The production images were started locally over HTTPS with a self-signed certificate; sign-up, logo, scan, WebSocket, backup, restore and off-site copy were checked there
- ⏭️ Next: see "Next task"
- ⚠️ Problems found and fixed
  - A form sent before the page had loaded could put the password in the address
  - Logins waited over 5 seconds when Redis was down, and a live update could have stopped the API
  - Sentry collects cookies and request contents by default: switched off
  - Nginx's default log recorded private ticket links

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
| # | Blocks | Needed from the owner |
|---|---|---|
| B1 | Phase 1 (CI) and merging to `main` | Make `medaminenasfi/queu-system` private. It was still public on 2026-12-27, so nothing was pushed |
| B3 | Phase 4 | Confirm Konnect or name another provider (Q6), its account, and the monthly price (Q1). A Google Cloud project for Google login |
| B2 | Phase 3 (staging) | A server and a domain (Q2, Q3), an email sender, a Sentry project, and a place for off-site backups |

## Questions for owner
- Q2, Q3 and Q6 in `REQUIREMENTS.md` §11
- ADR-015: when Pro Ultimate expires, should team members keep access? Today they do
- A native Arabic speaker should review the Arabic texts
- ADR-021: is the new look approved?

## Known gaps
- Errors in visitors' browsers are not tracked, only API errors
- Re-pointing an entry point was tested with a stand-in queue; the screen for it comes with real queues in 01-queue
- Staging, Let's Encrypt and Sentry were never tested against the real services

## Suggestions (not in the plan, for the owner to decide)
- Transfer a business to another owner
- Confirm email addresses at sign-up
- Clean up old sessions and expired password links with a daily job (fits the anonymisation job in 01-queue Phase 4)

## Real-world feedback (after launch)
_None yet._
