# PLAN.md: 01 Digital Queue

> Full specification of this module. Shared models, roles and rules come from `docs/00-core/REQUIREMENTS.md` (it wins on conflicts).
> Source: `docs/inbox/1-Digital-Queue-System-Plan.md`

## 1. Overview
- **One sentence:** scan, get your number, wait wherever you want, and get told when it's your turn.
- **Problem:** crowded waiting rooms and customers who leave when they see the line.
- **Users:** customers (no app), staff, owners.
- **Core promise:** customers wait less, the business serves more.

## 2. Problems Solved
| Pain | Who | Result |
|---|---|---|
| Crowded, noisy room | Customers, staff | Stress, bad image |
| "How many before me?" | Staff | Interruptions |
| Customers leave when they see the line | Business | Lost revenue |
| "I was here first!" | Everyone | Conflict |
| Can't leave without losing your place | Customers | Wasted time |
| No waiting-time data | Owner | Bad staffing decisions |

## 3. Competition and Angle
- **Existing solutions:** physical ticket machines (expensive); international apps such as Qminder and Waitwhile (priced for Western markets, little local support).
- **Our angle:** no hardware required, Arabic/French/English, prices in TND, setup done for the business, works without an app and for customers without a smartphone.

## 4. Plans / Pricing
See `REQUIREMENTS.md` §9. All limits live in `packages/shared`, never in feature code.

## 5. Features by Sub-module
_Phase = phase of this module, or `core N`. ❌ = not included in the plan._

### 5.1 Account and business profile
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Email login | ✅ | ✅ | core 2 |
| Google / phone login | ✅ | ✅ | core 4 |
| People, owner included | 1 | Unlimited | core 2–3 |
| Roles | ❌ | ✅ | core 2 |
| Name, logo, address, hours | ✅ | ✅ | core 2–3 |
| Custom colours | ❌ | ✅ | 4 |
| Remove Dowr branding | ❌ | ✅ | 6 |
| Branches | ❌ | ✅ | 6 |

### 5.2 Queues and services
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Services (total) | 1 | Unlimited | 1 |
| Tickets per day | 30 | Unlimited | 1 |
| Choose a service, duration per service | ❌ | ✅ | 1–2 |
| Open / pause / close | ✅ | ✅ | 1 |
| Maximum queue size | ❌ | ✅ | 1 |
| Auto-close at closing time | ❌ | ✅ | 1 |
| Counters | 1 | Unlimited | 1 |
| Choose a person ("I want Karim") | ❌ | ✅ | 2 |
| Priority tickets, drag to reorder | ❌ | ✅ | 5 |

### 5.3 Joining
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| QR join | ✅ | ✅ | 2 |
| NFC join, "Write tag" button | ✅ | ✅ | 3 |
| Walk-in added by staff | ✅ | ✅ | 3 |
| Phone optional / required | ✅ | ✅ | 2 |
| Custom question | ❌ | ✅ | 2 |
| Remote join + check-in | ❌ | ✅ | 6 |
| Location check | ❌ | ✅ | 6 |

### 5.4 Ticket page
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Number, position, estimated wait, live | ✅ | ✅ | 2 |
| Sound + vibration when called | ✅ | ✅ | 2 |
| "I'm coming" / "Leave queue" | ✅ | ✅ | 2 |
| "Need more time" (move back 2 places) | ❌ | ✅ | 2 |
| Business message while waiting | ❌ | ✅ | 2 |
| Thanks page: Google review + private feedback | ❌ | ✅ | 4 |

### 5.5 Notifications
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Live page alert | ✅ | ✅ | 2 |
| Web push | ❌ | ✅ | 3 |
| "2 people before you" | ❌ | ✅ | 3 |
| SMS | ❌ | Credits | 5 |
| WhatsApp | ❌ | Credits | 6 |

### 5.6 Staff console
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Call next, arrived, served, no-show, recall | ✅ | ✅ | 1 (API), 3 (screen) |
| Notes on a ticket | ❌ | ✅ | 3 |
| Transfer to another service or counter | ❌ | ✅ | 6 |

### 5.7 Display
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| "Now serving" screen, with all counters | ❌ | ✅ | 4 |
| Ding + voice (AR/FR) | ❌ | ✅ | 6 |
| Promo pictures (10 at most) | ❌ | ✅ | 6 |
| Promo videos | ❌ | Not built | — |

