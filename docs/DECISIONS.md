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
- **D-034 · 2026-11-29** · The owner is Calendy's only **Admin**. Only the Admin can invite someone to start a new Household. (Whether every invitation to Calendy goes through the Admin: round 4, Q2.)

### Platform

- **D-009 · 2026-11-28** · Calendy is a website. No native phone apps for now. (Installability: see D-016.)
- **D-016 · 2026-11-28** · The website can be installed to the phone's home screen, so Alerts arrive as phone notifications even when it's closed. Every Alert also goes by email as a backup. WhatsApp and SMS come later (they cost per message and need business registration).

### Households and people

- **D-018 · 2026-11-28** · **Households** are built in from day one, so family members can share. Each Item and Reminder is either **Shared** with the Household or **Private**, and each Reminder can be assigned to a Member, who gets its Alerts. See `docs/adr/0001-households-from-day-one.md`.
- **D-032 · 2026-11-29** · A Reminder has one **Assignee** plus any number of **Watchers**, who also get its Alerts (e.g. both partners get "AC service due"). Owner's addition: people are picked by their user ID, and anyone who has the app installed on their phone gets the Alert as a phone notification (by email otherwise, per D-016).
- **D-033 · 2026-11-29 · owner's addition** · An **Inner Circle** setting lets a user add other people who are already on Calendy, so they can be assigned Reminders and get Alerts. (How the Inner Circle relates to Households: round 4, Q1.)
- **D-035 · 2026-11-29** · One person can belong to several Households (e.g. their own and their parents' in another city). Today shows all of them together, labelled by Household.
- **D-036 · 2026-11-29** · New Items and Reminders are Shared by default, and any can be made Private. **Private** means visible to its creator and its Assignee. All Members can view and edit Shared things. Only the person who created a Household can remove its Members.
- **D-037 · 2026-11-29 · owner's addition** · Each tile shows by colour who created it, alongside the status colour from D-029 on the same tile. The owner's idea is to give each colour its own part of the tile. (Layout: round 4, Q6.)
- **D-038 · 2026-11-29** · A Member can share their AI key with their Household, so everyone in it gets the AI features and the usage is charged to that key. The key's owner still can't see other people's Private Documents. Anyone can use their own key instead.

### Reminders

- **D-003 · 2026-11-28 · brief** · Users record things they need to do or remember, such as taking medicines, bills and other things falling due, appliance servicing (e.g. AC service), and things they've bought.
- **D-010 · 2026-11-28** · One kind of entry, the **Reminder**, covers everything to do or remember: medicines, bills, chores, appointments and plain to-dos. A Reminder may have a date and time, a **Repeat** and **Alerts**. An Alert is the notification itself.
- **D-012 · 2026-11-28** · A Repeat is either **Fixed** (next date comes from the calendar) or **Rolling** (next date counted from when it was last done). Defaults: Rolling for servicing and maintenance, Fixed for everything else. Each Reminder can change its own.
- **D-020 · 2026-11-28** · Every Reminder can be marked **Done**, **Snoozed** (e.g. remind me in 15 minutes) or **Skipped** (not this time), and the history is kept (e.g. "took 27 of 30 doses this month", "AC last serviced 20 June"). An **Overdue** Reminder stays at the top of Today and gets a follow-up Alert the next day.
- **D-021 · 2026-11-28 · owner's addition** · A to-do that isn't done **carries over** to the next day automatically, and keeps carrying over every day until it's marked Done. (Which Reminders carry over: see D-028.)
- **D-028 · 2026-11-29** · What happens when a Reminder isn't done depends on its Category, and each Reminder can change it:
  - **Carries over** to today, showing e.g. "carried over 3 days": to-dos and chores
  - **Stays on its date as Overdue** (e.g. "overdue by 3 days") until Done: bills, renewals, warranty, servicing
  - **Passes** quietly into history once its time has gone by: appointments
- **D-029 · 2026-11-29 · owner's addition** · Reminders are colour-coded so that something important that's delayed is obvious at a glance. (What counts as important, and the colours: round 4, Q5.)
- **D-030 · 2026-11-29** · A repeating Reminder that carries over does so only until its next occurrence is due. The old one is then recorded as **Missed**, and only the new one shows (e.g. a daily "Water plants" missed on Monday shows once on Tuesday). Overdue Reminders such as unpaid bills always stay visible, even when the next one is due.
- **D-031 · 2026-11-29** · Medicines never carry over, because taking yesterday's dose today could be dangerous. The Alert goes off at the time. If the dose isn't marked Done within 30 minutes there's a follow-up Alert, and after 2 hours it's recorded as Missed and, if set up, an Alert goes to a chosen person (e.g. the owner, for their father's medicines).
- **D-040 · 2026-11-29** · Every Reminder has a **Category**, which sets its default Alerts and what happens when it isn't done. Users can add their own Categories. The eight built-in ones:

  | Category | Default Alerts | When not done |
  |---|---|---|
  | Medicine | At the time | Missed (D-031) |
  | Bill | 3 days before, and on the due date | Overdue |
  | Appointment | 1 day before, and 1 hour before | Passes |
  | Servicing | 7 days before, and on the day | Overdue |
  | Warranty | 30 days before, and 7 days before | Overdue |
  | Renewal (insurance, licence, PUC, subscriptions) | 30, 7 and 1 day before | Overdue |
  | Chore | On the day | Carries over |
  | To-do | On the day | Carries over |

- **D-041 · 2026-11-29** · A **Morning summary** Alert at 8 am lists the day's Reminders. Quiet hours run from 10 pm to 7 am: Alerts wait until morning, except medicines and anything the user deliberately set for a time in that window. Both times are adjustable, and both can be turned off.
- **D-042 · 2026-11-29** · Medicines can optionally track **Stock**: the user enters how many doses they have, each dose marked Done counts one down, and a reorder Alert goes off when about 5 days' supply is left. A medicine can have a **Course** (e.g. "for 10 days", often read from a prescription), after which its Reminder ends.

### Views

- **D-004 · 2026-11-28 · brief** · The app has several built-in views of the same entries.
- **D-019 · 2026-11-28** · The first version has four views: **Today** (what's due now, plus anything overdue), **Calendar** (month and week grids), **List** (everything upcoming, filterable by category) and **My Stuff** (Items with their warranty status and bills).

### Items and documents

- **D-011 · 2026-11-28** · Things the user buys become **Items**. An Item keeps its **Documents** (bills, warranty cards) and has its own Reminders (warranty end, servicing). (Widened by D-039.)
- **D-022 · 2026-11-28** · Documents are kept permanently, stored securely, and attached to their Item or Reminder. Reason: a warranty claim needs the original bill.
- **D-039 · 2026-11-29** · An Item is anything the user owns or holds that has papers or dates to track, bought or not: appliances, gadgets, vehicles (insurance, PUC certificate, servicing), ID documents (passport, driving licence), insurance policies and subscriptions. All of them appear in My Stuff.

### AI

- **D-005 · 2026-11-28 · brief** · Users can upload bill photos and other Documents, and AI reads them to set up Reminders.
- **D-006 · 2026-11-28 · brief** · Users can paste links; AI works out whether something should be set up and asks the user.
- **D-007 · 2026-11-28 · brief** · AI runs on the user's own **AI key** ("bring your own key"). The product does not pay for AI usage. (Sharing within a Household: see D-038.)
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

## Facts checked

- **2026-11-29** · Installed websites can appear in the phone's share menu on Android (Chrome), but not on iPhone: Safari doesn't support it, and the Apple bug has been open since 2019 with no timeline. Sources: [WebKit bug 194593](https://bugs.webkit.org/show_bug.cgi?id=194593), [Chrome's Web Share Target docs](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target.md.txt).

## Open questions

Round 4 (asked 2026-11-29):

1. Inner Circle vs Household: Household for sharing a home's things, Inner Circle for trusted people who only see the Reminders they're involved in?
2. Invitations: only the Admin brings new people onto Calendy, and Members add people already on it to their Household or Inner Circle?
3. Inner Circle connections: added by username or email, the other person accepts, the connection works both ways, and Household Members are included automatically?
4. Private and Watchers: Private means visible to its creator, Assignee and Watchers?
5. Important flag and status colours?
6. Tile layout: a status stripe plus a creator badge, or a half-and-half tile?
7. Person colours: each person picks one, and clashes are adjusted automatically?
8. AI review screen: Suggestion cards with per-line toggles, and a "To review" inbox?
9. Getting Documents in: camera and upload everywhere, the share menu on Android, forwarding by email later?
10. Data rights: export everything and delete the account; Shared things stay with the Household?
11. Language: English interface; AI reads bills in Indian languages?
12. Technology and hosting: Claude chooses, keeping costs near zero while invite-only, and records it in an ADR?
