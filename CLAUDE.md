# Calendy

A life-admin app, as a web app and a native Android app: families sign in and keep track of what they need to do or remember (medicines, bills, appliance servicing, warranties) and of the things they own. AI reads uploaded bills, documents and links and proposes reminders, using each user's own AI key.

**Status: building.** Done: #2 (skeleton) and #29 (homepage and sign-in design). #3 (go live) is underway: the web app is live at https://calendy-eight.vercel.app (D-094); Google sign-in works there (D-095); the Android test build is still to come. #5 (Households), #6 (first Reminder) and #7 (late things) are built and live on the web (D-098 to D-100). Per D-102 the whole web app comes first: build the web part of every remaining issue in number order (#4, then #8 to #28; #14 and #19 are Android-only), then bring the Android app up to date, then its test build (#3) and the Play release (#30). Keep each issue open until both apps have it. Story-by-story status: https://claude.ai/artifact/BS9TcQtbuPEYA7WxmDodVv

## Build tasks

The work is split into 29 GitHub issues in `murtazatiz/Calendy`, #2 to #30, each a thin end-to-end slice of the PRD (#1). Each issue lists the issues it waits for; pick up the lowest-numbered one whose blockers are closed. `ready-for-agent` issues can be built without the owner; `ready-for-human` ones (#3, #29, #30) need the owner's accounts, screenshots or approval.

## Code

- `apps/web` is Next.js 16 and `apps/mobile` is Expo SDK 58. Both changed a lot from older versions: read each app's `AGENTS.md` before writing code there, and use the docs it points to rather than memory.
- The look follows D-088 (the owner's Framer design) and D-089 (the motion). Colours live only in `packages/core/src/tokens.ts`; the web app's motion pieces are in `apps/web/src/components/motion.tsx`.
- The logo (D-101) is drawn once in `packages/core/src/logo.ts`. `pnpm logo:assets` redraws every icon file from it; `docs/brand/README.md` lists them.
- `packages/core` holds what both apps share, chiefly the Reminder rules. Put logic there, test it there, and keep the apps thin.
- `README.md` has the commands. Before calling work done, run `pnpm check`, plus `pnpm test:db` and `pnpm test:e2e` when the database or the web app changed.
- A new migration must also reach the live database: run `pnpm db:push:live` (D-100) before pushing code that needs it, because every push republishes the web app.
- Local Supabase runs in Docker. In a cloud session where Docker isn't running, start it with `dockerd` in the background first.

## Context

- `docs/DECISIONS.md`: the source of truth for what we're building. Read it at the start of every session, before planning or writing code. It holds every decision made so far, the facts checked, and any open questions.
- `docs/PRD.md`: the product requirements, written from the decisions log. Read it before planning any build work.
- `GLOSSARY.md`: the agreed name for each concept. Use these names in code, UI text and conversation.
- `docs/adr/`: the reasoning behind hard-to-reverse decisions, including the technology choice (0003). Read the relevant one before changing anything it covers.

## Working rules

- Record each decision in `docs/DECISIONS.md` the moment the owner makes it.
- When a request conflicts with a recorded decision, point out the conflict and let the owner choose before acting.
- The owner is not a developer: explain choices in plain language and lead with a recommendation.
