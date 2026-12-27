# PHASES.md: 01 Digital Queue

> Spec: `PLAN.md` · Depends on: core Phase 3 ✅
> Phases 1–4 = the source plan's MVP plus the remaining features of the source "Pro" plan. Phase 5 = its "Phase 2". Phase 6 = its "Phase 3".

---

## Phase 1: Queue Engine
**Goal:** the line works perfectly through the API, even with several counters.
### Tasks
- [x] Models + migrations: Queue, Service, Counter, Ticket
- [x] Queues, services and counters: create, edit, plan limits
- [x] Open / pause / close, maximum size, daily ticket limit
- [x] Ticket creation with atomic daily numbering
- [x] Order, position and wait estimate
- [x] Call next, arrived, served, no-show, recall
- [x] Jobs: no-show timer, automatic next call, auto-close, end of day
- [x] Realtime events after each change
### Acceptance criteria
- [x] 50 simultaneous joins → 50 different consecutive numbers (test)
- [x] 2 counters calling at the same time never get the same ticket (test)
- [x] Every status change in PLAN.md §8 is tested, and forbidden ones are refused
- [x] A ticket marked Arrived never becomes a no-show (test)
- [x] Numbers restart at local midnight (test)
- [x] Business A's staff cannot act on Business B's queue (test)

---

## Phase 2: Customer Experience
**Goal:** a customer joins by QR code and follows their turn live.
### Tasks
- [x] Join session from `/t/:code`
- [x] Join page: service, person, name, phone, custom question
- [x] Closed / paused / full pages
- [x] Ticket page with live updates and reconnection
- [x] "Your turn" screen: sound, vibration where supported
- [x] I'm coming, leave queue, need more time, waiting message
- [x] One active ticket per device / phone; join rate limit
### Acceptance criteria
- [ ] Scan → ticket in under 30 seconds on a real phone (needs a real phone)
- [x] A call appears on an open page within 2 seconds
- [x] After losing and regaining the network, the page shows the right state
- [x] A copied join-page link doesn't work without scanning (test)
- [x] AR (RTL), FR and EN correct at 375 px
- [ ] Tested on a real iPhone and a real Android phone (needs the phones)

---

## Phase 3: Staff Console, Entry Points and Push
**Goal:** a shop can run a full day from one phone.
### Tasks
- [x] Console: call next, arrived, served, no-show, recall, waiting list
- [x] Add a walk-in; notes
- [x] Queue, service and counter settings screens
- [x] QR poster PDF in AR / FR / EN
- [x] "Write NFC tag" button, with instructions where Web NFC is missing
- [x] Web push: "2 before you" and "your turn", with a delivery log
- [x] iPhone "Add to Home Screen" help
### Acceptance criteria
- [x] A 20-customer day is played from one phone without an error
- [x] The console updates on two devices at once
- [x] The printed poster scans correctly (decoded from the PDF; not printed)
- [ ] A written NFC tag opens the join page on Android and iPhone (needs a tag and phones)
- [ ] Push arrives on Android Chrome with the page closed (needs a phone; tested up to the push service)
- [x] Each alert is sent once

---

## Phase 4: Display, Statistics and 🚀 Launch
**Goal:** Free and Pro Ultimate are on sale and used by 3 real businesses.
### Tasks
- [x] TV "Now serving" screen, with all counters
- [x] Statistics: served today, average wait, busy hours, no-show rate
- [x] Thanks page: review + private feedback for everyone; feedback list
- [x] Custom colours; Dowr branding
- [x] Subscription page, upgrade messages, price from config (Q1 still open: until `PRO_PRICE_TND` is set, the pages say "contact us")
- [x] Landing and pricing page in AR / FR / EN
- [x] Daily anonymisation job; privacy policy and terms (written from what the code does; the owner must have them checked)
- [ ] `MODE: AUDIT` (done on 2026-12-27, see PROGRESS.md; real devices and the legal check remain), then production deploy
- [ ] Install in 3 businesses: 1 barber, 1 lab, 1 clinic
### Acceptance criteria
- [ ] Every row in PLAN.md §5 up to this phase works, and limits are tested
- [x] TV and public answers contain no names or phones (test)
- [x] Data older than 30 days is anonymised (test)
- [ ] The owner has completed the legal check (REQUIREMENTS.md §8)
- [ ] 3 real businesses active for 14 days, no critical bug open
- [ ] No-show rate by phone type recorded in PROGRESS.md

---

## Phase 5: SMS and Smarter Queues
**Goal:** customers are reached even with a locked phone.
### Tasks
- [ ] SMS adapter + delivery status (adapter and "accepted / failed" log done; the provider's delivery reports wait for Q5)
- [x] Credit ledger, packs activated by the super admin, low-credit warning
- [x] SMS for "2 before you" and "your turn"
- [x] Estimates from the last 10 served tickets, shown as a range
- [x] Priority tickets and drag to reorder, with a log
### Acceptance criteria
- [ ] SMS received on the three Tunisian mobile networks (needs a provider: Q5)
- [x] Credits never go negative with simultaneous sends (test)
- [x] A failed SMS never blocks a call and is refunded (test)
- [ ] The new estimate is closer to reality than the old one on pilot data (needs the pilot businesses)

---

## Phase 6: Advanced Features
**Goal:** Pro Ultimate has every promised feature. ✅ Module complete after this
### Tasks
- [x] Remote join + check-in at the door
- [x] Optional location check
- [ ] WhatsApp notifications (credits): built, no real message sent yet (needs a Meta account and 3 approved templates)
- [x] Display: ding + voice AR/FR (EN too), promo pictures. Videos are not built
- [x] Transfer a ticket
- [x] Branches + migration of existing data
- [x] Statistics per staff member, CSV export
- [x] Remove branding
- [x] Update the pricing page with the new features
### Acceptance criteria
- [ ] Every row in PLAN.md §5 works (missing: real SMS and WhatsApp, Google / phone login, videos on the TV)
- [x] Existing businesses keep all their data after the branch migration (test)
- [x] A remote customer who doesn't check in in time loses the turn, as configured
- [x] Tests pass

---

## Backlog (needs `MODE: ADD-MODULE` or `MODE: CHANGE`)
- Appointments + walk-ins together
- Entrance kiosk for people without phones
- Loyalty card integration

**In the source plan, and not built** (the owner decides):
- Videos on the TV: only pictures
- Buying message credits online: the super admin adds the packs. Needs the price per pack (Q5)
- Wait estimates per person and per hour of the day: the estimate uses the last 10 customers of each service
- A "Skip" button in the console: staff can move someone down the line, or press No-show

### Definition of "complete"
All phases ✅ · see PLAN.md §14
