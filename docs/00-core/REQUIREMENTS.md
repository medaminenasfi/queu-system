# REQUIREMENTS.md: General Requirements

> Written in `MODE: IMPORT` on 2026-12-27 from `docs/inbox/1-Digital-Queue-System-Plan.md` (called "the source plan" below).
> The single general source of truth for everything shared by all modules. **Overrides module `PLAN.md` files** when they conflict.

---

## 1. Investigation

There is one source file, so these are contradictions and gaps **inside** the source plan (§ = section of that file).
Status: ✅ approved by the owner (all rows, 2026-12-27).

### Conflicts
| # | Topic | What the source says | Problem | Resolution | Status |
|---|---|---|---|---|---|
| C1 | SMS timing | §26: notifications reliable "from day one". §19: SMS in Phase 2 | A locked iPhone gets neither live page updates nor push (unless added to the Home Screen) | SMS comes in the first phase **after** launch (01-queue Phase 5). The ticket page tells customers clearly to keep the page open. Missed turns are measured during the pilot | ✅ |
| C2 | "Served" button | §8 Flow C: tapped when the customer *arrives*. §13: statuses CALLED → SERVING → SERVED | No action sets `SERVING`; a customer being served can become a no-show; service time can't be measured | Add **Arrived** (CALLED → SERVING, stops the timer). The next **Call next** closes the previous ticket as SERVED. **Served** closes it without calling anyone | ✅ |
| C3 | Plans | §21 sells 3 plans. §19 builds most Business features in Phase 3 | Customers would pay for missing features | **Two plans only:** Free and Pro Ultimate. Business is merged into Pro Ultimate, and its features are added as they are built (ADR-011) | ✅ |
| C4 | Pro features vs MVP | §18 leaves out several features sold in Pro (§7, §21): several counters, services with durations, choose your barber, custom question, delay… §19 puts some in Phase 2 | The paid plan would be sold incomplete | Every feature the source plan put in **Pro**, except SMS, is built before launch. Former Business features follow after launch. The launch scope is larger than the 4 weeks in §18 | ✅ |
| C5 | TV screen | §6: a Business feature. §7 and §21: a Pro feature | Contradiction | Included in Pro Ultimate. Screen with all counters at launch; voice and promo slides in 01-queue Phase 6 | ✅ |
| C6 | Queue vs service | §7/§8 use both words for the same thing; §13 only has `Queue`; a `Counter` belongs to one queue | A barber who does haircuts **and** beards would need two separate lines, giving wrong positions and waits | **Queue** = the line. **Service** = what the customer picks, with its own duration, inside a queue. A counter can serve several queues | ✅ |
| C7 | Order of the line | §15: `priority DESC, joinedAt ASC`. §7/§9: move back 2 places, drag to reorder | Impossible with `joinedAt` alone | Add `sortKey` (starts at the join time). Order: `priority DESC, sortKey ASC` | ✅ |
| C8 | Per-staff statistics, CSV export | §7: Business features. §19: per-staff analytics in Phase 4 | Different timing | Built in 01-queue Phase 6 | ✅ |
| C9 | Live state | §12: Redis holds live state, PostgreSQL is the source of truth | Risk of two truths | PostgreSQL decides everything, in transactions. Redis is only cache, pub/sub, rate limits and jobs, and can be rebuilt | ✅ |
| C10 | Billing | §14: online checkout. §18: manual activation. No payment provider named | Unclear | Manual activation by the super admin at launch; online payment later (core Phase 4) | ✅ |
| C11 | Keys in URLs | §14: `/display/:queueId?key=`. AGENTS.md §7: nothing sensitive in URLs | Rule conflict | The display link is opened once, exchanged for a secure cookie, and the key is removed from the address bar. The key can be revoked. Tokens are never logged | ✅ |

