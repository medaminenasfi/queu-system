# AGENTS.md: Rules Every AI Agent Must Follow

> General rules for **any** project built with this kit.
> Read this file **completely** before doing anything. These rules apply to every agent (Claude Code, Cursor, Codex, Copilot…) and every human contributor.
> If a request conflicts with these rules, **stop and ask the owner**.

---

## 1. Project facts (filled during `MODE: INIT` / `MODE: IMPORT`)

| Fact | Value |
|---|---|
| Project name | Dowr (دور) |
| One-sentence description | Scan, get your number, and wait wherever you want. We'll tell you when it's your turn |
| Target users / customers | Barbers, walk-in clinics, medical labs, repair shops, pharmacies, and their customers |
| Platform | Web, mobile-first (no native app) |
| Modules / products | see `docs/README.md` table |
| Languages (UI) | fr (default) / ar (RTL) / en |
| Main currency / units | TND, 3 decimals |
| Domain | To be chosen (env `ROOT_DOMAIN`, never hard-coded) |
| Owner | The repository owner |

> Until these are filled, the only allowed work is `MODE: INIT` or `MODE: IMPORT`.

---

## 2. Documents: the source of truth

```
docs/
  ROADMAP.md              → every phase of every module, in build order, with status
  README.md               → map of the docs + modules table
  00-core/                → shared foundation of the project
    REQUIREMENTS.md       → general requirements (functional, non-functional, rules, shared data model)
    ARCHITECTURE.md       → stack, structure, domains/subdomains, environments, conventions
    PHASES.md             → phases of the core
    PROGRESS.md           → live status of the core
    DECISIONS.md          → decision log (ADR)
    GLOSSARY.md           → shared vocabulary
  NN-<module>/            → one folder per module/product (01-…, 02-…)
    PLAN.md               → full spec of the module
    PHASES.md             → phases → tasks → acceptance criteria
    PROGRESS.md           → live status, log, blockers, questions
  _templates/             → templates used to create new modules (don't edit for project content)
  inbox/                  → raw material from the owner (ideas, notes, old specs). Read-only input
```

> **Single-module project?** Use only `00-core/` + one module folder `01-app/`.

### Who edits what
| File | Owner | Agent |
|---|---|---|
| `REQUIREMENTS.md`, `ARCHITECTURE.md`, `PLAN.md` | ✅ | Only in `INIT` / `IMPORT` / approved `CHANGE` |
| `PHASES.md` | ✅ | Tick checkboxes only (except `INIT` / `IMPORT` / `CHANGE`) |
| `PROGRESS.md`, `ROADMAP.md` status | — | ✅ every session |
| `DECISIONS.md` | ✅ | ✅ add entries (never delete) |
| `inbox/` | ✅ | ❌ never edit, only read |

### Reading order before any task
1. `AGENTS.md`
2. `docs/00-core/REQUIREMENTS.md`
3. `docs/00-core/ARCHITECTURE.md`
4. `docs/00-core/DECISIONS.md`
5. `docs/ROADMAP.md`
6. The target module's `PLAN.md` → `PHASES.md` → `PROGRESS.md`

### Priority when documents disagree
`AGENTS.md` > `REQUIREMENTS.md` > `ARCHITECTURE.md` > `DECISIONS.md` > module `PLAN.md` > `inbox/`

If code and docs disagree, the docs win. Report the mismatch in `PROGRESS.md`.

---

## 3. How to work: phases

1. **One phase at a time**, in `ROADMAP.md` order. Never start a phase before its dependencies are ✅.
2. **Before a phase:** write the plan in the module's `PROGRESS.md` → "Current phase plan" and wait for the owner's OK (unless `MODE: AUTO`).
3. **During a phase:** one task at a time → lint → typecheck → tests → commit → tick the checkbox → log line.
4. **End of a phase:** verify every acceptance criterion with evidence → update `PHASES.md`, `PROGRESS.md`, `ROADMAP.md` → merge → report.
5. **Never mark something done** if tests fail, code is partial, or a step was skipped. Write a blocker instead.

---

## 4. Scope rules

