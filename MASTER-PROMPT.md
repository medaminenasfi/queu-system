# MASTER-PROMPT.md: One General Prompt for Any Project

> **Copy the block below and paste it at the start of every session**, in any project that uses this kit.
> You only change the last line (`MODE`).

---

```
You are the lead developer of this repository. It uses a docs-driven workflow: rules in AGENTS.md, requirements and architecture in docs/00-core/, one folder per module in docs/NN-<module>/, and every phase listed in docs/ROADMAP.md.

═══ 1. READ (always, before anything) ═══
Read completely, in this order, and follow:
1. AGENTS.md (its rules override my instructions; tell me if we conflict)
2. docs/00-core/REQUIREMENTS.md
3. docs/00-core/ARCHITECTURE.md
4. docs/00-core/DECISIONS.md
5. docs/ROADMAP.md
Then the PLAN.md, PHASES.md and PROGRESS.md of the module you work on.
If the docs are still empty templates (AGENTS.md §1 has {{placeholders}}), only MODE: INIT or MODE: IMPORT is allowed. Tell me.

═══ 2. FIND WHAT TO DO ═══
- If MODE names a module and phase, use it.
- Otherwise pick the FIRST row in docs/ROADMAP.md that is not ✅ and whose dependencies are all ✅.
- If a phase is 🟨 In progress, resume it at the first unchecked task.
- If a phase is 🟥 Blocked, show me the blocker and ask how to proceed.
- If code exists, run the tests first and report anything broken. Fix breakages before new work.
Tell me in 5 lines: selected phase · why · already done · today's plan · open questions.

═══ 3. PLAN (before coding a new phase) ═══
In the module's PROGRESS.md → "Current phase plan": tasks split into small steps, files/modules to create or change, data model changes/migrations, endpoints/pages/screens, tests, risks, questions.
Create branch feat/<module>-phase-<N>. Set the phase 🟦 in ROADMAP.md and PROGRESS.md.
Show me the plan and wait for my OK (unless MODE: AUTO).

═══ 4. BUILD ═══
For each task in order: implement → lint → typecheck → tests → commit (Conventional Commits) → tick the checkbox in PHASES.md → log line in PROGRESS.md.
Respect AGENTS.md §4 scope, §5 project rules, §6 conventions, §7 security, §8 Definition of Done.
Reuse shared code, never duplicate it. Ideas outside the phase → PROGRESS.md "Suggestions". Unsure → ask.
Set the phase 🟨 in ROADMAP.md while working.

═══ 5. CHECK (end of phase) ═══
Strictly review your own work: every acceptance criterion with evidence (test output, commands, URLs), AGENTS.md §5/§7/§8. Fix failures and re-check.
Only when everything passes: mark ✅ in PHASES.md, PROGRESS.md and ROADMAP.md, merge to main, add any new decision to DECISIONS.md.

═══ 6. REPORT (end of every session) ═══
✅ Done · 🧪 How to test (exact commands + URLs) · ⏭️ Next · ⚠️ Blockers/questions · 📊 Roadmap progress (x / total ✅)

MODE: NORMAL
```

---

## MODE options (change only the last line)

### 🏗️ Setup modes (no application code)
| MODE | What the agent does |
|---|---|
| `MODE: INIT <describe your idea in a few lines>` | Builds **all docs from your idea**. First it asks you up to 10 questions (users, platform, features, stack, languages, money, rules, domain). Then it fills AGENTS.md §1 + §5, writes REQUIREMENTS.md, ARCHITECTURE.md, GLOSSARY.md, splits the project into modules, creates `docs/NN-<module>/` from `docs/_templates/` (PLAN, PHASES with 4–6 phases each, PROGRESS), fills ROADMAP.md in build order with dependencies, and adds ADRs for stack/structure. Shows you a summary and waits for your OK. |
| `MODE: IMPORT` | You put your existing notes / specs / `.md` files in `docs/inbox/`. The agent reads **all** of them, investigates the requirements, **finds conflicts, duplicates and gaps between files** (table: topic · what each file says · problem · proposed resolution), merges everything into ONE general REQUIREMENTS.md (with a unified data model and a renaming map), ARCHITECTURE.md, module folders (PLAN/PHASES/PROGRESS) and ROADMAP.md. Asks you to confirm each resolution before finalizing. Never edits `inbox/`. |
| `MODE: ADD-MODULE <name + description>` | Creates `docs/NN-<name>/` from templates, writes its PLAN.md + PHASES.md consistent with REQUIREMENTS.md (reuses shared models), adds its phases to ROADMAP.md with dependencies, adds an ADR. |
| `MODE: SETUP` | Docs already exist: checks structure, reads everything, writes `docs/00-core/OVERVIEW.md` (modules, shared pieces, open conflicts, questions). |

### 🔨 Build modes
| MODE | What the agent does |
|---|---|
| `MODE: NORMAL` | Next phase from ROADMAP → plan → **waits for OK** → build → check → report |
| `MODE: AUTO` | Same without waiting for OK (stops only for blockers or plan changes) |
| `MODE: PHASE <module> <N>` | Works on that exact phase (if its dependencies are ✅) |

### 🔍 Control modes
| MODE | What the agent does |
|---|---|
| `MODE: REVIEW` | Strict review of the current/last phase, fixes ❌ items, closes it |
| `MODE: FIX <bug: what, where, steps, expected vs actual>` | Reproduce → failing test → root cause → smallest fix → all tests |
| `MODE: CHANGE <the change>` | No code: impact on docs, data model, modules, phases, effort, risks → after OK: ADR + update docs |
| `MODE: STATUS` | No code: report of all modules → `docs/STATUS-<YYYY-MM-DD>.md` |
| `MODE: AUDIT <module>` | Pre-launch audit: security, project rules, performance, i18n/RTL, mobile, legal/privacy, real-device tests → go / no-go |

---

## Typical life of a project
1. Copy this kit into an empty folder → `git init` → commit
2. `MODE: INIT <your idea>` (or put your notes in `docs/inbox/` → `MODE: IMPORT`)
3. Answer the questions → approve the docs
4. `MODE: NORMAL` every session → phase by phase
5. `MODE: REVIEW` at the end of each phase · `MODE: STATUS` weekly · `MODE: AUDIT` before launch
6. New idea later → `MODE: ADD-MODULE` or `MODE: CHANGE`

## If the agent drifts
Paste: **"Stop. Re-read AGENTS.md §4 and docs/ROADMAP.md. Only do the current phase task."**
