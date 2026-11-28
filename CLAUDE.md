# Calendy

A life-admin web app: people sign in and keep track of what they need to do or remember (medicines, bills, appliance servicing, warranties). AI reads uploaded bills, documents and links and proposes reminders, using each user's own AI key.

**Status: requirements phase, no code yet.**

## Context

- `docs/DECISIONS.md`: the source of truth for what we're building. Read it at the start of every session, before planning or writing code. It holds every decision made so far and the questions still open.
- `GLOSSARY.md`: the agreed name for each concept. Use these names in code, UI text and conversation.
- `docs/adr/`: the reasoning behind hard-to-reverse decisions. Read the relevant one before changing anything it covers.
- `docs/PRD.md`: the product requirements, written from the decisions log once the requirements interview is done.

The last three are created as their content is agreed.

## Working rules

- Record each decision in `docs/DECISIONS.md` the moment the owner makes it.
- When a request conflicts with a recorded decision, point out the conflict and let the owner choose before acting.
- The owner is not a developer: explain choices in plain language and lead with a recommendation.
