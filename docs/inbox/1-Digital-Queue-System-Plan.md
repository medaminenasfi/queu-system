# 🎟️ Digital Queue / Waiting Line: Complete Product Plan

> Customers scan a QR code or tap an NFC tag at the entrance, get a ticket number on their phone, and are notified when their turn is close. No more crowded waiting rooms.
> Market: **Tunisia first** (Arabic / French / English), then MENA.

---

## Table of Contents
1. [Product Overview](#1-product-overview)
2. [The Problem](#2-the-problem)
3. [Target Businesses](#3-target-businesses)
4. [Competition and Your Angle](#4-competition--your-angle)
5. [QR + NFC: How Customers Join](#5-qr--nfc-how-customers-join)
6. [Plans and Pricing](#6-plans--pricing)
7. [Features by Module](#7-features-by-module)
8. [User Flows](#8-user-flows)
9. [Screens](#9-screens)
10. [Notifications Strategy](#10-notifications-strategy)
11. [Wait-Time Estimation](#11-wait-time-estimation)
12. [Architecture](#12-architecture)
13. [Database Schema (Prisma)](#13-database-schema-prisma)
14. [API Endpoints](#14-api-endpoints)
15. [Real-Time Events](#15-real-time-events)
16. [Anti-Abuse Rules](#16-anti-abuse-rules)
17. [Tech Stack](#17-tech-stack)
18. [MVP Build Plan (4 Weeks)](#18-mvp-build-plan-4-weeks)
19. [Roadmap](#19-roadmap)
20. [Go-to-Market](#20-go-to-market)
21. [Pricing Page Content](#21-pricing-page-content)
22. [Metrics](#22-metrics)
23. [Revenue Projection](#23-revenue-projection)
24. [Risks and Solutions](#24-risks--solutions)
25. [Names and Taglines](#25-names--taglines)
26. [Verdict](#26-verdict)

---

## 1. Product Overview

### One sentence
**"Scan, get your number, and wait wherever you want. We'll tell you when it's your turn."**

### How it works
1. The customer arrives and **scans a QR code** or **taps their phone on an NFC stand** at the entrance
2. Enters their name and phone number (optional) and picks a service
3. Gets a ticket: **"You are #14 — about 25 min"**
4. Can wait outside, have a coffee, or run an errand
5. Gets notified when **2 people are ahead** and when **it's their turn**
6. Staff press **"Call next"** on a phone or tablet, and an optional TV screen shows the current number

### Core promise
> **"No more crowded waiting rooms. Customers wait less, you serve more."**

---

## 2. The Problem

| Pain | Who feels it | Result |
|---|---|---|
| Crowded, noisy waiting room | Customers, staff | Stress, bad image |
| "How many before me?" and constant questions | Staff | Interruptions |
| Customers leave when they see the line | Business | **Lost revenue** |
| Arguments over "I was here first!" | Everyone | Conflict |
| Customers can't leave without losing their place | Customers | Wasted time |
| Paper tickets / ticket machines are expensive | Business | Hardware costs 1,000s of TND |
| No data on waiting times or busy hours | Owner | Bad staffing decisions |

---

## 3. Target Businesses

### ⭐ Best first targets (high volume, daily queues)
| Business | Why |
|---|---|
| **Barbers** | Walk-ins, long waits, customers leave |
| **Medical clinics / doctors** (walk-in) | Crowded waiting rooms |
| **Medical labs (laboratoires d'analyses)** | Morning rush |
| **Phone repair / telecom shops** | Long waits |
| **Pharmacies (busy ones)** | Rush hours |

### Secondary
- Car wash, mechanic garages
- Bakeries / pastry shops on holidays (Ramadan evenings, Eid)
- Restaurant waitlists (no reservations)
- Private admin offices, insurance agencies, post-office-like services
- Events, exam registrations, university offices

---

## 4. Competition and Your Angle

### Existing solutions
- **Physical ticket machines** (expensive: hardware + installation)
- **International virtual queue apps** (Qminder, Waitwhile, Qless, etc.): good products, but priced for Western businesses, often English-first, no local support

### Your angle
| Advantage | Why it wins locally |
|---|---|
| **No hardware needed:** a phone/tablet + printed QR + optional NFC stand | 10–50× cheaper than ticket machines |
| **Arabic / French / English** | Local fit |
| **Priced in TND** | Affordable for barbers and small clinics |
| **WhatsApp support + done-for-you setup** | Trust |
| **Works without an app** (web page) | Zero friction for customers |
| **Works for customers without smartphones** | Staff can add walk-ins manually and print/write the number |

---

## 5. QR + NFC: How Customers Join

### Options at the entrance
| Method | Cost | Notes |
|---|---|---|
| **Printed QR poster / sticker** | Very low | Always include, works on every phone with a camera |
| **NFC stand / sticker** ("Tap to join the queue") | Low (blank NFC tags are cheap) | Faster and more "wow". Tap → page opens |
| **Staff adds manually** | Free | For elderly customers or no smartphone |
| **Online link** (Instagram bio, Google Maps, WhatsApp) | Free | Join **before arriving** (Pro) |

### NFC technical notes
- Use **NTAG213 / NTAG215** tags (enough memory for a URL)
- Write a **short redirect URL** to the tag, like `https://yourapp.tn/t/AB12CD`, never the final page. You can then change where it points from the dashboard **without rewriting the tag**
- **Android:** NFC must be turned on (it usually is). Most Android phones open the URL automatically
- **iPhone:** iPhone XS and newer read NFC URL tags in the background (phone unlocked, screen on)
- **Always print the QR code next to the NFC tag** as a fallback (old phones, NFC off)
- Writing tags: use the free "NFC Tools" app, or build a **"Write tag" button** in your dashboard with **Web NFC** (works in Chrome on Android)

### 💰 NFC as extra revenue
- Sell branded **NFC + QR stands** (acrylic stand with the business logo) as a one-time product
- Example: buy a blank stand + tag cheaply, print the logo, and sell it for **40–80 TND**
- Bundle: "Setup pack = poster + 1 NFC stand + configuration"

---

## 6. Plans and Pricing

| Plan | Price | For |
|---|---|---|
| 🆓 **Free** | 0 TND | Try it: 1 queue, up to 30 tickets/day, "Powered by" branding |
| ⭐ **Pro** | **49 TND/month** | Barbers, small clinics: unlimited tickets, notifications, stats |
| 🚀 **Business** | **129 TND/month** | Labs, busy clinics, multi-counter: several services/counters, TV display, remote join, branches |
| 🛠️ **Setup pack** | **80–150 TND one-time** | Poster + NFC stand + configuration + staff training |
| 📩 **SMS credits** | Pay as you go | For customers without internet (see Notifications) |

> 💡 Yearly = 2 months free. First month free for the first 20 businesses.

---

## 7. Features by Module

### 🔐 Auth and Account
| Feature | Free | Pro | Business |
|---|---|---|---|
| Owner login (email/phone/Google) | ✅ | ✅ | ✅ |
| Staff accounts | 1 | 3 | Unlimited |
| Roles: Owner / Manager / Staff | ❌ | ✅ | ✅ |

### 🏪 Business Profile
| Feature | Free | Pro | Business |
|---|---|---|---|
| Name, logo, address, hours | ✅ | ✅ | ✅ |
| Custom colors | ❌ | ✅ | ✅ |
| Multiple branches | ❌ | ❌ | ✅ |
| Remove branding | ❌ | ❌ | ✅ |

### 🎟️ Queues and Services (core)
| Feature | Free | Pro | Business |
|---|---|---|---|
| Number of queues/services | 1 | 3 | Unlimited |
| Tickets per day | 30 | Unlimited | Unlimited |
| Service selection ("Haircut", "Beard", "Analysis") | ❌ | ✅ | ✅ |
| Average duration per service | ❌ | ✅ | ✅ |
| Open / pause / close queue | ✅ | ✅ | ✅ |
| Max queue size (stop accepting) | ❌ | ✅ | ✅ |
| Auto-close at closing time | ❌ | ✅ | ✅ |
| Priority tickets (elderly, pregnant, urgent) | ❌ | ❌ | ✅ |
| Multiple counters / staff members serving | ❌ | 2 | Unlimited |
| Choose a specific staff member ("I want Karim") | ❌ | ✅ | ✅ |

### 📲 Joining the Queue
| Feature | Free | Pro | Business |
|---|---|---|---|
| QR code join | ✅ | ✅ | ✅ |
| NFC tag join | ✅ | ✅ | ✅ |
| Staff adds walk-in manually | ✅ | ✅ | ✅ |
| Remote join (before arriving, from Instagram/Maps link) | ❌ | ❌ | ✅ |
| Phone number required / optional | ✅ | ✅ | ✅ |
| Custom question ("What do you need?") | ❌ | ✅ | ✅ |

### 🎫 Customer Ticket Page
| Feature | Free | Pro | Business |
|---|---|---|---|
| Ticket number + position + estimated wait | ✅ | ✅ | ✅ |
| Live updates (no refresh) | ✅ | ✅ | ✅ |
| Sound + vibration when called | ✅ | ✅ | ✅ |
| "I'm on my way" / "Leave queue" buttons | ✅ | ✅ | ✅ |
| "Need more time? Move me back 2 places" | ❌ | ✅ | ✅ |
| Business promo / message while waiting | ❌ | ✅ | ✅ |

### 🔔 Notifications
| Feature | Free | Pro | Business |
|---|---|---|---|
| Live page alert (sound + vibration) | ✅ | ✅ | ✅ |
| Web push notification | ❌ | ✅ | ✅ |
| "2 people before you" alert | ❌ | ✅ | ✅ |
| SMS notification | ❌ | Credits | Credits |
| WhatsApp notification | ❌ | ❌ | ✅ (credits) |

### 🧑‍💼 Staff Console
| Feature | Free | Pro | Business |
|---|---|---|---|
| **"Call next"** big button | ✅ | ✅ | ✅ |
| Mark served / no-show / skip | ✅ | ✅ | ✅ |
| Recall a ticket | ✅ | ✅ | ✅ |
| Transfer ticket to another service/counter | ❌ | ❌ | ✅ |
| Notes on a ticket | ❌ | ✅ | ✅ |

### 📺 Display Screen (TV / tablet)
| Feature | Free | Pro | Business |
|---|---|---|---|
| "Now serving: #14" screen | ❌ | ✅ | ✅ |
| Multiple counters ("#14 → Counter 2") | ❌ | ❌ | ✅ |
| Sound "ding" + voice announcement (AR/FR) | ❌ | ❌ | ✅ |
| Promo slides / videos between calls | ❌ | ❌ | ✅ |

### 📊 Statistics
| Feature | Free | Pro | Business |
|---|---|---|---|
| Customers served today | ✅ | ✅ | ✅ |
| Average waiting time | ❌ | ✅ | ✅ |
| Busiest hours / days heatmap | ❌ | ✅ | ✅ |
| No-show rate | ❌ | ✅ | ✅ |
| Performance per staff member | ❌ | ❌ | ✅ |
| Export CSV | ❌ | ❌ | ✅ |

### ⭐ After-Service (cross-sell)
| Feature | Free | Pro | Business |
|---|---|---|---|
| "Thanks for visiting": Google review link + private feedback (shown to all) | ❌ | ✅ | ✅ |
| Join loyalty card (if the Loyalty module is active) | ❌ | ✅ | ✅ |

---

## 8. User Flows

### Flow A: Owner setup (under 10 minutes)
1. Sign up → business name + logo
2. Create queue/services (e.g. "Haircut 20 min", "Beard 10 min")
3. Set opening hours
4. Download the QR poster (PDF) and/or write the NFC tag
5. Open the staff console on a phone/tablet
6. ✅ Ready

### Flow B: Customer joins
1. Scans the QR or taps NFC at the entrance → page opens (no app)
2. Chooses a service (Pro) → enters name (+ phone, optional)
3. Ticket page: **"#14 · 4 people before you · about 25 min"**
4. Page updates live and the customer can leave the shop
5. At "2 people before you" → notification
6. At "Your turn!" → sound + vibration + notification
7. Taps **"I'm coming"**, or gets marked no-show after X minutes

### Flow C: Staff serves
1. Staff console shows: Now serving #13, next #14, waiting 6
2. Taps **"Call next"** → #14 is notified, TV screen updates
3. Customer arrives → **"Served"**
4. No one comes after 3 min → **"No-show"** → automatically calls #15

### Flow D: Walk-in without a smartphone
1. Staff taps **"+ Add customer"** → name → ticket #15
2. Staff writes the number on a small card, or the TV screen shows it

### Flow E: Remote join (Business)
1. Customer clicks the link in Instagram bio / Google Maps / WhatsApp
2. Sees "6 people waiting · about 40 min" → joins
3. Gets notified when to leave home
4. Optional rule: remote tickets must check in (scan/tap at the door) within X minutes

### Flow F: After service
1. Ticket marked "Served" → the customer's page shows "Thanks! 🙏"
2. Two buttons for everyone: **"Review us on Google"** + **"Private feedback"**
3. Optional: **"Join our loyalty card"**

---

## 9. Screens

### Customer (public web, mobile-first)
1. **Join page:** logo, open/closed status, people waiting, estimated time, service choice, name/phone, "Join"
2. **Ticket page:** big number, position, estimated wait, progress bar, "Leave queue", "Need more time"
3. **Your turn screen:** full-screen color flash + sound + "Go to counter 2"
4. **Thanks page:** review + feedback + loyalty buttons
5. **Closed / queue full page**

### Staff / owner
1. Login
2. **Staff console:** Now serving, Call next, Served / No-show / Recall, waiting list
3. **Queue list:** drag to reorder, priority, notes
4. **Display screen (TV):** Now serving + next numbers
5. Dashboard: today's stats
6. Services and settings
7. QR and NFC: download poster, "Write NFC tag" (Web NFC)
8. Staff management
9. Statistics
10. Subscription and SMS credits

---

## 10. Notifications Strategy

| Channel | Cost to you | Reliability | Use |
|---|---|---|---|
| **Live page** (WebSocket + sound + vibration) | Free | ✅ if the page stays open | Default, always on |
| **Web push** | Free | ✅ Android Chrome; iPhone only if the page is added to the Home Screen (iOS 16.4+) | Pro |
| **SMS** (Tunisian SMS gateway) | Paid per SMS | ✅✅ works on any phone | Paid credits |
| **WhatsApp Business API** | Paid per template message | ✅✅ | Business, credits |

### Recommendation
- MVP: **live page + sound/vibration + web push** (free)
- Sell **SMS packs** (e.g. 100 SMS = X TND) with a margin, because SMS is the most reliable channel
- Show customers: "Keep this page open or allow notifications 🔔"

---

## 11. Wait-Time Estimation

### Simple formula (MVP)
```
estimated_wait = (people_ahead × average_service_duration) ÷ active_counters
```

### Smarter (Phase 2)
- Use the **real average duration over the last 10 served tickets** for that service
- Separate averages per staff member and per hour of day
- Always show a range: **"20–30 min"** (never promise an exact time)

---

## 12. Architecture

```
Customer phone (QR/NFC → web)      Staff phone/tablet       TV display
        │                                 │                     │
        └──────────── HTTPS + WebSocket ──┴─────────────────────┘
                              │
                     NestJS API + Socket.io
            (queues, tickets, staff, stats, notifications)
                 │            │             │
            PostgreSQL      Redis     SMS / Push / WhatsApp providers
            (Prisma)   (pub/sub, counters, rate limits)
```

- **Redis** holds live queue state for speed (position calculation, counters), and PostgreSQL is the source of truth
- **Socket.io rooms:** `queue:{id}` (staff + display), `ticket:{id}` (customer)
- **Job queue (BullMQ):** "2 people before you" notifications, auto-no-show timers, auto-close at closing time

---

## 13. Database Schema (Prisma)

```prisma
enum Plan { FREE PRO BUSINESS }
enum Role { OWNER MANAGER STAFF }
enum TicketStatus { WAITING CALLED SERVING SERVED NO_SHOW CANCELLED }
enum TicketSource { QR NFC STAFF REMOTE }

model User {
  id           String   @id @default(cuid())
  email        String?  @unique
  phone        String?  @unique
  passwordHash String?
  name         String
  memberships  Member[]
  createdAt    DateTime @default(now())
}

model Business {
  id           String   @id @default(cuid())
  name         String
  slug         String   @unique
  logoUrl      String?
  themeColor   String   @default("#111827")
  languages    String[] @default(["fr"])
  timezone     String   @default("Africa/Tunis")
  openingHours Json?
  googleReviewUrl String?
  plan         Plan     @default(FREE)
  planUntil    DateTime?
  smsCredits   Int      @default(0)
  createdAt    DateTime @default(now())
  members      Member[]
  queues       Queue[]
  entryPoints  EntryPoint[]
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

model Queue {
  id              String   @id @default(cuid())
  businessId      String
  name            Json                      // { fr: "Coupe", ar: "حلاقة", en: "Haircut" }
  avgMinutes      Int      @default(15)
  isOpen          Boolean  @default(true)
  isPaused        Boolean  @default(false)
  maxSize         Int?
  allowRemote     Boolean  @default(false)
  noShowAfterMin  Int      @default(3)
  prefix          String   @default("")     // "A" → A014
  dailyCounter    Int      @default(0)
  counterDate     DateTime?
  business        Business @relation(fields: [businessId], references: [id])
  tickets         Ticket[]
  counters        Counter[]
}

model Counter {
  id       String  @id @default(cuid())
  queueId  String
  label    String                           // "Counter 2", "Karim"
  isActive Boolean @default(true)
  queue    Queue   @relation(fields: [queueId], references: [id])
  tickets  Ticket[]
}

model Ticket {
  id           String       @id @default(cuid())
  queueId      String
  counterId    String?
  number       Int                          // daily number
  displayCode  String                       // "A014"
  status       TicketStatus @default(WAITING)
  source       TicketSource
  priority     Int          @default(0)     // higher = served first
  customerName String?
  phone        String?
  note         String?
  publicToken  String       @unique @default(cuid()) // customer's ticket URL
  pushSub      Json?                        // web push subscription
  joinedAt     DateTime     @default(now())
  calledAt     DateTime?
  servedAt     DateTime?
  finishedAt   DateTime?
  queue        Queue        @relation(fields: [queueId], references: [id])
  counter      Counter?     @relation(fields: [counterId], references: [id])
  @@index([queueId, status, priority, joinedAt])
}

model EntryPoint {
  id         String   @id @default(cuid())
  businessId String
  code       String   @unique               // short code in QR/NFC URL: /t/AB12CD
  type       String                         // "QR" | "NFC"
  label      String                         // "Entrance stand"
  targetType String                         // "QUEUE" | "LOYALTY" | "REVIEW" (shared platform!)
  targetId   String?
  scans      Int      @default(0)
  business   Business @relation(fields: [businessId], references: [id])
}

model NotificationLog {
  id        String   @id @default(cuid())
  ticketId  String
  channel   String                          // PUSH | SMS | WHATSAPP
  type      String                          // ALMOST | CALLED
  status    String
  createdAt DateTime @default(now())
}
```

> 💡 **`EntryPoint` is shared** with the Loyalty and Review products: one NFC stand can be re-pointed to any module from the dashboard.

---

## 14. API Endpoints

```
# Auth
POST /auth/register | /auth/login | /auth/google | /auth/refresh
GET  /me

# Business
POST  /businesses           PATCH /businesses/:id
POST  /businesses/:id/members

# Queues
GET   /businesses/:id/queues
POST  /businesses/:id/queues
PATCH /queues/:id                      (name, avgMinutes, maxSize, allowRemote…)
POST  /queues/:id/open | /pause | /close
POST  /queues/:id/counters

# Staff console
GET   /queues/:id/live                 (now serving, waiting list)
POST  /queues/:id/call-next            { counterId }
POST  /tickets/:id/served
POST  /tickets/:id/no-show
POST  /tickets/:id/recall
POST  /tickets/:id/priority            { priority }
POST  /queues/:id/tickets              (staff adds walk-in)

# Entry points (QR / NFC)
GET   /businesses/:id/entry-points
POST  /businesses/:id/entry-points     { type, label, targetType, targetId }
PATCH /entry-points/:id                (re-point)
GET   /entry-points/:id/poster.pdf
GET   /t/:code                         → redirect (counts scans)

# Public (customer)
GET   /public/queue/:slug/:queueId     (status, waiting count, estimate)
POST  /public/queue/:queueId/join      { name, phone?, source, entryCode }
GET   /public/ticket/:publicToken
POST  /public/ticket/:publicToken/push-subscribe
POST  /public/ticket/:publicToken/coming
POST  /public/ticket/:publicToken/delay     (move back 2 places)
POST  /public/ticket/:publicToken/cancel

# Display
GET   /display/:queueId?key=           (TV screen, read-only key)

# Stats
GET   /businesses/:id/stats/overview?range=
GET   /businesses/:id/stats/wait-times?range=
GET   /businesses/:id/stats/heatmap?range=

# Billing / credits
POST  /businesses/:id/billing/checkout
POST  /businesses/:id/sms-credits/buy
POST  /billing/webhook/:provider
```

---

## 15. Real-Time Events

| Event | Room | Payload |
|---|---|---|
| `queue:updated` | `queue:{id}` | waiting count, now serving, list |
| `ticket:position` | `ticket:{id}` | position, estimate |
| `ticket:almost` | `ticket:{id}` | "2 people before you" |
| `ticket:called` | `ticket:{id}` | counter label → full-screen alert |
| `display:called` | `display:{queueId}` | number + counter → TV "ding" |

**Position calculation:** order by `priority DESC, joinedAt ASC` among `WAITING` tickets. Cache it in Redis, recompute on every change, and push to affected tickets only.

---

## 16. Anti-Abuse Rules

- **1 active ticket per phone number / device** per queue
- **Entry code required** (from the QR/NFC URL) to join, so random people can't join from home (except Business remote join)
- Optional **location check** (customer within X meters, browser geolocation) for walk-in queues
- **Rate limit** joins per IP
- **Auto no-show** after X minutes of being called
- **Remote tickets:** must check in at the door (scan/tap) within X minutes of being called
- Daily counter reset at midnight (business timezone)

---

## 17. Tech Stack

| Layer | Choice |
|---|---|
| Web (customer + staff + TV) | **Next.js + Tailwind + shadcn/ui**, next-intl (AR RTL / FR / EN) |
| Backend | **NestJS + Prisma + PostgreSQL** |
| Real-time | **Socket.io + Redis adapter** |
| Jobs / timers | **BullMQ** (notifications, no-show timers, auto-close) |
| Web push | **web-push** (VAPID) + service worker |
| SMS | Tunisian SMS gateway API (compare local providers) |
| WhatsApp | WhatsApp Cloud API (template messages, paid per message) |
| QR | `qrcode` + PDF poster (`@react-pdf/renderer`) |
| NFC | Web NFC (`NDEFReader`) for "Write tag" on Android Chrome |
| TV display | Same Next.js page in full-screen kiosk mode (cheap Android TV box / old tablet) |
| Voice announcement | Pre-recorded audio files (AR/FR numbers), or browser speech synthesis |
| Hosting | VPS + Docker + Nginx + HTTPS |
| Monitoring | Sentry |

---

## 18. MVP Build Plan (4 Weeks)

### Week 1: Core queue engine
- [ ] Auth, business, members
- [ ] Queue CRUD, open/pause/close
- [ ] Ticket creation, daily numbering, position calculation
- [ ] Staff actions: call next, served, no-show, recall

### Week 2: Customer experience
- [ ] Public join page (QR/NFC entry code)
- [ ] Ticket page with live updates (Socket.io)
- [ ] "Your turn" full-screen alert + sound + vibration
- [ ] Leave queue / I'm coming
- [ ] AR/FR/EN

### Week 3: Staff console + entry points
- [ ] Staff console (big buttons, works on a phone)
- [ ] Add walk-in manually
- [ ] Entry points: QR poster PDF + `/t/:code` redirect + scan counter
- [ ] "Write NFC tag" button (Web NFC, Android Chrome)
- [ ] Web push notifications ("2 before you", "your turn")

### Week 4: Display + stats + launch
- [ ] TV display screen
- [ ] Basic stats (served today, average wait, busy hours)
- [ ] Plan limits + manual activation (admin)
- [ ] Thanks page (review + feedback buttons, shown to all)
- [ ] Deploy + **install free in 3 real businesses** (1 barber, 1 lab, 1 clinic)

---

## 19. Roadmap

- **Phase 2:** SMS credits, multiple counters, services with durations, smarter wait estimates, priority tickets
- **Phase 3:** remote join + check-in, WhatsApp notifications, voice announcements, multi-branch
- **Phase 4:** appointments + queue hybrid (booked slots + walk-ins), integration with the Loyalty module, analytics per staff member, kiosk mode (tablet at the entrance for people without phones)

---

## 20. Go-to-Market

### Demo script (in person)
> "Salam! Look: scan this (or tap your phone here 📱). You're now #5 in my demo queue. Now I press 'Call next' on my phone... 🔔 your phone rings. Your customers can wait outside or grab a coffee, and nobody leaves because of the line. No machine to buy, just this sticker and your phone. I'll install it for you, and the first month is free."

### Channels
- **Door to door:** barbers and labs first (visible queues = easy pitch)
- **Show the "before/after"** on Instagram/TikTok: crowded room vs. relaxed customers
- **Referrals:** 1 month free for both
- **Partner** with medical equipment suppliers and barber product distributors
- **Ramadan / Eid campaign** for bakeries and pastry shops (huge queues)

---

## 21. Pricing Page Content

```
🎟️ No more crowded waiting rooms
Your customers scan or tap, get their number, and wait wherever they want.

🆓 FREE — 0 TND
  ✓ 1 queue · 30 tickets/day
  ✓ QR + NFC join
  ✓ Live ticket page with sound alert
  ✓ Staff "Call next" console

⭐ PRO — 49 TND/month   (MOST POPULAR)
  ✓ Unlimited tickets · 3 services
  ✓ Push notifications ("2 before you", "your turn")
  ✓ TV "Now serving" screen
  ✓ Choose your barber/doctor
  ✓ Waiting-time & busy-hours stats
  ✓ SMS credits available

🚀 BUSINESS — 129 TND/month
  ✓ Unlimited services & counters
  ✓ Remote join (from Instagram / Google Maps)
  ✓ Priority tickets
  ✓ Voice announcements + promo slides on TV
  ✓ WhatsApp notifications
  ✓ Multi-branch · staff performance · export

🛠️ Setup pack: NFC stand + poster + installation + training
💬 WhatsApp support · ❌ No contract · 💰 Yearly = 2 months free
```

---

## 22. Metrics

| Metric | Why |
|---|---|
| Tickets per business per day | Proves daily usage |
| % customers who leave the queue | Should drop over time |
| Average wait time trend | Shows value to owners |
| No-show rate | Product quality |
| Push opt-in rate | Notification reliability |
| SMS credits purchased | Extra revenue |
| Monthly churn | < 5% target |

---

## 23. Revenue Projection *(planning estimate)*

| Month | Paying businesses | Avg revenue | MRR (TND) |
|---|---|---|---|
| 3 | 10 | ~65 TND (incl. SMS) | ~650 |
| 6 | 40 | ~70 | ~2,800 |
| 12 | 100 | ~75 | ~7,500 |
| 18 | 180 | ~80 | ~14,400 |

+ one-time setup packs / NFC stands.

---

## 24. Risks and Solutions

| Risk | Solution |
|---|---|
| Customer closes the page and misses their turn | Push + SMS option + "2 before you" alert + no-show grace period |
| iPhone web push limitations | Encourage "Add to Home Screen" for regulars; offer SMS credits |
| Elderly customers without smartphones | Staff adds manually; TV display shows numbers |
| People join from home to "reserve" a place | Entry code from QR/NFC + optional location check + check-in rule |
| Weak internet in the shop | Ultra-light pages; staff console works on mobile data |
| Owners don't use it consistently | Training + simple console + stats showing value |
| SMS costs | Sell as credits with margin; push first |

---

## 25. Names and Taglines

**Names:** **Dowr** (دور = "turn") ⭐ · Ticky · WaitLess · Nawba (نوبة = "turn") · QueueTap · Tour (FR) · NextUp · Saff (صف = "line")

**Taglines:**
- "Scan. Wait anywhere. We'll call you."
- "Fini les salles d'attente bondées." (No more crowded waiting rooms.)
- "Your turn, on your phone."

---

## 26. Verdict

| | |
|---|---|
| Build difficulty | ⭐⭐⭐ Medium (real-time + notifications) |
| Sell difficulty | ⭐⭐ Easy, a very visual demo |
| Price per customer | ⭐⭐⭐ Medium (49–129 TND + SMS) |
| Daily usage | ⭐⭐⭐⭐⭐ Every day, all day = low churn |
| Competition locally | ⭐⭐ Low (ticket machines are expensive) |

✅ **Strong idea.** It's the best "wow" demo of the three, daily usage keeps churn low, and SMS credits and NFC stands add revenue.
⚠️ Make notifications reliable from day one. That's the whole product.