### 5.8 Statistics
| Feature | Free | Pro Ultimate | Phase |
|---|---|---|---|
| Served today | ✅ | ✅ | 4 |
| Average wait, busy hours, no-show rate | ❌ | ✅ | 4 |
| Per staff member, CSV export | ❌ | ✅ | 6 |

## 6. User Flows
### Flow A: Owner setup (under 10 minutes)
1. Sign up → business name + logo
2. Create a queue and its services ("Haircut 20 min", "Beard 10 min")
3. Set opening hours
4. Download the QR poster and/or write the NFC tag
5. Open the console on a phone or tablet

### Flow B: Customer joins
1. Scans the QR code or taps the NFC tag → the join page opens
2. Picks a service and, if wanted, a person (Pro Ultimate) → enters a name and phone (optional)
3. Ticket page: "#14 · 4 people before you · about 25 min". Joining also unlocks sound, which browsers block until the user taps
4. The page updates live. The customer sees: "Keep this page open" and, on Pro Ultimate, "Allow notifications"
5. Two people before them → alert (Pro Ultimate)
6. Their turn → full screen, sound, vibration where supported, push (Pro Ultimate)
7. "I'm coming" → staff see it and the no-show timer is extended once

### Flow C: Staff serve
1. Console: now serving #13, next #14, 6 waiting
2. **Call next** → #13 is closed as served, #14 is notified, the TV updates
3. The customer comes → **Arrived**: the timer stops
4. Finished → **Call next** again, or **Served** to finish without calling
5. Nobody comes after 3 minutes → no-show → the next customer is called (queue setting, on by default). After 2 no-shows in a row it stops and alerts staff
6. Mistake → **Recall** brings back a no-show ticket and calls it again

### Flow D: Customer without a smartphone
1. **+ Add customer** → name → ticket #15
2. Staff write the number on a card; the TV shows it when called

### Flow E: Remote join (Pro Ultimate, Phase 6)
1. Opens the link from Instagram, Google Maps or WhatsApp
2. Sees "6 people waiting · about 40 min" → joins → is told when to leave
3. Must check in at the door within the time set by the business

### Flow F: After the service (Pro Ultimate)
1. The ticket page shows "Thanks!"
2. **Every** customer sees both buttons: Google review and private feedback

## 7. Screens
| # | Screen | Content | Who |
|---|---|---|---|
| 1 | Join | Logo, status, people waiting, estimate, service, name/phone | Customer |
| 2 | Ticket | Number, position, wait, progress, leave, more time | Customer |
| 3 | Your turn | Full-screen alert, "Go to Counter 2", "I'm coming" | Customer |
| 4 | Thanks | Review + feedback | Customer |
| 5 | Closed / paused / full | Clear reason, opening hours | Customer |
| 6 | Console | Now serving, call next, arrived, served, no-show, recall, list | Staff |
| 7 | Queues and services | Settings, durations, counters | Manager |
| 8 | QR and NFC | Poster PDF, write tag, scan counts | Manager |
| 9 | Dashboard and statistics | Today, waits, heatmap | Manager |
| 10 | Display | Now serving + next numbers | TV |
| 11 | Subscription | Plan, limits, how to upgrade | Owner |