### Gaps
| # | Topic | Problem | Resolution | Status |
|---|---|---|---|---|
| G1 | Static QR code | §16 relies on the entry code to stop people joining from home, but a photo of the QR code works from anywhere | `/t/:code` opens a signed 15-minute join session, so the *join page link* can't be shared. A photographed QR code still works; the optional location check (Phase 6) reduces this | ✅ |
| G2 | Guessable ticket links | `cuid()` is not designed to be secret | Ticket tokens and display keys use at least 128 bits of secure randomness | ✅ |
| G3 | "I'm coming" | Its effect is not defined | Staff see it, and it extends the no-show timer **once**, by the same duration | ✅ |
| G4 | Automatic next call | §8: after a no-show, #15 is called automatically. An empty counter could keep calling people | Kept as a per-queue setting, on by default. It stops after 2 no-shows in a row and alerts staff | ✅ |
| G5 | Free plan limit | What happens at ticket 31? | All tickets count, including walk-ins. Customers see "queue full today"; staff see an upgrade message | ✅ |
| G6 | Staff account limit | Does the owner count? | Yes: Free = owner only. Pro Ultimate = unlimited | ✅ |
| G7 | Midnight reset | What happens to tickets still waiting? | Numbers restart by business date. Tickets still waiting become `EXPIRED` and leave no-show statistics untouched | ✅ |
| G8 | One ticket per device | No device field in §13 | Random device ID in a first-party cookie; phone numbers are normalised (`+216…`) | ✅ |
| G9 | Super admin | Needed for manual activation, but no such role exists | `isSuperAdmin` flag on User, separate `admin.` area, every action logged | ✅ |
| G10 | Private feedback | A button exists, but nothing stores the answer | `Feedback` model + a simple list in the dashboard | ✅ |
| G11 | Branches | Sold in Business, absent from §13 | `Branch` model added in 01-queue Phase 6 (Pro Ultimate); existing data moves to a default branch | ✅ |
| G12 | Login methods | §7: email, phone, Google. Phone login needs paid SMS codes | Email + password at launch; Google and phone in core Phase 4 | ✅ |
| G13 | Personal data | Clinics and labs: a name plus "What do you need?" can reveal health information. No retention period is given | See §8: minimal data, names never on TV, automatic anonymisation after 30 days, legal check before launch | ✅ |
| G14 | Loyalty and Reviews | §13 mentions them as sibling products, with no spec | Out of scope here. `EntryPoint.targetType` stays extensible; use `MODE: ADD-MODULE` later | ✅ |

---

## 2. Product Definition
- **Name:** Dowr (دور, "turn")
- **One sentence:** Scan, get your number, and wait wherever you want. We'll tell you when it's your turn.
- **Problem solved:** crowded waiting rooms, customers who leave when they see the line, arguments over whose turn it is, and owners with no waiting-time data.
- **Who pays:** barbers, walk-in clinics, medical labs, phone repair and telecom shops, busy pharmacies.
- **Who uses:** their customers (no app, no account), their staff, and the owner.
- **How it makes money:** monthly subscriptions, setup packs and NFC stands (sold offline), SMS credits.
- **Platform:** web, mobile-first. No native app.
- **Markets & languages:** Tunisia first, then MENA. Arabic (RTL), French, English. Default: French.

### Modules
| Code | Module | Folder | Main value | Subdomain/route |
|---|---|---|---|---|
| `CORE` | Core | `00-core/` | Accounts, businesses, plans, entry points, admin, deploy | `app.` / `api.` / `admin.` |
| `QUEUE` | Digital queue | `01-queue/` | Join, wait, call, display, statistics | root domain (public) + `app.` |

---

## 3. Actors and Roles
| Actor | How they log in | Can do |
|---|---|---|
| Customer | No account; secret ticket link | Join, follow, delay or leave **their own** ticket |
| Staff | Email + password | Use the console: call, arrived, served, no-show, recall, add walk-ins |
| Manager (Pro Ultimate) | Email + password | Staff rights + queues, services, counters, entry points, statistics |
| Owner | Email + password | Manager rights + members, business profile, subscription |
| Display (TV) | One-time display link | Read-only: numbers and counters, never names |
| Super admin | Email + password, `admin.` only | Activate plans, view businesses; every action logged |

---

## 4. Shared Data Model
_Queue-specific models are in `docs/01-queue/PLAN.md` §8._

