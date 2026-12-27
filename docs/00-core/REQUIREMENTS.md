# REQUIREMENTS.md: General Requirements

> **Template.** Filled by the agent in `MODE: INIT` (from your idea) or `MODE: IMPORT` (from `docs/inbox/`).
> The single general source of truth for everything shared by all modules. **Overrides module `PLAN.md` files** when they conflict.

---

## 1. Investigation (IMPORT mode only)
_Conflicts, duplicates and gaps found between the source files in `docs/inbox/`._

| # | Topic | What the sources say | Problem | ✅ Resolution (owner approved?) |
|---|---|---|---|---|
| C1 | | | | |

---

## 2. Product Definition
- **Name:** {{PROJECT_NAME}}
- **One sentence:** {{ONE_SENTENCE}}
- **Problem solved:**
- **Who pays / who uses:**
- **How it makes money:**
- **Platform:** web / mobile / both / API
- **Markets & languages:**

### Modules
| Code | Module | Folder | Main value | Subdomain/route (if any) |
|---|---|---|---|---|
| `CORE` | Core | `00-core/` | Shared foundation | `app.` / `api.` |
| | | | | |

---

## 3. Actors and Roles
| Actor | How they log in | Can do |
|---|---|---|
| | | |

---

## 4. Shared Data Model
_Models used by more than one module. Module-specific models stay in each `PLAN.md` but must reference these._

```prisma
// (or the ORM/schema language chosen in ARCHITECTURE.md)
```

### Renaming map (IMPORT mode)
| In source files | Use instead |
|---|---|
| | |

---

## 5. Functional Requirements: Shared
| ID | Requirement | Module(s) | Priority (Must/Should/Could) |
|---|---|---|---|
| FR-01 | | | |

## 6. Functional Requirements: Per Module (summary)
| Module | Must-have (MVP) | Later / paid | Key rule |
|---|---|---|---|
| | | | |

---

## 7. Non-Functional Requirements
| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | |
| NFR-02 | Mobile | Works at 375 px |
| NFR-03 | i18n | |
| NFR-04 | Security | Ownership checks on every query, rate limits, validation, hashed secrets |
| NFR-05 | Privacy | Minimal data, consent, deletion on request |
| NFR-06 | Reliability | Backups, error tracking, health checks |
| NFR-07 | Cost | |

---

## 8. Business Rules and Compliance
_Non-negotiable rules (copy the key ones into AGENTS.md §5)._
- 

## 9. Plans and Pricing (if applicable)
| Plan | Price | Limits / features |
|---|---|---|
| | | |

## 10. Out of Scope (for now)
- 

## 11. Open Questions for the Owner
1. 
