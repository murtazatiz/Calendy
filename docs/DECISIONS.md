# Decisions log

Every product decision for Calendy. This file is the source of truth: when another document disagrees with it, this file wins until the owner says otherwise.

**How to maintain it**

- Add a decision the moment it's made: next free number, date, one or two plain sentences, and the reason when it isn't obvious. File it under its area.
- To change a decision, add a new one and mark the old one `Superseded by D-0xx`. Keep the old text so the history stays readable.
- Names of concepts follow `GLOSSARY.md`.
- **Open questions** at the bottom lists what is still undecided. A new session resumes the requirements interview from there.

## Original brief (2026-11-28)

The owner's words, unedited:

> I want to build a calendar/to-do kind of a website where user logs in and can log their chores/reminders and stuff, with different views built in.
>
> Like when they need to take medicines, or when something is due, when does ac service due, or if they have purchased. i only need to upload bill photos or some documents basis that it would set reminders for things, or even give links and it auto asks if something needs to be setup, ofcourse it will be AI powered, where it can be connected to an ai model where user puts their own API key and then that would do the AI analysis and accordingly work.

## Decisions

### Process

- **D-001 · 2026-11-28** · Requirements are worked out in a requirements interview (`/mattpocock-skills:grill-with-docs`), then written up as a PRD (`/to-prd`). Every decision is recorded here as it's made, so any new session has the full context.

### Audience and access

- **D-002 · 2026-11-28 · brief** · Users sign in to their own account.
- **D-008 · 2026-11-28** · Invite-only at first, but built to public-product quality (security, privacy, reliability) so it can open to the public later without a rebuild.

### Platform

- **D-009 · 2026-11-28** · Calendy is a website. No native phone apps for now. (Whether it can be installed to the phone's home screen to send phone notifications is open: round 2, Q1.)

### Reminders

- **D-003 · 2026-11-28 · brief** · Users record things they need to do or remember, such as taking medicines, bills and other things falling due, appliance servicing (e.g. AC service), and things they've bought.
- **D-004 · 2026-11-28 · brief** · The app has several built-in views of the same entries (which views is still open).
- **D-010 · 2026-11-28** · One kind of entry, the **Reminder**, covers everything to do or remember: medicines, bills, chores, appointments and plain to-dos. A Reminder may have a date and time, a **Repeat** and **Alerts**. An Alert is the notification itself.
- **D-012 · 2026-11-28** · A Repeat is either **Fixed** (next date comes from the calendar) or **Rolling** (next date counted from when it was last done). Defaults: Rolling for servicing and maintenance, Fixed for everything else. Each Reminder can change its own.

### Items and documents

- **D-011 · 2026-11-28** · Things the user buys become **Items**. An Item keeps its **Documents** (bills, warranty cards) and has its own Reminders (warranty end, servicing).

### AI

- **D-005 · 2026-11-28 · brief** · Users can upload bill photos and other Documents, and AI reads them to set up Reminders.
- **D-006 · 2026-11-28 · brief** · Users can paste links; AI works out whether something should be set up and asks the user.
- **D-007 · 2026-11-28 · brief** · AI runs on the user's own **AI key** ("bring your own key"). The product does not pay for AI usage.
- **D-013 · 2026-11-28** · AI only makes **Suggestions**. The user reviews each one and can edit it; nothing is created or changed until they approve.
- **D-014 · 2026-11-28** · AI is optional. Everything works by hand without an AI key; adding a key unlocks the AI features.
- **D-015 · 2026-11-28** · Claude (Anthropic), ChatGPT (OpenAI) and Gemini (Google) are all supported from the start; the user picks one in settings.

## Open questions

Round 2 (asked 2026-11-28):

1. Installable to the phone's home screen, so Alerts arrive as phone notifications, with email as backup? (Clarifies D-009.)
2. Sign-in: Google sign-in plus an emailed sign-in link, no passwords?
3. Households: can family members share Items and Reminders, designed in from day one?
4. Views: Today, Calendar, List and My Stuff?
5. Every Reminder can be marked Done, Snoozed or Skipped, with history kept; overdue ones stay at the top of Today?
6. Uploaded Documents are kept permanently and securely, as a record?
7. Which kinds of documents should AI handle well in the first version?
8. Links: AI reads public pages only; for pages behind a login, the user uploads a screenshot or PDF?
9. AI keys stored encrypted on the server, so they work on every device?
10. Which country are the first users in?
11. Keep "Calendy" as a working name and choose the final name before any public launch?