## 8. Data Model (module-specific)
```prisma
enum QueueState { OPEN PAUSED CLOSED }
enum TicketStatus { WAITING CALLED SERVING SERVED NO_SHOW CANCELLED EXPIRED }
enum TicketSource { QR NFC STAFF REMOTE }

model Queue {
  id             String     @id @default(cuid())
  businessId     String
  name           Json                          // { fr, ar, en }
  state          QueueState @default(CLOSED)
  prefix         String     @default("")
  maxSize        Int?
  phoneRequired  Boolean    @default(false)
  question       Json?                         // { fr, ar, en }
  waitingMessage Json?
  noShowAfterMin Int        @default(3)
  autoCallNext   Boolean    @default(true)
  autoClose      Boolean    @default(false)
  allowRemote    Boolean    @default(false)
  dailyCounter   Int        @default(0)
  counterDate    DateTime?  @db.Date
  displayKeyHash String?    @unique
  services       Service[]
  counters       Counter[]                     // many-to-many
  tickets        Ticket[]
}

model Service {
  id         String   @id @default(cuid())
  queueId    String
  name       Json
  avgMinutes Int      @default(15)
  isActive   Boolean  @default(true)
  queue      Queue    @relation(fields: [queueId], references: [id])
  tickets    Ticket[]
}

model Counter {
  id         String   @id @default(cuid())
  businessId String
  memberId   String?                           // set when the counter is a person
  label      String
  isActive   Boolean  @default(true)
  queues     Queue[]
  tickets    Ticket[] @relation("servedAt")
  preferred  Ticket[] @relation("preferred")
}

model Ticket {
  id                 String       @id @default(cuid())
  queueId            String
  serviceId          String
  counterId          String?
  preferredCounterId String?
  handledById        String?                   // member who called it
  serviceDate        DateTime     @db.Date
  number             Int
  displayCode        String
  status             TicketStatus @default(WAITING)
  source             TicketSource
  priority           Int          @default(0)
  sortKey            Decimal      @db.Decimal(30, 10)
  customerName       String?
  phone              String?
  deviceId           String?
  platform           String?                   // IOS | ANDROID | OTHER
  answer             String?
  note               String?
  locale             String       @default("fr")
  publicToken        String       @unique      // 128+ random bits
  joinedAt           DateTime     @default(now())
  almostNotifiedAt   DateTime?
  calledAt           DateTime?
  comingAt           DateTime?
  startedAt          DateTime?
  finishedAt         DateTime?
  anonymizedAt       DateTime?
  queue              Queue        @relation(fields: [queueId], references: [id])
  service            Service      @relation(fields: [serviceId], references: [id])
  counter            Counter?     @relation("servedAt", fields: [counterId], references: [id])
  preferredCounter   Counter?     @relation("preferred", fields: [preferredCounterId], references: [id])
  pushSubscriptions  PushSubscription[]
  feedback           Feedback?
  notifications      NotificationLog[]
  @@unique([queueId, serviceDate, number])
  @@index([queueId, status, priority, sortKey])
}
// + partial unique indexes: one active ticket per (queueId, deviceId) and per (queueId, phone)

model PushSubscription {
  id       String @id @default(cuid())
  ticketId String
  endpoint String
  keys     Json
  ticket   Ticket @relation(fields: [ticketId], references: [id])
  @@unique([ticketId, endpoint])
}

model Feedback {
  id        String   @id @default(cuid())
  ticketId  String   @unique
  rating    Int?
  comment   String?
  createdAt DateTime @default(now())
  ticket    Ticket   @relation(fields: [ticketId], references: [id])
}

model NotificationLog {
  id        String   @id @default(cuid())
  ticketId  String
  channel   String                             // PUSH | SMS | WHATSAPP
  type      String                             // ALMOST | LEAVE | CALLED
  status    String
  createdAt DateTime @default(now())
  ticket    Ticket   @relation(fields: [ticketId], references: [id])
}
```

### Ticket statuses
| From | Action | To |
|---|---|---|
| WAITING | Call next | CALLED |
| WAITING, CALLED | Customer leaves | CANCELLED |
| CALLED | Arrived | SERVING |
| CALLED | No-show (staff or timer) | NO_SHOW |
| CALLED, NO_SHOW | Recall | CALLED (timer restarts) |
| CALLED, SERVING | Served | SERVED |
| SERVING | Call next at the same counter | SERVED |
| WAITING | Business day ends | EXPIRED |

If a counter presses **Call next** while its ticket is still CALLED, the console asks: Arrived or no-show?

### Estimated wait
`sum of the service durations of the people ahead ÷ active counters`. With equal durations this is exactly the source formula. If the customer chose a person, only that person's line counts.
Phase 5: real average of the last 10 served tickets per service, shown as a range ("20–30 min").

