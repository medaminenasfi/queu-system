# ROADMAP.md: All Phases of All Modules, in Order

> The master prompt works on the **first row that is not ✅** whose dependencies are all ✅.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

| # | Module | Phase | Name | Depends on | Status |
|---|---|---|---|---|---|
| 1 | 00-core | 1 | Repository & foundations | — | 🟨 |
| 2 | 00-core | 2 | Accounts & access | #1 | ✅ |
| 3 | 00-core | 3 | Shared services, admin & deploy | #2 | 🟨 |
| 4 | 01-queue | 1 | Queue engine | #3 | ✅ |
| 5 | 01-queue | 2 | Customer experience | #4 | 🟨 |
| 6 | 01-queue | 3 | Staff console, entry points & push | #5 | 🟨 |
| 7 | 01-queue | 4 | Display, statistics & 🚀 launch | #6 | 🟨 |
| 8 | 01-queue | 5 | SMS & smarter queues | #7 | 🟨 |
| 9 | 00-core | 4 | Payments & more logins | #8 | 🟨 |
| 10 | 01-queue | 6 | Advanced features | #8 | 🟨 |

**Progress:** 2 / 10 phases ✅ (#1 waits for a private GitHub repository, #3 for a server and a domain; #5 to #10 are built and wait for real phones, outside accounts and pilot businesses)

**Outside the phases:** new look for every page, built on 2026-12-30 (ADR-021), waiting for the owner's approval

## Milestones
| Milestone | After row | Meaning |
|---|---|---|
| 🏁 Foundation ready | #3 | Staging online with accounts |
| 🎬 Demo ready | #6 | The "scan → call → phone rings" demo works |
| 🚀 First launch | #7 | Free + Pro Ultimate, 3 real businesses |
| 📩 Reliable for everyone | #8 | SMS reaches locked phones |
| ✅ Complete | #10 | Pro Ultimate has every promised feature |
