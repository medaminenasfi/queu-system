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

### ADR-012 · Local storage and pinned versions
- **Date:** 2026-12-27
- **Decision:** RustFS instead of MinIO for local and server file storage. TypeScript 6.0 and Prisma 7.10 instead of the newest majors
- **Why:** the owner's other projects already use RustFS, and both speak the S3 protocol. The lint tools don't support TypeScript 7 yet, and Prisma's client package is still on version 7
- **Consequences:** try the newer versions again later, as a separate task
- **Status:** ✅ RustFS accepted by the owner; versions follow the Phase 1 plan

### ADR-013 · The browser reaches the API through `/api` on the same host
- **Date:** 2026-12-27
- **Decision:** pages call `/api/v1/…` on their own host. Next.js forwards it in development, Nginx in production. `api.` serves the WebSocket, health checks and outside callers. The WebSocket receives a 60-second token instead of cookies
- **Why:** login cookies stay first-party and belong to one host, so `app.` and `admin.` have separate logins, and no cross-origin rules are needed
- **Status:** ✅ Applied in core Phases 2 and 3

### ADR-014 · Invitations use the password link
- **Date:** 2026-12-27
- **Decision:** inviting a new email creates the user without a password and sends a 7-day link to choose one. Someone who already has an account is added directly and told by email
- **Why:** no extra data model; one well-tested link mechanism
- **Status:** ✅ Applied in core Phase 2

### ADR-015 · An expired plan blocks additions and deletes nothing
- **Date:** 2026-12-27
- **Decision:** when Pro Ultimate ends, the business is treated as Free. Nothing is deleted and current members keep access, but nothing can be added above the Free limits
- **Why:** a late payment must not destroy a customer's setup
- **Consequences:** a business could keep its team without paying. The owner may want a stricter rule before launch
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-016 · Queue engine details
- **Date:** 2026-12-27
- **Decision:**
  1. Every action locks its **queue row** first, instead of `FOR UPDATE SKIP LOCKED` on tickets
  2. Timers are repeated BullMQ jobs that look in PostgreSQL for work that is due, instead of one Redis timer per ticket
  3. `serviceDate` changes at local midnight, or when yesterday's opening hours end if they run past midnight
  4. `Queue.openedAt` is added, so that auto-close happens once per closing time
  5. The automatic next call follows an expired timer only, not the No-show button
- **Why:** (1) `SKIP LOCKED` jumps over a customer whose ticket is being edited at that moment, which breaks "no customer skipped". (2) Emptying Redis would forget the timers. (3) In Ramadan, shops open past midnight and people waiting must not lose their turn. (4) Staff can reopen after closing time. (5) Staff who press No-show are present and choose what comes next
- **Consequences:** a no-show can be up to 5 seconds late
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-017 · Display, statistics and privacy details
- **Date:** 2026-12-27
- **Decision:**
  1. The TV's live room is named after the hash of its key, so replacing the link also cuts the live updates
  2. The kind of phone (iPhone, Android, other) is stored with each ticket, nothing more precise
  3. Feedback messages are erased 30 days after they are sent; ratings stay
  4. The erasing job runs every hour, so a server that was off catches up
  5. Price, contact details and the operator's name are environment variables of the web app
- **Why:** (1) the TV has no account. (2) `PLAN.md` §12 needs the no-show rate by phone type. (3) customers may sign their message, and the join page promises 30 days. (5) Q1 is open and must not need a new build
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-018 · SMS, credits and line order
- **Date:** 2026-12-27
- **Decision:**
  1. An SMS is sent only when the ticket has a phone number and no web push could be sent for the same alert
  2. One SMS = one credit = one segment; the text is shortened to fit. The credit is taken before sending and given back if the gateway refuses
  3. Without credits, calls continue and no SMS is sent
  4. The gateway adapter is a plain JSON POST until a provider is chosen (Q5). In development, SMS arrive in Mailpit
  5. The wait is shown as a range in steps of 5 minutes, from the last 10 served tickets blended with the configured duration
  6. Priority and manual moves are written to the audit log
