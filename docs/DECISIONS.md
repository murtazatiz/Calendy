# Decisions log

Every product decision for Calendy. This file is the source of truth: when another document disagrees with it, this file wins until the owner says otherwise.

**How to maintain it**

- Add a decision the moment it's made: next free number, date, one or two plain sentences, and the reason when it isn't obvious. File it under its area.
- To change a decision, add a new one and mark the old one `Superseded by D-0xx`. Keep the old text so the history stays readable.
- Names of concepts follow `GLOSSARY.md`. The reasoning behind hard-to-reverse decisions lives in `docs/adr/`.
- **Open questions** at the bottom lists what is still undecided. A new session resumes the requirements interview from there.

## Original brief (2026-11-28)

The owner's words, unedited:

> I want to build a calendar/to-do kind of a website where user logs in and can log their chores/reminders and stuff, with different views built in.
>
> Like when they need to take medicines, or when something is due, when does ac service due, or if they have purchased. i only need to upload bill photos or some documents basis that it would set reminders for things, or even give links and it auto asks if something needs to be setup, ofcourse it will be AI powered, where it can be connected to an ai model where user puts their own API key and then that would do the AI analysis and accordingly work.

## Decisions

### Process

- **D-001 · 2026-11-28** · Requirements are worked out in a requirements interview (`/mattpocock-skills:grill-with-docs`), then written up as a PRD (`/to-prd`). Every decision is recorded here as it's made, so any new session has the full context.

### Audience, access and region

- **D-002 · 2026-11-28 · brief** · Users sign in to their own account.
- **D-008 · 2026-11-28** · Invite-only at first, but built to public-product quality (security, privacy, reliability) so it can open to the public later without a rebuild.
- **D-017 · 2026-11-28** · Sign-in is "Sign in with Google" or an emailed sign-in link. There are no passwords.
- **D-026 · 2026-11-28** · The first users are in India. Calendy is tuned for India first (₹, day-month-year dates, Indian bill formats such as GST invoices) but handles any time zone and currency from the start. Alerts follow the user's local time: an 8 am medicine stays 8 am when they travel.
- **D-027 · 2026-11-28** · "Calendy" is a working name. The final name is chosen before any public launch, because it is one letter away from Calendly, an established scheduling company.

### Platform

- **D-009 · 2026-11-28** · Calendy is a website. No native phone apps for now. (Installability: see D-016.)
- **D-016 · 2026-11-28** · The website can be installed to the phone's home screen, so Alerts arrive as phone notifications even when it's closed. Every Alert also goes by email as a backup. WhatsApp and SMS come later (they cost per message and need business registration).

### Households

- **D-018 · 2026-11-28** · **Households** are built in from day one, so family members can share. Each Item and Reminder is either **Shared** with the Household or **Private**, and each Reminder can be assigned to a Member, who gets its Alerts. See `docs/adr/0001-households-from-day-one.md`.

### Reminders

- **D-003 · 2026-11-28 · brief** · Users record things they need to do or remember, such as taking medicines, bills and other things falling due, appliance servicing (e.g. AC service), and things they've bought.
- **D-010 · 2026-11-28** · One kind of entry, the **Reminder**, covers everything to do or remember: medicines, bills, chores, appointments and plain to-dos. A Reminder may have a date and time, a **Repeat** and **Alerts**. An Alert is the notification itself.
- **D-012 · 2026-11-28** · A Repeat is either **Fixed** (next date comes from the calendar) or **Rolling** (next date counted from when it was last done). Defaults: Rolling for servicing and maintenance, Fixed for everything else. Each Reminder can change its own.
- **D-020 · 2026-11-28** · Every Reminder can be marked **Done**, **Snoozed** (e.g. remind me in 15 minutes) or **Skipped** (not this time), and the history is kept (e.g. "took 27 of 30 doses this month", "AC last serviced 20 June"). An **Overdue** Reminder stays at the top of Today and gets a follow-up Alert the next day.
- **D-021 · 2026-11-28 · owner's addition** · A to-do that isn't done **carries over** to the next day automatically, and keeps carrying over every day until it's marked Done. (Exactly which Reminders carry over and which stay Overdue on their date: round 3, Q1.)

### Views

- **D-004 · 2026-11-28 · brief** · The app has several built-in views of the same entries.
- **D-019 · 2026-11-28** · The first version has four views: **Today** (what's due now, plus anything overdue), **Calendar** (month and week grids), **List** (everything upcoming, filterable by category) and **My Stuff** (Items with their warranty status and bills).

### Items and documents

- **D-011 · 2026-11-28** · Things the user buys become **Items**. An Item keeps its **Documents** (bills, warranty cards) and has its own Reminders (warranty end, servicing).
- **D-022 · 2026-11-28** · Documents are kept permanently, stored securely, and attached to their Item or Reminder. Reason: a warranty claim needs the original bill.

### AI

- **D-005 · 2026-11-28 · brief** · Users can upload bill photos and other Documents, and AI reads them to set up Reminders.
- **D-006 · 2026-11-28 · brief** · Users can paste links; AI works out whether something should be set up and asks the user.
- **D-007 · 2026-11-28 · brief** · AI runs on the user's own **AI key** ("bring your own key"). The product does not pay for AI usage.
- **D-013 · 2026-11-28** · AI only makes **Suggestions**. The user reviews each one and can edit it; nothing is created or changed until they approve.
- **D-014 · 2026-11-28** · AI is optional. Everything works by hand without an AI key; adding a key unlocks the AI features.
- **D-015 · 2026-11-28** · Claude (Anthropic), ChatGPT (OpenAI) and Gemini (Google) are all supported from the start; the user picks one in settings.
- **D-023 · 2026-11-28** · AI attempts any Document. The first version is specifically tuned and tested on six kinds:
  - purchase bills and invoices → Item and warranty Reminder
  - warranty cards → warranty Reminder
  - service receipts → service history and the next service date
  - utility and credit-card bills → due-date Reminder
  - prescriptions → medicine Reminders
  - insurance policies → renewal Reminder
- **D-024 · 2026-11-28** · For links, AI reads pages anyone can open (product pages, event pages, public notices). For pages behind a login, such as an Amazon order, the app asks the user to upload a screenshot or PDF instead.
- **D-025 · 2026-11-28** · AI keys are stored encrypted on the server, so a key works on every device the user signs in on. A key is never shown again after saving and never written to logs. See `docs/adr/0002-ai-keys-stored-encrypted-on-server.md`.

## Open questions

Round 3 (asked 2026-11-28):

1. Carry over vs Overdue: which Reminders carry over to the next day, and which stay on their date as Overdue?
2. Repeating Reminders that are missed: carry over until the next one is due, then recorded as Missed?
3. Missed medicines: follow-up Alert, then Missed, then an Alert to a chosen family Member?
4. Can more than one person get a Reminder's Alerts?
5. Invites: who can invite people into a Household, and who can invite people to start their own?
6. Can one person belong to several Households (e.g. their own and their parents')?
7. Household permissions and the default for new things (Shared or Private)?
8. Can a Household share one AI key?
9. Does "Item" cover things you hold but didn't buy (passport, driving licence, vehicle papers, subscriptions)?
10. Categories and their default Alert timings?
11. A morning summary Alert, and quiet hours?
12. Medicine stock and refill Alerts?
