# Calendy

A life-admin app, as a web app and a native Android app: families sign in and keep track of what they need to do or remember (medicines, bills, appliance servicing, warranties) and of the things they own. AI reads uploaded bills, documents and links and proposes reminders, using each user's own AI key.

**Status: requirements complete (2026-11-29), no code yet.** Next: build.

## Build tasks

The work is split into 29 GitHub issues in `murtazatiz/Calendy`, #2 to #30, each a thin end-to-end slice of the PRD (#1). Each issue lists the issues it waits for. Start with #2. `ready-for-agent` issues can be built without the owner; `ready-for-human` ones (#3, #29, #30) need the owner's accounts, screenshots or approval.

## Context

- `docs/DECISIONS.md`: the source of truth for what we're building. Read it at the start of every session, before planning or writing code. It holds every decision made so far, the facts checked, and any open questions.
- `docs/PRD.md`: the product requirements, written from the decisions log. Read it before planning any build work.
- `GLOSSARY.md`: the agreed name for each concept. Use these names in code, UI text and conversation.
- `docs/adr/`: the reasoning behind hard-to-reverse decisions, including the technology choice (0003). Read the relevant one before changing anything it covers.

## Working rules

- Record each decision in `docs/DECISIONS.md` the moment the owner makes it.
- When a request conflicts with a recorded decision, point out the conflict and let the owner choose before acting.
- The owner is not a developer: explain choices in plain language and lead with a recommendation.