## 9. API / Endpoints
```
# Queues, services, counters
GET    /v1/businesses/:id/queues
POST   /v1/businesses/:id/queues
PATCH  /v1/queues/:id
POST   /v1/queues/:id/open | /pause | /close
POST   /v1/queues/:id/services
PATCH  /v1/services/:id
POST   /v1/businesses/:id/counters
PATCH  /v1/counters/:id

# Console
GET    /v1/queues/:id/live
POST   /v1/queues/:id/call-next          { counterId }
POST   /v1/queues/:id/tickets            (walk-in)
POST   /v1/tickets/:id/arrived | /served | /no-show | /recall
PATCH  /v1/tickets/:id/note
POST   /v1/tickets/:id/priority          (Phase 5)
POST   /v1/tickets/:id/move              (Phase 5)
POST   /v1/tickets/:id/transfer          { serviceId, counterId? }
POST   /v1/tickets/:id/check-in          (staff: "Is here")

# Public (customer)
GET    /v1/public/queue/:slug/:queueId
POST   /v1/public/queue/:queueId/join
GET    /v1/public/ticket/:publicToken
POST   /v1/public/ticket/:publicToken/push-subscribe | /coming | /delay | /check-in | /cancel | /feedback

# Entry points (core Phase 3) + poster
GET    /v1/entry-points/:id/poster.pdf

# Display
POST   /v1/queues/:id/display-key        (create or replace)
DELETE /v1/queues/:id/display-key        (disconnect the screens)
POST   /v1/display/session               (key → cookie)
GET    /v1/display/:queueId

# Branches and TV pictures
GET    /v1/businesses/:id/branches
POST   /v1/businesses/:id/branches
PATCH  /v1/branches/:id
DELETE /v1/branches/:id
GET    /v1/businesses/:id/slides
POST   /v1/businesses/:id/slides
DELETE /v1/slides/:id

# Statistics
GET    /v1/businesses/:id/stats/overview | /wait-times | /heatmap   ?range=today|7d|30d
GET    /v1/businesses/:id/stats/staff | /export   (same ranges, ?branch=; export is a CSV)
GET    /v1/businesses/:id/feedback
GET    /v1/businesses/:id/usage
```

## 10. Realtime / Jobs / Notifications
| Event | Room | Payload |
|---|---|---|
| `queue:updated` | `queue:{id}` | Waiting count, now serving, list |
| `ticket:position` | `ticket:{id}` | Position, estimate |
| `ticket:almost` | `ticket:{id}` | 2 people before you |
| `ticket:called` | `ticket:{id}` | Counter label |
| `display:called`, `display:updated` | `display:{hash of the TV key}` | Numbers, counters, next numbers |

| Job | When |
|---|---|
| No-show timer | `noShowAfterMin` after a call; extended once by "I'm coming" |
| Auto-close | Closing time (Pro Ultimate) |
| End of day | Midnight, business timezone |
| Anonymisation | Every hour (30-day retention) |

**Known limits, shown honestly to customers:** iPhone web push needs the page added to the Home Screen (iOS 16.4+); iPhone browsers can't vibrate from a web page; a locked phone can suspend the live page. SMS (Phase 5) covers these cases.

## 11. Rules and Security Specific to This Module
- Joining requires a valid join session, except for walk-ins and remote join
- One active ticket per device and per phone, per queue
- Joins are rate-limited per IP, with room for many customers sharing one shop's Wi-Fi
- A ticket token gives access to that ticket only
- Public and display answers never contain names, phones, notes or answers
- Every "almost" alert is sent once per ticket
- Review and feedback buttons are always shown together, to everyone

## 12. Metrics
| Metric | Why |
|---|---|
| Tickets per business per day | Daily use |
| % who leave the queue | Should drop |
| Average wait trend | Value for owners |
| No-show rate, by phone type | Shows how many turns are missed without SMS |
| Push opt-in rate | Reliability |
| SMS credits bought | Extra revenue |
| Monthly churn | Target < 5% |

## 13. Risks and Mitigations
| Risk | Mitigation |
|---|---|
| Customer misses their turn | "Keep open" message, push, grace period, recall, then SMS |
| Joining from home with a photo of the QR code | Join session, one ticket per device, location check later |
| Customers without smartphones | Walk-ins + TV |
| Weak internet in the shop | Light pages, automatic reconnection, console works on mobile data |
| Staff forget to press buttons | "Call next" closes the previous ticket; few, large buttons |
| Owners stop using it | Training, simple console, visible statistics |
| SMS cost | Prepaid credits with a margin, push first |

## 14. Definition of "Complete" for This Module
- All phases ✅
- 3 pilot businesses use it every working day
- Every feature on the pricing page exists and is tested