```prisma
enum Plan { FREE PRO }                    // PRO is shown as "Pro Ultimate"
enum Role { OWNER MANAGER STAFF }

model User {
  id           String    @id @default(cuid())
  email        String?   @unique
  phone        String?   @unique          // E.164
  passwordHash String?                    // argon2id
  googleId     String?   @unique
  emailVerifiedAt DateTime?
  name         String
  locale       String    @default("fr")
  isSuperAdmin Boolean   @default(false)
  memberships  Member[]
  sessions     Session[]
  createdAt    DateTime  @default(now())
}

model Session {                           // refresh tokens, hashed and rotated
  id        String    @id @default(cuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())
  user      User      @relation(fields: [userId], references: [id])
}

model PasswordReset {
  id        String    @id @default(cuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  usedAt    DateTime?
}

model Business {
  id              String    @id @default(cuid())
  name            String
  slug            String    @unique
  logoUrl         String?
  address         String?
  themeColor      String    @default("#0b6b57")
  languages       String[]  @default(["fr"])
  timezone        String    @default("Africa/Tunis")
  openingHours    Json?
  googleReviewUrl String?
  plan            Plan      @default(FREE)
  planUntil       DateTime?               // expired → treated as FREE
  smsCredits      Int       @default(0)   // cached total; ledger added with SMS
  createdAt       DateTime  @default(now())
  members         Member[]
  entryPoints     EntryPoint[]
  planChanges     PlanChange[]
}

model Member {
  id         String   @id @default(cuid())
  userId     String
  businessId String
  role       Role
  user       User     @relation(fields: [userId], references: [id])
  business   Business @relation(fields: [businessId], references: [id])
  @@unique([userId, businessId])
}

model PlanChange {                        // manual activations and payments
  id         String    @id @default(cuid())
  businessId String
  plan       Plan
  validUntil DateTime?
  amountTnd  Decimal?  @db.Decimal(10, 3)
  note       String?
  byUserId   String
  createdAt  DateTime  @default(now())
  business   Business  @relation(fields: [businessId], references: [id])
}

model Payment {                           // online payments
  id         String    @id @default(cuid())
  businessId String
  userId     String
  provider   String
  ref        String?   @unique             // the provider's reference
  url        String?
  months     Int                           // 1 | 12
  amountTnd  Decimal   @db.Decimal(10, 3)
  status     String                        // PENDING | PAID | EXPIRED
  createdAt  DateTime  @default(now())
  paidAt     DateTime?
}

model EntryPoint {
  id         String   @id @default(cuid())
  businessId String
  code       String   @unique             // /t/AB12CD
  type       String                       // QR | NFC
  label      String
  targetType String                       // QUEUE (others when modules are added)
  targetId   String?
  scans      Int      @default(0)
  business   Business @relation(fields: [businessId], references: [id])
}

model AuditLog {
  id         String   @id @default(cuid())
  businessId String?
  userId     String?
  action     String
  targetId   String?
  data       Json?                        // never personal data
  createdAt  DateTime @default(now())
}
```

### Renaming map
| In the source plan | Use instead |
|---|---|
| "queue/service" used as one concept | `Queue` (the line) and `Service` (what the customer picks) |
| `Counter.queueId` | `Counter.businessId` + link to one or more queues |
| `Queue.isOpen` + `Queue.isPaused` | `Queue.state`: `OPEN` / `PAUSED` / `CLOSED` |
| `Queue.dailyCounter` + `counterDate` | Same fields, plus `Ticket.serviceDate` for uniqueness |
| `Ticket.servedAt` | `Ticket.startedAt` (Arrived) and `Ticket.finishedAt` (end) |
| `Ticket.pushSub` | `PushSubscription` model |
| Endpoints without a version | Same paths under `/v1` |

---

## 5. Functional Requirements: Shared
| ID | Requirement | Module(s) | Priority |
|---|---|---|---|
| FR-01 | Sign up, log in, log out, reset password by email | CORE | Must |
| FR-02 | Create a business: name, logo, address, hours, languages, colours (Pro Ultimate) | CORE | Must |
| FR-03 | Invite members with roles, within plan limits | CORE | Must |
| FR-04 | Plan limits read from one config file and enforced by the API | CORE | Must |
| FR-05 | Super admin activates, extends or ends a plan | CORE | Must |
| FR-06 | Entry points: create, re-point, count scans, short link `/t/:code` | CORE | Must |
| FR-07 | Full interface in AR (RTL), FR and EN | all | Must |
| FR-08 | Automatic anonymisation of old customer data | all | Must |
| FR-09 | Google login, phone login | CORE | Should (later) |
| FR-10 | Online payment | CORE | Should (later) |

