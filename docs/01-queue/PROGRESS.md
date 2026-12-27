# PROGRESS.md: 01 Digital Queue

> Updated by the agent at the end of **every** session. Newest log entries at the top.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

## Status summary
| Phase | Name | Status | Branch | Started | Finished |
|---|---|---|---|---|---|
| 1 | Queue engine | ✅ | `feat/queue-phase-1` | 2026-12-27 | 2026-12-27 |
| 2 | Customer experience | 🟨 | `feat/queue-phase-2` | 2026-12-27 | — |
| 3 | Staff console, entry points & push | 🟨 | `feat/queue-phase-3` | 2026-12-27 | — |
| 4 | Display, statistics & 🚀 launch | 🟨 | `feat/queue-phase-4` | 2026-12-27 | — |
| 5 | SMS & smarter queues | 🟨 | `feat/queue-phase-5` | 2026-12-27 | — |
| 6 | Advanced features | 🟨 | `feat/queue-phase-6` | 2026-12-27 | — |

**Current phase:** none open; phases 2 to 6 wait for the owner (see the log)
**Next task:** core Phase 4

---

## Current phase plan
_(Written before coding a phase: steps, files, models, endpoints, tests, risks.)_

---

## Log
### 2026-12-27 · MODE: AUDIT
- **Verdict: go for staging, no-go for customers** until the open points below are closed
- ✅ Checked
  - Security: protection of every route reviewed, SQL is parameterised, no secret in the Git history, no known vulnerability in production packages
  - Speed: on a simulated slow 4G phone (1.6 Mbit/s, 150 ms, processor 4 times slower), the join page is ready in 2.3 to 2.8 s (target: 3 s)
  - Accessibility: no WCAG A or AA problem found by axe on 23 screens. It finds only part of all problems
  - Languages: 658 texts, the same keys in French, Arabic and English
- 🐛 Found and fixed
  - When a mail server refused an email, the person's address was written to the logs (test: `apps/api/test/mail.test.ts`)
  - Database errors could repeat names and phones in the logs: shorter format
  - Two login routes had no rate limit
- ⚠️ Open: real iPhone, Android, NFC tag and TV; legal check (Q4); Arabic review; staging server; a real SMS, WhatsApp message, payment and Google login
- The differences with the source plan are listed at the end of `PHASES.md`

### 2026-12-27 · Phase 6 built (no real WhatsApp message yet)
- ✅ Done: joining online with check-in by scan, location check, transfer, branches, WhatsApp channel, TV voices and pictures, work per person, CSV, hiding "Powered by Dowr"
- 🧪 How to test: `pnpm dev`, activate Pro Ultimate in the admin area. Automatic: `apps/api/test/{remote,transfer,branches}.test.ts`, `apps/web/e2e/advanced.spec.ts`
- 📋 Evidence: old data moved to a first branch by the real migration (test); a remote customer who doesn't scan in time loses the turn (test); the CSV is searched for names (none)
- 🐛 Found by a test: after a transfer, the customer's page could keep the old service name
- ⏭️ Next: core Phase 4
- ⚠️ Not done: no WhatsApp message was ever sent, no voice was ever heard (the test uses a fake one), no real TV, no promo videos

### 2026-12-27 · Phase 5 built (no SMS provider yet)
- ✅ Done: SMS credits with history and refunds, SMS alerts, low-credit warning, wait shown as a range, priority, drag to reorder (mouse, touch, keyboard)
- 🧪 How to test: `pnpm dev`, add credits in the admin area, turn SMS on in a queue; messages arrive in Mailpit (http://localhost:8035). Automatic: `apps/api/test/sms.test.ts`, `apps/web/e2e/sms-order.spec.ts`
- 📋 Evidence: simultaneous sends never take the balance below zero; a refused SMS gives its credit back and the call goes through
- ⏭️ Next: Phase 6
- ⚠️ Not done: no real SMS was ever sent. It needs a provider (Q5), then its request format in `sms.channel.ts` and its delivery reports

### 2026-12-27 · Phase 4 built (not launched)
- ✅ Done: TV screen, statistics, thanks page with review and private feedback, colours, subscription page, landing, pricing, privacy policy, terms, 30-day erasing
- 🧪 How to test: `pnpm dev`, then activate Pro Ultimate in the admin area. Automatic: `apps/web/e2e/launch.spec.ts`, `apps/api/test/{display,stats}.test.ts`
- 📋 Evidence: TV and public answers are searched for names, phones and notes (none); a 31-day-old ticket is erased and a 28-day-old one is kept; no known vulnerability in production packages
- ⏭️ Next: Phase 5
- ⚠️ Not done, because they need the owner: price (Q1), legal check (Q4), server, 3 real businesses. The TV screen was only seen in a desktop browser, never on a real TV

### 2026-12-27 · Phase 3 built
- ✅ Done: staff console, walk-ins, notes, queue / service / counter settings, setup checklist, PDF poster, NFC writing, web push with delivery log, iPhone help
- 🧪 How to test: `pnpm dev`, sign up at http://app.localhost:3100 and follow the checklist. Automatic: `apps/web/e2e/staff.spec.ts`
- 📋 Evidence: a 20-customer day is played from one screen and followed on a second one; the QR code was decoded from the rendered PDF; each alert is sent once
- ⏭️ Next: Phase 4
- ⚠️ Notes: real phones, NFC tags and real push messages were never tried
- 🐛 Found by a test: the push library had no default export, so the first real alert would have failed

### 2026-12-27 · Phase 2 built
- ✅ Done: scan → join → live ticket → "your turn" screen with sound and vibration, "I'm coming", more time, leave, closed / paused / full pages, in three languages
- 🧪 How to test: `pnpm test:e2e` (file `apps/web/e2e/customer.spec.ts`)
- 📋 Evidence: a call reaches the open page in under 2 seconds; the page recovers after a network cut; a copied join link is refused
- ⏭️ Next: Phase 3
- ⚠️ Notes: never tried on a real phone. Sound and vibration can't be heard by a test

### 2026-12-27 · Phase 1 built
- ✅ Done: queues, services, counters, numbering, calling, statuses, timers, live updates. API only, no screens yet
- 🧪 How to test: `pnpm --filter @dowr/api test`
- 📋 Evidence for the acceptance criteria: `apps/api/test/queue-engine.test.ts` and `queue-setup.test.ts`. Without the queue lock, the two-counter test fails, so it does detect the problem
- ⏭️ Next: Phase 2
- ⚠️ Notes: started before core Phases 1 and 3 were closed, at the owner's request ("make next phase right now and make all done"). They only wait for GitHub, a server and a domain

### 2026-12-27 · MODE: IMPORT
- ✅ Done: docs written from `docs/inbox/1-Digital-Queue-System-Plan.md`; 4 decisions made by the owner (ADR-002 to ADR-005)
- 🧪 How to test: read `REQUIREMENTS.md` §1 (conflicts and gaps) and `ROADMAP.md`
- ⏭️ Next: wait for core Phase 3
- ⚠️ Notes: documentation only, no application code

## Blockers
_None._

## Questions for owner
- Q1, Q4 and Q5 in `REQUIREMENTS.md` §11

## Suggestions (not in the plan, for the owner to decide)
- Contact SMS providers before launch, so that the contract does not delay Phase 5

## Real-world feedback (after launch)
_None yet._
