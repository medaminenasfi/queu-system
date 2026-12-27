# START HERE: Universal Project Kit

A reusable starter kit for **any** new project (web app, mobile app, SaaS, API, tool…).
It gives your AI coding agent rules, one master prompt, and a docs structure that takes the project **from idea to finished, phase by phase**.

---

## 1. Create a new project with the kit
1. Create an empty folder: `my-new-project/`
2. Unzip this kit **inside it** (files at the root)
3. Save it in Git:
   ```bash
   cd my-new-project
   git init
   git add .
   git commit -m "docs: add universal project kit"
   ```

## 2. Give the agent your idea (choose ONE)

### A) You only have an idea
Open your agent (`claude`), paste `MASTER-PROMPT.md` and set the last line:
```
MODE: INIT A mobile app that helps small gyms manage memberships, QR check-in and payment reminders. Tunisia first, Arabic/French.
```

### B) You already have notes / specs / .md files
1. Copy them into `docs/inbox/`
2. Paste `MASTER-PROMPT.md` with:
```
MODE: IMPORT
```
The agent reads them all, finds conflicts and gaps between them, and merges everything into one general set of docs.

## 3. Answer its questions and approve
The agent writes: requirements, architecture, modules, phases and the roadmap. **No code yet.** Read the summary, correct anything, say OK.

## 4. Build, one phase per session
```
MODE: NORMAL
```
The agent picks the next phase from `docs/ROADMAP.md` → plans → waits for your OK → builds → tests → updates docs → reports.

## 5. Keep control
| When | Mode |
|---|---|
| End of each phase | `MODE: REVIEW` |
| Something broken | `MODE: FIX <bug>` |
| Want to change the plan | `MODE: CHANGE <change>` |
| New feature / product | `MODE: ADD-MODULE <name + description>` |
| Weekly overview | `MODE: STATUS` |
| Before going live | `MODE: AUDIT <module>` |

---

## What's in the kit
```
START-HERE.md        ← this file
AGENTS.md            ← rules for the agent (general + project facts filled at INIT)
CLAUDE.md            ← pointer for Claude Code
MASTER-PROMPT.md     ← ⭐ the one prompt, with all modes
README.md            ← project readme (filled at INIT)
.gitignore           ← safe defaults (no secrets, no node_modules)
docs/
  README.md          ← docs map + modules table
  ROADMAP.md         ← all phases of all modules in order
  00-core/           ← REQUIREMENTS · ARCHITECTURE · PHASES · PROGRESS · DECISIONS · GLOSSARY (templates)
  _templates/        ← PLAN · PHASES · PROGRESS templates for new modules
  inbox/             ← put your raw notes/specs here for MODE: IMPORT
```

## Tips
- Keep sessions short (one phase or a few tasks). Start a new session with the master prompt, because `PROGRESS.md` remembers where you stopped.
- Commit often and check `git log`.
- To reuse the kit for the next project, keep a clean copy of this zip.