## 6. Functional Requirements: Per Module (summary)
| Module | Must-have (launch) | Later / paid | Key rule |
|---|---|---|---|
| QUEUE | Join by QR/NFC/staff, live ticket page, console, TV screen, web push, statistics, plan limits | SMS, priority, remote join, WhatsApp, voice, branches | A customer must never lose their turn because of a bug: no duplicate numbers, no double calls |

---

## 7. Non-Functional Requirements
_Numbers are proposed targets._

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | Public pages usable within 3 s on a slow 4G phone; a call reaches an open ticket page within 2 s |
| NFR-02 | Mobile | Works at 375 px, including the staff console |
| NFR-03 | i18n | AR (RTL) / FR / EN everywhere; no hard-coded text |
| NFR-04 | Security | Ownership checks on every query, rate limits, validation, hashed secrets |
| NFR-05 | Privacy | Minimal data, consent, retention limit, deletion on request |
| NFR-06 | Reliability | Daily backups with a tested restore, error tracking, health checks |
| NFR-07 | Weak network | Pages reconnect by themselves and reload the true state; double taps never act twice |
| NFR-08 | Concurrency | Two counters calling at the same moment never get the same ticket |
| NFR-09 | Cost | Launch runs on one VPS; push before paid channels |

---

## 8. Business Rules and Compliance
- **Reviews:** the Google review link and private feedback are shown to **every** served customer. Never filter by satisfaction and never reward a review.
- **One active ticket** per phone number or device, per queue.
- **Entry code required** to join, except staff walk-ins and remote join.
- **Personal data:** name and phone are optional unless the business requires the phone. TV and public pages never show names or phone numbers.
- **Retention:** names, phones, notes, answers and push subscriptions are erased 30 days after the ticket date. Anonymous statistics are kept.
- **Health data:** clinics and labs see a warning not to ask for medical details in the custom question.
- **Legal check (owner, before launch):** Tunisian personal-data law (Law 2004-63) and the INPDP's requirements, especially for clinics and labs.
- **Messages:** SMS and WhatsApp only about the customer's own ticket, never marketing.
- **Credits:** never go below zero, and every change is recorded.
- **Wait times** are always shown as estimates.

## 9. Plans and Pricing
| Plan | Price | Main limits |
|---|---|---|
| Free | 0 TND | 1 queue, 1 service, 30 tickets/day, 1 person, Dowr branding |
| Pro Ultimate | To be decided (Q1) | Unlimited queues, services, counters, people and tickets. Push, TV and statistics at launch; priority, remote join, voice, branches and export added as they are built. SMS and WhatsApp use credits |
| Setup pack | 80–150 TND once | Sold offline |
| SMS credits | To be set | From 01-queue Phase 5 |

- Yearly price = 10 months
- First month free for the first 20 businesses (activated by the super admin)
- Feature-by-feature table: `docs/01-queue/PLAN.md` §5

## 10. Out of Scope (for now)
- Native mobile apps
- Loyalty and Review products
- Appointments, kiosk mode (backlog in `docs/01-queue/PHASES.md`)
- Selling setup packs or stands online

## 11. Open Questions for the Owner
| # | Question | Needed before |
|---|---|---|
| Q1 | What does Pro Ultimate cost per month? The source plan had Pro at 49 TND and Business at 129 TND | 01-queue Phase 4 |
| Q2 | Which domain name? | Core Phase 3 |
| Q3 | Which VPS provider, and which email sender for password resets? | Core Phase 3 |
| Q4 | Who checks the personal-data obligations (INPDP)? | 01-queue Phase 4 (launch) |
| Q5 | Which SMS provider, and what price per pack? Contact providers early | 01-queue Phase 5 |
| Q6 | Which online payment provider? Konnect is built (ADR-020): confirm it or name another | Core Phase 4 |
