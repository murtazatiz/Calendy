# Decisions log

Every product decision for Calendy. This file is the source of truth: when another document disagrees with it, this file wins until the owner says otherwise.

**How to maintain it**

- Add a decision the moment it's made: next free number, date, one or two plain sentences, and the reason when it isn't obvious.
- To change a decision, add a new one and mark the old one `Superseded by D-0xx`. Keep the old text so the history stays readable.
- **Open questions** at the bottom lists what is still undecided. A new session resumes the requirements interview from there.

## Original brief (2026-11-28)

The owner's words, unedited:

> I want to build a calendar/to-do kind of a website where user logs in and can log their chores/reminders and stuff, with different views built in.
>
> Like when they need to take medicines, or when something is due, when does ac service due, or if they have purchased. i only need to upload bill photos or some documents basis that it would set reminders for things, or even give links and it auto asks if something needs to be setup, ofcourse it will be AI powered, where it can be connected to an ai model where user puts their own API key and then that would do the AI analysis and accordingly work.

## Decisions

### Process

- **D-001 · 2026-11-28** · Requirements are worked out in a requirements interview (`/mattpocock-skills:grill-with-docs`), then written up as a PRD (`/to-prd`). Every decision is recorded here as it's made, so any new session has the full context.

### From the brief

- **D-002 · 2026-11-28** · Users sign in to their own account.
- **D-003 · 2026-11-28** · Users record things they need to do or remember, such as taking medicines, bills and other things falling due, appliance servicing (e.g. AC service), and things they've bought.
- **D-004 · 2026-11-28** · The app has several built-in views of the same entries (which views is still open).
- **D-005 · 2026-11-28** · Users can upload bill photos and other documents, and AI reads them to set up reminders.
- **D-006 · 2026-11-28** · Users can paste links; AI works out whether something should be set up and asks the user.
- **D-007 · 2026-11-28** · AI runs on the user's own API key ("bring your own key"). The product does not pay for AI usage.

## Open questions

Round 1 (asked 2026-11-28):

1. Who is it for: you and family first, or the public from day one?
2. Platform: an installable website (PWA) that sends phone notifications, or native apps?
3. One kind of entry ("Reminder") for everything, or separate types?
4. Do purchases become tracked "Items" that hold their bills and their own reminders?
5. Repeating reminders: fixed schedule, or counted from when it was last done?
6. Does AI only suggest, with the user approving before anything is saved?
7. Does the app work fully without an AI key?
8. Which AI providers to support?
