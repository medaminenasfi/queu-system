# DECISIONS.md: Decision Log (ADR)

> Every important technical or product decision gets an entry. Newest at the bottom. Never delete entries: replace them with a new one.
> "C" and "G" numbers refer to `REQUIREMENTS.md` §1.

---

### ADR-001 · Docs-driven workflow with this kit
- **Date:** 2026-12-27
- **Decision:** the project follows AGENTS.md, MASTER-PROMPT.md and the docs structure (core + modules + ROADMAP)
- **Why:** clear scope, phase-by-phase progress, memory between agent sessions
- **Status:** ✅ Accepted

### ADR-002 · Product name: Dowr
- **Date:** 2026-12-27
- **Decision:** the product is called Dowr (دور). The domain stays configurable through `ROOT_DOMAIN`
- **Alternatives:** Nawba, WaitLess, Ticky
- **Status:** ✅ Accepted by the owner

### ADR-003 · SMS right after launch (C1)
- **Date:** 2026-12-27
- **Decision:** launch with live page, sound, vibration where supported, and web push. SMS is the first phase after launch
- **Why:** faster launch, as in the source plan
- **Alternatives:** SMS at launch
- **Consequences:** iPhone customers with a locked phone can miss their turn during the pilot. The ticket page must explain this, and missed turns are tracked
- **Status:** ✅ Accepted by the owner

### ADR-004 · "Arrived" step in the staff flow (C2)
- **Date:** 2026-12-27
- **Decision:** CALLED → Arrived → SERVING → SERVED. "Call next" closes the counter's current SERVING ticket
- **Why:** no false no-shows, and real service durations
- **Alternatives:** "Served" on arrival; no automatic no-show
- **Status:** ✅ Accepted by the owner

### ADR-005 · Free + Pro at launch (C3)
- **Date:** 2026-12-27
- **Decision:** Business is shown as "Coming soon" until 01-queue Phase 6 is done
- **Why:** nobody pays for a missing feature
- **Status:** ♻️ Replaced by ADR-011

### ADR-006 · Stack and structure
- **Date:** 2026-12-27
- **Decision:** the stack of the source plan §17 in a pnpm monorepo (`apps/web`, `apps/api`, `packages/shared`)
- **Why:** chosen in the source plan; one language and shared types everywhere
- **Status:** ✅ Accepted by the owner

### ADR-007 · Queue, Service and Counter are separate (C6, C7)
- **Date:** 2026-12-27
- **Decision:** a queue is a line, a service is a choice with a duration, a counter can serve several queues. Order uses `priority` then `sortKey`
- **Why:** a barber offering several services has one line; moving back requires a sortable key
- **Status:** ✅ Accepted by the owner

### ADR-008 · PostgreSQL is the only source of truth (C9)
- **Date:** 2026-12-27
- **Decision:** queue actions run in PostgreSQL transactions. Redis only does cache, pub/sub, rate limits and jobs
- **Why:** no lost or duplicated turns if Redis restarts
- **Status:** ✅ Accepted by the owner

### ADR-009 · Complete Pro before launch (C4)
- **Date:** 2026-12-27
- **Decision:** every feature the source plan put in "Pro", except SMS, is built before launch. Former Business features follow later (ADR-011)
- **Why:** the paid plan is on sale from day one
- **Consequences:** more work before launch than the 4 weeks in the source plan
- **Status:** ✅ Accepted by the owner

### ADR-010 · 30-day retention of customer data (G13)
- **Date:** 2026-12-27
- **Decision:** customer personal data is erased 30 days after the ticket date
- **Why:** clinics and labs are target customers; keep as little as possible
- **Status:** ✅ Accepted by the owner

### ADR-011 · Two plans: Free and Pro Ultimate
- **Date:** 2026-12-27
- **Decision:** the Business plan is removed. Pro Ultimate is the only paid plan: no limits on queues, services, counters, people or tickets, and it receives the former Business features as they are built. SMS and WhatsApp still use paid credits
- **Why:** simpler to sell, and shops with 3 or more chairs fit from day one
- **Alternatives:** unlimited Pro + Business for extra features; no limits on either plan
- **Consequences:** the 129 TND plan disappears, so the source plan's revenue projection no longer applies. The price must be decided before launch (REQUIREMENTS.md Q1). The TV screen must show several counters at launch. In code the plan is `PRO`
- **Status:** ✅ Accepted by the owner (replaces ADR-005)

<!-- Template
### ADR-XXX · Title
- **Date:**
- **Decision:**
- **Why:**
- **Alternatives:**
- **Consequences:**
- **Status:** 🟦 Proposed / ✅ Accepted / ❌ Rejected / ♻️ Replaced by ADR-YYY
-->
