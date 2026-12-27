# ROADMAP.md: All Phases of All Modules, in Order

> **Template.** Filled in `MODE: INIT` / `MODE: IMPORT` / `MODE: ADD-MODULE`.
> The master prompt works on the **first row that is not ✅** whose dependencies are all ✅.
> Legend: ⬜ Not started · 🟦 Planned · 🟨 In progress · 🟥 Blocked · ✅ Done

| # | Module | Phase | Name | Depends on | Status |
|---|---|---|---|---|---|
| 1 | 00-core | 1 | Repository & foundations | — | ⬜ |
| 2 | 00-core | 2 | Accounts & access | #1 | ⬜ |
| 3 | 00-core | 3 | Shared services, admin & deploy | #2 | ⬜ |
| 4 | 01-{{module}} | 1 | Core model & logic | #3 | ⬜ |
| 5 | 01-{{module}} | 2 | User-facing experience | #4 | ⬜ |
| 6 | 01-{{module}} | 3 | Dashboard, admin & plans | #5 | ⬜ |
| 7 | 01-{{module}} | 4 | 🚀 Launch | #6 | ⬜ |
| 8 | 01-{{module}} | 5 | Advanced / paid features | #7 | ⬜ |
| 9 | 01-{{module}} | 6 | Growth | #8 | ⬜ |

## Milestones
| Milestone | After row | Meaning |
|---|---|---|
| 🏁 Foundation ready | #3 | Live staging with accounts |
| 🚀 First launch | #7 | Real users |
| ✅ Complete | last | All phases done |
