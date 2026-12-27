# PROGRESS.md: 01 Digital Queue

> Updated by the agent at the end of **every** session. Newest log entries at the top.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

## Status summary
| Phase | Name | Status | Branch | Started | Finished |
|---|---|---|---|---|---|
| 1 | Queue engine | ✅ | `feat/queue-phase-1` | 2026-12-27 | 2026-12-27 |
| 2 | Customer experience | 🟨 | `feat/queue-phase-2` | 2026-12-27 | — |
| 3 | Staff console, entry points & push | ⬜ | — | — | — |
| 4 | Display, statistics & 🚀 launch | ⬜ | — | — | — |
| 5 | SMS & smarter queues | ⬜ | — | — | — |
| 6 | Advanced features | ⬜ | — | — | — |

**Current phase:** 3
**Next task:** staff console

---

## Current phase plan
_(Written before coding a phase: steps, files, models, endpoints, tests, risks.)_

---

## Log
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