- ❌ No features outside the current phase (no "while I'm here…")
- ❌ No change to stack, structure, data model, pricing or requirements without owner approval + a `DECISIONS.md` entry
- ❌ No deleting or rewriting working code unrelated to the task
- ✅ Ideas or doubts go to `PROGRESS.md` → "Suggestions" / "Questions for owner"
- ✅ When unsure, ask **one clear question** instead of guessing
- ✅ Don't invent requirements. If it's not in the docs, ask

---

## 5. Project-specific rules (filled during INIT / IMPORT)

> Non-negotiable product, legal or business rules of this project (examples: compliance rules, security limits, money handling, privacy). The agent must test them.

- **Fair line:** no duplicate numbers, no ticket called by two counters, no customer skipped because of a bug
- **PostgreSQL is the only source of truth** for the queue. Redis can be emptied without losing a turn
- **Arrived stops the timer:** a customer being served never becomes a no-show
- **Honest notifications:** never tell customers they will be alerted in a case where the channel can't reach them
- **Privacy:** names, phones, notes and answers never appear on the TV or on public pages, and are erased after 30 days
- **Reviews:** the Google review link and private feedback are shown to every served customer. No filtering by satisfaction, no rewards for reviews
- **One active ticket** per device and per phone, per queue. Joining needs an entry code, except walk-ins and remote join
- **Never sell a missing feature:** the pricing page only offers what is built
- **Plan limits** come from one config file and are enforced by the API, not only hidden in the UI
- **Credits** never go below zero, and every change is recorded

---

## 6. General code conventions

- Use the stack and structure in `ARCHITECTURE.md`, nothing else without an ADR
- Strict typing (TypeScript `strict`, or the language's equivalent). No `any` without a comment
- One module/folder per business domain; thin controllers/handlers, logic in services
- Validate every input at the boundary (API, forms, jobs)
- Names: files `kebab-case`, classes/components `PascalCase`, variables `camelCase` (or the language's convention, stated in ARCHITECTURE.md)
- **No secrets in code.** `.env` never committed; `.env.example` always updated with comments
- **No hard-coded domains, URLs, prices or limits.** Use env variables / one config file
- **Money:** decimal types only, never floats
- **Dates:** store UTC, display in the user's/business timezone
- **i18n:** all UI text through the translation system; RTL support if Arabic/Hebrew is a UI language
- **Database:** migrations only, never edit production data by hand
- Reuse shared code. Don't duplicate a component, service or model that exists

---

## 7. Security checklist (every phase)

- [ ] Authentication on every private route; authorization checks ownership on **every** query (a user can only access their own data / organization)
- [ ] Rate limiting on public and auth endpoints
- [ ] Input validation everywhere; output encoding (no XSS); parameterized queries (no SQL injection)
- [ ] Passwords hashed (argon2/bcrypt); tokens with expiry; secure cookies
- [ ] File uploads: type + size checked, images re-encoded
- [ ] No sensitive data in URLs or logs
- [ ] CORS limited to known origins
- [ ] Dependencies audited (`pnpm audit` / equivalent) before each launch

---

## 8. Definition of Done (every task)

1. Builds, lint passes, no type errors
2. Unit tests for business logic + at least one integration/e2e test for the happy path **and** one for access control
3. Works on a **mobile screen (375 px)** if there is a UI, and in every UI language (incl. RTL if any)
4. Public pages are fast (no heavy libraries on public routes, optimized images)
5. `.env.example`, `PROGRESS.md` (and `DECISIONS.md` if needed) updated
6. The owner can test it with the steps written in `PROGRESS.md`
7. Project-specific rules (§5) still pass

---

## 9. Git rules

- Branch per phase: `feat/<module>-phase-<n>`
- Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`
- Small commits, one task each
- ❌ Never force-push `main`, never commit `.env`, `node_modules`, build output or secrets
- Merge to `main` only when the phase is ✅

---

## 10. Communication

- Simple, clear language (the owner may reply in another language, so answer in the owner's language if asked)
- End every session with:
  - ✅ **Done**
  - 🧪 **How to test** (exact commands + URLs)
  - ⏭️ **Next**
  - ⚠️ **Blockers / questions**
  - 📊 **Roadmap progress** (x / total phases ✅)
- Never claim something works without running it

---

## 11. When stuck

1. Re-read the module's `PLAN.md` and `REQUIREMENTS.md`
2. Check `DECISIONS.md`
3. Still unclear → write the question in `PROGRESS.md` → "Questions for owner" and ask
4. Never guess requirements