- **Why:** (1) push is free and credits are paid. (2) the owner can count what they pay for. (5) one exact number is read as a promise
- **Consequences:** a phone that accepts a push but shows nothing gets no SMS
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-019 · Joining online, branches and TV details
- **Date:** 2026-12-27
- **Decision:**
  1. Someone who joined online has `checkInMin` minutes (5 by default) after the call to scan the code at the door. Then the usual no-show rule applies
  2. A transfer to another queue gives a new number at the end of that line, and the wait is counted again from there
  3. The visitor's location is compared once and never stored
  4. Every business has at least one branch; existing queues moved to it
  5. The CSV has no names, phones, notes or answers
  6. WhatsApp is tried before SMS when the owner chooses it. "Accepted by Meta" counts as sent, because delivery reports are not read
  7. The TV shows pictures only. The voice comes from the TV's own browser
- **Why:** (2) numbers are unique per queue and day. (3) and (5) minimal personal data. (7) videos need much more storage and bandwidth on one server
- **Consequences:** a number without WhatsApp can cost a credit and receive nothing. A TV without an Arabic voice stays silent in Arabic, and the screen says so
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-020 · Online payment and new ways to log in
- **Date:** 2026-12-27
- **Decision:**
  1. Konnect is the first payment provider, off until its keys are set. Another one needs only a new class in `payment-provider.ts`
  2. A webhook is only a hint. The API asks the provider for the payment and compares the amount, the currency and the order before it extends the plan
  3. Payments are for 1 or 12 months (12 cost 10), once, without automatic renewal. Remaining days are kept
  4. Pending payments are checked again every 5 minutes for a day, and while the subscription page is open
  5. Google accounts are recognised by Google's identifier. The first link to an account whose email was never proved removes its password and phone and logs it out everywhere. The same happens to the phone at the first password reset
  6. A phone can be used to log in only after it was confirmed from the profile. It cannot create an account
  7. The super admin area accepts email and password only
- **Why:** (1) it is Tunisian and has public documentation; the owner has not chosen yet (Q6). (2) Konnect documents no signature, so anyone could call the address. (5) sign-up does not check emails, so an attacker could prepare an account for someone else
- **Consequences:** an owner who only reset their password may have to add their phone again, once
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

### ADR-021 · New look: the enamel number plate
- **Date:** 2026-12-30
- **Decision:**
  1. The whole site follows one idea: the blue enamel number plate seen on streets. It is the logo, the ticket number, the counter number, the TV tile and the 404 page
  2. Each colour has one meaning. Blue is for actions and numbers, marigold for "your turn" or "needs you", green for open or done, red for errors
  3. All colours, sizes and shadows are tokens in `apps/web/src/app/globals.css`. Emails, the poster and the app manifest read theirs from `packages/shared/src/brand.ts`
  4. Barlow Semi Condensed is used for titles and numbers, IBM Plex Sans Arabic for text in the three languages. They replace Readex Pro and are served from our own domain
  5. Light theme only. The TV screen is the exception: it stays dark so it can be read from far away
  6. The default colour in the database (`#0b6b57`) does not change. A business that still has it is shown in Dowr blue, because it never chose a colour
- **Why:** one green was used for the brand, buttons, "open", success and charts, so "your turn" did not stand out. Pages had no visual identity and wasted most of a computer screen
- **Consequences:** printed posters made before this change stay green and still work. A business that wants exactly the old green cannot choose it, but can choose a close one. Pages weigh a little more (see `PROGRESS.md`)
- **Status:** 🟦 Proposed (applied; to be confirmed by the owner)

<!-- Template
### ADR-XXX · Title
- **Date:**
- **Decision:**
- **Why:**
- **Alternatives:**
- **Consequences:**
- **Status:** 🟦 Proposed / ✅ Accepted / ❌ Rejected / ♻️ Replaced by ADR-YYY
-->
