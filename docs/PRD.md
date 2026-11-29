# Calendy: Product Requirements (v1)

> Written 2026-11-29 from `docs/DECISIONS.md` (D-001 to D-086), `GLOSSARY.md` and `docs/adr/`. When this document and the decisions log disagree, the decisions log wins. Terms in **bold** are defined in the glossary.

## Problem Statement

Families in India juggle a lot of dates that matter: daily medicines for themselves and their parents, electricity and credit-card bills, AC servicing, warranties that quietly expire, insurance and PUC renewals, appointments, and everyday chores. Today these live in people's heads, in WhatsApp chats, in a drawer of paper bills, and in calendar apps that don't understand any of them.

So things slip. A bill is paid late. A warranty runs out a month before the AC breaks, and nobody can find the bill anyway. A parent misses a blood-pressure tablet and nobody knows. Setting reminders by hand for every bill and purchase is tedious, so people don't. And when a family shares the work, nobody is sure who is meant to do what, or who added which reminder.

## Solution

Calendy is a **web app** and a **native Android app** where a family keeps track of everything they need to do or remember, and of the things they own.

- **One kind of entry.** Everything to do or remember is a **Reminder**, with an optional date, time, **Repeat** and **Alerts**. Its **Category** sets smart defaults: when to alert, and what happens if it isn't done. To-dos **Carry over**, bills stay **Overdue**, appointments **Pass**, and medicines are **Missed** and flagged to whoever set them up.
- **Things you own.** Anything with papers or dates becomes an **Item**: an AC, a car, a passport, an insurance policy. An Item keeps its bills and warranty cards as **Documents** and has its own Reminders.
- **Families share.** People belong to **Households**. Everything in a Household is visible to its **Members** unless it's **Private**. Each Reminder has an **Assignee**, and only the Assignee and the creator get its Alerts.
- **AI does the typing.** Upload a bill photo, a prescription or a service receipt, or paste a link, and AI (Claude, ChatGPT or Gemini, on the user's own **AI key**) proposes a **Suggestion**: the Item, the warranty date, the next service. Nothing is saved until the user approves it. Everything also works by hand, without AI.
- **Nothing is missed.** Alerts arrive as notifications on the minute: from the Android app (even offline) and in the browser on a computer. There are no emails. A **Morning summary** lists the day, and quiet hours keep nights calm.
- **Find anything.** Search finds Reminders, Items and Documents, including the words on a bill that AI read.
- **Delays are obvious.** Late things are grouped under **Needs attention** and colour-coded: red when **Important**, amber otherwise. A coloured stripe shows who added each Reminder.

## User Stories

### Joining and Households

1. As the **Admin**, I want to create invite links, so that only people I choose can join Calendy while it's invite-only.
2. As the Admin, I want each invite link to work once and expire after 7 days, so that a forwarded link can't let strangers in.
3. As the Admin, I want to copy an invite link and send it however I like (e.g. WhatsApp), so that invites don't depend on email.
4. As the Admin, I want to see my outstanding invites and revoke one, so that a link sent to the wrong person stops working.
5. As a visitor, I want a homepage that explains Calendy and says it's invite-only, so that I understand what it is and how to get in.
6. As an invited person, I want to sign in with Google or with an emailed sign-in link, so that I never need a password.
7. As a new person, I want to choose a unique **Username** and my colour, so that others can find me and recognise what I add.
8. As a new person, I want to either create my Household or accept an invite to someone else's at first sign-in, so that I start in the right place without an empty Household being made for me.
9. As a person, I want to create one Household of my own, so that my family has a shared space.
10. As a Member, I want to add someone who is already on Calendy to my Household by Username or email address, so that family can share Reminders and Items.
11. As someone being added, I want to accept or decline the request in the app, so that nobody can send me Alerts I didn't agree to.
12. As a person, I want to belong to several Households (e.g. my own and my parents'), so that I can help run more than one home.
13. As a Member, I want joining another Household to leave my own Household untouched, so that joining never moves or loses anything.
14. As a Member, I want to move an Item or Reminder I created to another Household I belong to, so that I can reorganise later.
15. As a Member, I want to give other Members my own **Label** (e.g. "Dad"), seen only by me, so that names make sense from my point of view.
16. As a Member, I want to see a Member's name wherever I haven't set a Label, so that nobody is unnamed.
17. As the person who created a Household, I want to remove Members, so that I control who is in it.
18. As a Member, I want to leave a Household and be warned, and offered a download of my Private things there, before they're deleted, so that leaving never surprises me.
19. As a Member who leaves, I want the Shared things I created to stay with the Household, so that the family keeps its records.

### Reminders

20. As a Member, I want to add a Reminder with a title, Category, and optional date and time, so that I can track anything I need to do or remember.
21. As a Member, I want to add a plain to-do with no date, so that quick things ("buy milk") have a home too.
22. As a Member, I want each Category to set the default Alerts and what happens when it isn't done, so that I rarely need to configure anything.
23. As a Member, I want to change those defaults on any single Reminder, so that unusual cases still fit.
24. As a Member, I want to add my own Categories, so that the eight built-in ones don't limit me.
25. As a Member, I want to mark a Reminder Important (on by default for Medicine, Bill, Renewal and Warranty), so that it turns red when it's late.
26. As a Member, I want to assign a Reminder to a Member of its Household, so that the right person gets the Alerts.
27. As a Member, I want to make a Reminder or Item Private, visible only to me and its Assignee, so that personal things stay personal.
28. As a Member, I want new things to be Shared by default, so that the family sees them without extra steps.
29. As a Member, I want to view and edit anything Shared in my Households, so that we can all keep things up to date.
30. As a Member, I want a **Fixed repeat** (e.g. the 15th of every month), so that bills and medicines follow the calendar.
31. As a Member, I want a **Rolling repeat** (e.g. 6 months after the last AC service), so that servicing follows when it was actually done.
32. As a Member, I want servicing to default to Rolling and everything else to Fixed, so that the common case needs no thought.
33. As an Assignee, I want to mark a Reminder **Done**, **Snooze** it, or **Skip** it, from the app or straight from the notification, so that handling an Alert takes one tap.
34. As a Member, I want each Reminder's history kept ("took 27 of 30 doses", "AC last serviced 20 June"), so that I can see what actually happened.
35. As a Member, I want an undone to-do or chore to Carry over to the next day, every day until it's Done, showing how many days it has carried over, so that nothing quietly disappears.
36. As a Member, I want an unpaid bill, a renewal, a warranty or a service to stay on its own date as Overdue until Done, with a follow-up Alert the next day, so that I can see exactly how late it is.
37. As a Member, I want an appointment whose time has gone by to Pass quietly into history, so that last Friday's dentist doesn't nag me forever.
38. As a Member, I want a missed occurrence of a repeating to-do to be recorded as Missed when the next one is due, so that I never see duplicates piling up.
39. As a Member, I want an unpaid bill to stay visible even when next month's bill is due, so that late payments are never hidden.
40. As a Member, I want to choose "this one" or "this and all future ones" when editing a repeating Reminder, so that one-off changes don't rewrite the schedule.
41. As a Member, I want to delete a Reminder, so that mistakes don't linger.

### Medicines

42. As a Member, I want to set up a medicine with its dose and times, so that it alerts on the minute every day.
43. As an Assignee, I want a follow-up Alert if I haven't marked a dose Done within 30 minutes, so that one missed notification isn't the end of it.
44. As the person who set up a parent's medicine, I want an Alert when a dose is still not Done after 2 hours and is recorded as Missed, so that I can call and check.
45. As a Member, I want missed doses never to carry over, so that nobody is prompted to take yesterday's dose today.
46. As an Assignee, I want to optionally track **Stock** and get a reorder Alert when about 5 days' supply is left, so that medicines don't run out.
47. As an Assignee, I want a medicine with a **Course** (e.g. "for 10 days") to end on its own, so that finished treatments stop alerting.

### Alerts

48. As an Android user, I want Alerts on my phone on the exact minute, even when the app is closed and I have no internet, so that I can rely on them for medicines.
49. As a computer user, I want Alerts as browser notifications from the web app, so that I see them while working.
50. As a Member, I want only a Reminder's Assignee and creator to get its Alerts, so that the rest of the family isn't spammed.
51. As a Member, I want a Morning summary at 8 am of the Reminders I created or am assigned, with the time adjustable and the option to turn it off, so that I know my day at a glance.
52. As a Member, I want quiet hours (10 pm to 7 am by default) to hold Alerts until morning, except medicines and anything I deliberately timed in that window, so that nights stay calm.
53. As a traveller, I want Alerts to follow my local time, so that an 8 am medicine stays 8 am wherever I am.
54. As a person, I want to be asked for notification permission after I tap something, with a short explanation, so that I understand why it matters.
55. As a person, I want Calendy never to email me Alerts, so that my inbox stays clean.

### Views

56. As a Member, I want **Today** grouped into Needs attention, Later today, Coming up (next 7 days) and Done today, so that what's late is always at the top.
57. As a Member, I want each tile to show its status in words and colour (red: Important and late; amber: late; blue: due today; neutral: upcoming; grey: done), so that colour-blind people can read it too.
58. As a Member, I want a stripe on each tile in the colour of whoever created it, with "You → Dad" when it's for someone else, so that I know who added what and for whom.
59. As a Member, I want a **Calendar** with month and week layouts, where each Reminder is a compact chip (a creator-colour stripe and a status dot), so that I can see my month at a glance.
60. As a Member, I want to tap a day on the Calendar to see all its Reminders, so that I can look at any day in detail.
61. As a Member, I want medicines shown on the Calendar as one marker per day with a count, red on a day a dose was Missed, so that daily doses don't bury everything else.
62. As a Member, I want Overdue bills to stay on their own date on the Calendar while carried-over to-dos move to today, so that the Calendar tells the truth about lateness.
63. As a Member, I want a **List** of Needs attention, today, each coming day, and what was done in the last 7 days, without medicines, so that I can plan ahead.
64. As a Member, I want **My Stuff** to list my Items with their important dates and how many Documents each holds, so that I can find a bill or check a warranty in seconds.
65. As a Member of several Households, I want a filter on every view (All, one button per Household, and **Just mine**), so that I can see everything or focus on one home.
66. As a Member, I want the filter to stay the same when I switch views and to be remembered next time, so that I don't keep re-picking it.
67. As a Member viewing All, I want each tile to name its Household in words, so that I can tell homes apart without a third colour.
68. As a Member, I want new things to go into the Household picked in the filter (or the last one I used, when on All), and to be able to change that while adding, so that things land in the right place.
69. As a Member, I want weeks to start on Monday by default, changeable in settings, so that the Calendar matches how I think.

### Items and Documents

70. As a Member, I want to add an Item for anything I own or hold that has papers or dates (appliances, gadgets, vehicles, passport, driving licence, insurance policies, subscriptions), so that all of it lives in one place.
71. As a Member, I want to attach Documents (bill photos, warranty cards, PDFs) to an Item or Reminder, kept permanently and stored securely, so that the original bill is there when I need a warranty claim.
72. As a Member, I want an Item's Reminders and service history on the Item, so that I can see when the AC was last serviced and when its warranty ends.
73. As a Member, I want to take a photo or upload a file from anywhere in the app, so that adding a bill is never more than a tap away.
74. As an Android user, I want to share a bill from WhatsApp, Gallery or email straight into Calendy, so that I don't have to save and re-upload it.
75. As a Member, I want to open and download any Document later, so that I can show it to a shop or insurer.

### AI

76. As a person, I want to add my own AI key for Claude, ChatGPT or Gemini in settings, never shown again after saving, so that AI features work and my key stays safe.
77. As a person, I want to share my AI key with my Household, so that family members without a key (e.g. my parents) get AI features too.
78. As a key owner, I want sharing my key not to let me see other people's Private Documents, so that paying for AI doesn't break privacy.
79. As a Member, I want to upload a bill and get a **Suggestion** card showing the photo next to what the AI found (the Item, the warranty Reminder, the service Reminder), so that I can check it quickly.
80. As a Member, I want to untick or edit any line, then Approve to save only the ticked lines, or Dismiss the whole Suggestion, so that nothing wrong gets saved.
81. As a Member, I want undecided Suggestions to wait in **To review**, so that I can come back to them later.
82. As a Member, I want to choose which Household a Suggestion's things go into, so that my parents' bills land in "Parents".
83. As a Member, I want AI to read a prescription into medicine Reminders with times and a Course, so that I don't type out a doctor's handwriting.
84. As a Member, I want AI to read a service receipt into service history and the next service date, so that the Rolling repeat stays accurate.
85. As a Member, I want AI to read utility and credit-card bills into due-date Reminders with the amount, so that bills never slip.
86. As a Member, I want AI to read warranty cards and insurance policies into warranty and renewal Reminders, so that expiries never surprise me.
87. As a Member, I want AI to read bills in Hindi and other Indian languages, so that any bill works.
88. As a Member, I want to paste a link (a product page, an event page, a public notice) and have AI ask whether something should be set up, so that I can capture things from the web.
89. As a Member, I want to be asked for a screenshot or PDF when a link needs a login (e.g. an Amazon order), so that I know what to do instead.
90. As a person without an AI key, I want everything to work by hand, so that AI is a bonus, not a requirement.
91. As a person whose AI key fails (e.g. it has run out of credit), I want a clear message and the manual form, so that I'm never stuck.

### Privacy and data

92. As a person, I want to download all my data (Reminders, Items and Documents), so that I own my records.
93. As a person, I want to delete my account, with my Private things and their Documents permanently deleted and my Shared things left with the Household, so that leaving is clean without wiping the family's records.
94. As a person, I want to stay signed in on my phone and my computer at the same time, so that I can use both.

### Platforms

95. As an Android user, I want to install Calendy from the Google Play Store, so that it's a real app on my phone.
96. As an iPhone user, I want to use the web app in my browser for now, so that I'm included even before there's an iPhone app.
97. As a person, I want the web app to work well on any screen size, so that it's usable on a laptop or a phone browser.

### Search

98. As a Member, I want a search button at the top of every view, so that I can find anything without remembering where it lives.
99. As a Member, I want to find a Document by the words on it (a brand, a shop name, a policy number) when AI has read it, so that I can find the AC bill in seconds at warranty time.
100. As a Member, I want results grouped into Reminders, Items and Documents, showing only what I'm allowed to see, so that results are easy to scan and never leak Private things.
101. As a Member, I want search to follow my Household filter, with one tap to search all my Households, so that I can narrow down or look everywhere.

## Implementation Decisions

### Architecture (ADR 0003)

- **One repository, three TypeScript parts:** the web app (Next.js on Vercel), the Android app (React Native with Expo, on Google Play), and a shared **Reminder rules** package used by both apps and by the server.
- **Supabase (Mumbai region)** is the single backend: Postgres, sign-in (Google, and email link sent through Resend), Document storage, and Edge Functions run by Supabase Cron every minute.
- Both apps read and write data directly through Supabase, under row-level security. Work that needs secrets (AI calls, link fetching, AI key storage, invites, account export and deletion) goes through server endpoints.
- Supabase stays on the free plan while building and moves to Pro before anyone relies on it for medicines (D-080).

### Modules

Each module hides a lot behind a small interface.

1. **Reminder rules** (shared, pure, no I/O). Given a Reminder, its history, the current time and the person's time zone, it answers:
   - its status: the state (Upcoming, Today, Overdue, Carried over, Missed, Passed, Done), the colour tone, the group (Needs attention, Later today, Coming up, Done) and the words ("Overdue 3 days")
   - the date it's shown on (carried-over to-dos show on today; Overdue ones stay on their date)
   - the next occurrence for Fixed and Rolling repeats, including Course ends
   - which Alerts are due, at what moment, and to whom (the Assignee and the creator), applying quiet hours, the Morning summary, the medicine follow-up at 30 minutes and Missed at 2 hours, and Stock reorder Alerts
   - Category defaults (D-040): default Alerts, what happens when not done, and the Important flag

   The core status rule, trimmed from the views prototype (`https://claude.ai/artifact/36URDjkGXJMh78TFDzWPVs`):

   ```ts
   // From the Calendy Views prototype (D-028, D-030, D-031, D-047)
   const WHEN_NOT_DONE = { Bill: "overdue", Servicing: "overdue", Warranty: "overdue", Renewal: "overdue",
                           Appointment: "pass", Chore: "carry", "To-do": "carry", Medicine: "missed" };
   function statusOf(r, today) {
     if (r.done) return { tone: "done", group: "done" };
     const daysLate = daysBetween(r.date, today);
     const rule = WHEN_NOT_DONE[r.category];
     const late = r.important ? "red" : "amber";
     if (daysLate > 0 && rule === "carry")   return { tone: late, group: "needs", text: `Carried over ${daysLate} days`, shownOn: today };
     if (daysLate > 0 && rule === "overdue") return { tone: late, group: "needs", text: `Overdue ${daysLate} days` };
     if (daysLate > 0)                       return { tone: "done", group: "passed", text: "Passed" };
     if (daysLate === 0)                     return { tone: "blue", group: "today" };
     return { tone: "neutral", group: "upcoming" };
   }
   // Medicine: Missed (red) once 2 hours pass without Done; never carried over.
   // A repeating carry-over Reminder becomes Missed when its next occurrence is due.
   ```

2. **Data and access.** The entities (fields named in plain words):
   - **Person**: Username, display name, colour, time zone, settings (week start, quiet hours, Morning summary time), whether they're the Admin.
   - **Household**: name, creator (unique: each person creates at most one).
   - **Membership**: person, Household, joined date. A person can have many.
   - **Label**: viewer, Member, label text.
   - **Calendy invite**: link token (stored hashed), created by the Admin, expiry (7 days), used or revoked.
   - **Household request**: Household, invited person, status (pending, accepted, declined).
   - **Category**: built-in or custom, defaults (Alerts, when not done, Important). Custom Categories belong to a Household.
   - **Reminder**: Household, creator, Assignee, Private flag, title, notes, Category, Important, date and optional time, Repeat (none, Fixed rule, Rolling interval), an optional override of what happens when it isn't done, Alert offsets, optional Item, and for medicines: dose, times, Course end, Stock and doses per day.
   - **Occurrence history**: Reminder, due moment, outcome (Done, Skipped, Missed), when, by whom.
   - **Item**: Household, creator, Private flag, name, kind, details (brand, purchase date, warranty end, policy number and the like).
   - **Document**: Household, the Item or Reminder it belongs to, uploader, stored file, type, upload date, and the text AI read from it (when a Suggestion was made), used by search.
   - **Suggestion**: Household, creator, source (a Document or a link), status (To review, Approved, Dismissed), proposed lines, the AI provider used.
   - **AI key**: owner, provider, the encrypted key, and whether it's shared with a Household.
   - **Device**: person, platform (Android or web), push address.
   - **Alert log**: Reminder occurrence, recipient, kind. Unique, so no Alert is ever sent twice.

   **Visibility rule**, enforced by the database for every read and write: a person can see a Reminder or Item if they're a Member of its Household **and** either it's not Private, **or** they created it, **or** they're its Assignee. Documents follow what they're attached to. Only the Household's creator can remove Members. Only the Admin can create Calendy invites.

3. **Alert scheduling and delivery.**
   - **Android phone:** the app schedules its owner's time-based Alerts locally with exact alarms, for the next several days. It refreshes them on app open, daily, and whenever a silent sync message arrives. Notifications carry Done, Snooze and Skip actions.
   - **Server dispatcher (every minute):** uses the Reminder rules to find Alerts it owns: everything for web-app browsers, plus Alerts that depend on what happened, such as Missed medicine Alerts to the creator and follow-ups after an Overdue day. It sends Web Push to browsers and Firebase Cloud Messaging to Android, records each Alert in the Alert log, and sends sync messages when Reminders change.
   - No email is ever sent for Alerts (D-074).

4. **AI Suggestions.**
   - **Provider adapter:** one interface over Claude, ChatGPT and Gemini, through the Vercel AI SDK. The user picks the provider in settings.
   - **Document reader:** turns a Document (image or PDF) into a structured Suggestion: a proposed Item and Reminders, with dates, amounts, Course, and a confidence for each line. It's tuned on six kinds: purchase bills, warranty cards, service receipts, utility and credit-card bills, prescriptions and insurance policies. It handles Indian formats (₹, day-month-year dates, GST invoices) and Indian languages.
   - **Link reader:** fetches public pages only. When a page needs a login or can't be read, it asks for a screenshot or PDF instead.
   - **Approval:** creates exactly the ticked lines, as edited, in the chosen Household, and nothing else.
   - **Failure:** when there's no AI key, or the provider refuses (no credit, bad key), the user sees a clear message and the manual form.

5. **AI key vault.** Encrypts keys with AES-256-GCM using a server secret kept outside the database. It decrypts only on the server, for the duration of one AI request. A key is never returned to any app or written to logs (ADR 0002). A key can be shared with one of its owner's Households.

6. **Invites and Households.** Admin invite links (create, copy, revoke, single use, 7-day expiry). First sign-in: create a Household or accept a request. Requests by Username or email address, accepted in the app. Leaving and removing Members, with the D-061 rules. "Move to…" between Households.

7. **Views** (web and Android, same behaviour):
   - **Today, Calendar, List, My Stuff**, laid out as tested in the mockups:
     - Tiles (design C, D-060): grouped by urgency, a stripe in the creator's colour, the status in a coloured pill with words, and "You → Dad" when it's for someone else. The Household name appears in words when the filter is on All.
     - Calendar: month and week layouts, compact chips, one medicine marker per day, and tap a day to see its details.
     - The Household filter (All, each Household, Just mine) is shared across views and remembered.
   - Person colours are chosen in the profile. When two people in someone's view have the same colour, that viewer's screen adjusts one of them (D-049).

8. **Account data.** Export everything as a download. Delete an account following D-052.

9. **Search** (D-086). Postgres full-text search with partial-word matching over Reminder titles and notes, Item names and details, and Document file names and AI-read text. It runs under the visibility rule, so it can never return what the person can't see. Results are grouped by kind and follow the Household filter, with a one-tap switch to all Households.

### Design

- Tile and colour decisions are final (D-047, D-060, D-064). Mockups: tiles `https://claude.ai/artifact/23FGDYAMaTFHDne7zPUsVC`, views `https://claude.ai/artifact/36URDjkGXJMh78TFDzWPVs`.
- The web app's overall look must be distinctive and hand-crafted, not generic AI design. The homepage and sign-in screens follow the owner's reference screenshots, which haven't arrived yet (D-077, D-084).
- The screens are in English. Indian formats (₹, day-month-year dates) are the default, and any time zone and currency is supported.

## Testing Decisions

- **A good test checks behaviour someone can observe, not how the code is arranged.** It feeds in a situation and checks the outcome a person would see ("the electricity bill shows Overdue 3 days, in red"), so tests survive refactoring.
- **Five areas are tested (D-078):**
  1. **Reminder rules:** table-driven cases with a fixed "now". Examples: Rolling vs Fixed repeats with late completion; carry over across days and month ends; a repeating to-do replaced by its next occurrence; medicine Missed at exactly 2 hours; quiet hours and medicine exceptions; time-zone changes while travelling; Courses ending; Stock reorder thresholds; every Category default.
  2. **Who can see what:** against a local Supabase, acting as different people (owner, partner, parent, an outsider). Covers Private vs Shared, Assignee access, several Households, leaving and removal, Admin-only invites, the AI key's owner not seeing others' Private Documents, and search never returning anything the person can't see.
  3. **Alert sender:** a fake clock with fake push senders. The right recipients (the Assignee and the creator only), the right minute, exactly once (the Alert log), quiet hours, Morning summary contents, sync messages after changes, and no email ever.
  4. **AI Suggestions:** recorded provider responses for each of the six Document kinds and for link cases, so tests make no live AI calls and cost nothing. Covers turning the response into a Suggestion; Approve creating exactly the ticked and edited lines; Dismiss; the login-only link path; and a failing key.
  5. **Complete journeys:** a few, in a real browser for the web app and on an Android emulator for the Android app. Sign in, create a Household, add and complete a Reminder, filter views, upload a bill and approve the Suggestion.
- **Prior art:** the repository has no code yet. The two prototypes' example data and rules are the first test cases for the Reminder rules.

## Out of Scope

- **An iPhone app**: later; iPhone users use the web app for now (D-082).
- **Android home-screen widgets**: after the main build (D-076).
- **An installable website (PWA)**: rejected (D-075).
- **Emailed Alerts, WhatsApp and SMS**: Alerts are notifications only (D-074). Sign-in link emails are the one exception (D-085).
- **A personal forwarding email address for bills**: later (D-051).
- **Screens in Hindi or other languages**: English first, though AI reads any language (D-053).
- **Public sign-up and payments**: invite-only for now; choose the final name before any public launch (D-027).
- **Editing while offline on Android**: in v1, the Android app shows the latest data and fires Alerts offline, but changes need a connection.

## Further Notes

- **Source of truth:** `docs/DECISIONS.md` for every decision and why, `GLOSSARY.md` for names, `docs/adr/` for the hard-to-reverse choices (Households from day one, AI key storage, technology).
- **Waiting on the owner:** reference screenshots for the homepage and sign-in screens (D-077).
- **Before Google Play:** a Google Play developer account in the owner's name, the exact-alarm permission declaration, and a data-safety form covering health information.
- **Before family use:** Supabase Pro, for backups and no pausing (D-080).
- **Before any public launch:** a final product name, since "Calendy" is one letter from Calendly (D-027), and a review against India's DPDP Act.
- **Defaults chosen in this PRD without a separate question** (tell me to change any):
  - Custom Categories belong to a Household and are shared by its Members.
  - Editing a repeating Reminder offers "this one" or "this and all future ones".
  - Snooze offers 15 minutes, 1 hour, or tomorrow morning.
  - Items can be Private, like Reminders.
  - The Admin has a simple page listing invites (create, copy, revoke).
  - The Android app works offline for viewing and Alerts; changes need a connection.
