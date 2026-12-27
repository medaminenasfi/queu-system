# Docs: Map

## Start here
1. **`ROADMAP.md`**: every phase of every module, in build order, with status
2. **`00-core/REQUIREMENTS.md`**: general requirements (wins over module plans)
3. **`00-core/ARCHITECTURE.md`**: stack, structure, domains, conventions

## Modules
| # | Module | Folder | Status |
|---|---|---|---|
| 0 | Core | `00-core/` | ⬜ |
| 1 | {{module}} | `01-{{module}}/` | ⬜ |

_(Filled in `MODE: INIT` / `MODE: IMPORT` / `MODE: ADD-MODULE`.)_

## Files
| File | What | Rule |
|---|---|---|
| `00-core/REQUIREMENTS.md` | General requirements, shared data model, rules | Owner (agent in INIT/IMPORT/CHANGE) |
| `00-core/ARCHITECTURE.md` | Stack, structure, domains, env | Owner (agent in INIT/IMPORT/CHANGE) |
| `00-core/DECISIONS.md` | Decision log | Both add entries |
| `00-core/GLOSSARY.md` | Vocabulary | Owner |
| `NN-<module>/PLAN.md` | Module spec | Owner |
| `NN-<module>/PHASES.md` | Phases, tasks, acceptance criteria | Agent ticks only |
| `*/PROGRESS.md` | Live status | Agent every session |
| `_templates/` | Templates for new modules | Don't edit for content |
| `inbox/` | Your raw notes/specs for `MODE: IMPORT` | Agent reads only |

## Priority
`AGENTS.md` > `REQUIREMENTS.md` > `ARCHITECTURE.md` > `DECISIONS.md` > module `PLAN.md` > `inbox/`

## Status legend
`⬜ Not started` · `🟦 Planned` · `🟨 In progress` · `🟥 Blocked` · `✅ Done`
