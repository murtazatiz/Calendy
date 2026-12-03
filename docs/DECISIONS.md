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
- **D-085 · 2026-11-29** · Sign-in link emails are the one exception to "no emails" (D-074). Calendy sends no other email.
- **D-087 · 2026-11-29 · Claude's choice while building #2** · The sign-in email carries both a 6-digit code and a "Sign in to Calendy" button. The code works in either app, even when the email was opened on another device. The button signs in to the web app in the browser where it's tapped. The Android app signs in with the code. Codes and buttons work once and expire after 15 minutes. (The owner can change any of this.)
- **D-026 · 2026-11-28** · The first users are in India. Calendy is tuned for India first (₹, day-month-year dates, Indian bill formats such as GST invoices) but handles any time zone and currency from the start. Alerts follow the user's local time: an 8 am medicine stays 8 am when they travel.
- **D-027 · 2026-11-28** · "Calendy" is a working name. The final name is chosen before any public launch, because it is one letter away from Calendly, an established scheduling company.
- **D-034 · 2026-11-29** · The owner is Calendy's only **Admin**. Only the Admin can invite someone to start a new Household. `Superseded by D-044` (the Admin stays the only Admin).
- **D-044 · 2026-11-29** · Only the Admin can invite people onto Calendy. Once someone has an account, any Member can add them to their Household.
- **D-083 · 2026-11-29** · An invite to Calendy is a link the Admin shares however they like (e.g. WhatsApp). Each link works once and expires after 7 days.
- **D-103 · 2026-12-01 · Claude's choices while building #4** · How invite links work (the owner can change any of this):
  - The owner's account (@murtaza, the first on Calendy) is the Admin. An Admin page, shown only to the Admin, creates a link, copies it or opens WhatsApp with a ready message, lists the links the Admin made (waiting, used by whom, expired, cancelled) and cancels one.
  - Opening a link remembers it in the browser while the person signs in; the link is used up when they set up their account. People who had accounts before invites existed keep them.
  - Signing in without an invite shows "Calendy is invite-only for now" and sets nothing up. The sign-in service still notes the email address it sent a code to; no Calendy account or data is made.
  - Until Calendy has its own email sender (D-091) and Google publishes the app (D-095), a new tester on the live site needs both an invite link and their Google account on Google's Test users list.
  - The Android app gets invite links when it catches up (D-102).
- **D-045 · 2026-11-29** · Each person picks a unique **Username** at sign-up (e.g. @murtaza). Members add people to their Household by Username or email, and the person must accept before they join, so nobody gets Alerts they didn't agree to.
- **D-052 · 2026-11-29** · Anyone can download all their data: Reminders, Items and Documents. Anyone can delete their account: their Private things, including their Documents, are permanently deleted; things they Shared with a Household, including those Documents, stay with the Household, so the family's AC records survive. Reason: India's DPDP Act, and medicines are health information.
- **D-053 · 2026-11-29** · The first version's screens are in English. AI reads Documents in any language, such as a Hindi electricity bill.

### Platform

- **D-009 · 2026-11-28** · Calendy is a website. No native phone apps for now. (Installability: see D-016.) `Superseded by D-075`
- **D-016 · 2026-11-28** · The website can be installed to the phone's home screen, so Alerts arrive as phone notifications even when it's closed. Every Alert also goes by email as a backup. WhatsApp and SMS come later (they cost per message and need business registration). `Superseded by D-074 and D-075`
- **D-075 · 2026-11-29 · owner's decision** · Calendy is two apps: a **web app** and a **native Android app** published on the Google Play Store. It is not an installable website (no PWA). (See D-081 and D-082.)
- **D-074 · 2026-11-29 · owner's decision** · Alerts are never emailed. They arrive only as notifications: on the phone through the Android app, and on a computer through the web app in the browser. (Sign-in links: see D-085.)
- **D-107 · 2026-12-01 · Claude's choices while building #13** · How computer Alerts work (the owner can change any of this):
  - Alerts without a set time go off at 9 am local time; "an hour before" needs a time. An Overdue Reminder gets one follow-up at 9 am the next day (D-020).
  - Today offers "Turn on Alerts" with a one-line reason, and asks the browser only after that tap. It doesn't nag people who already blocked notifications; Settings explains how to allow them. "Not now" hides the offer on that computer.
  - Snooze offers 15 minutes, 1 hour or tomorrow morning (8 am, the Morning summary's time). A notification's own buttons are Done and Snooze 1 hour.
  - Notifications need a small background script in the browser (a service worker). It only shows Alerts; Calendy is still not an installable website (D-075).
- **D-076 · 2026-11-29 · owner's decision** · Android home-screen widgets come after the main build is complete.
- **D-077 · 2026-11-29 · owner's decision** · The web app must look distinctive and hand-crafted, not like generic AI-generated design. The owner will provide reference screenshots for the homepage and the sign-in screens.
- **D-081 · 2026-11-29** · The Android app is built with React Native and Expo: real native screens, in the same language as the web app, sharing the Reminder rules so the two apps can never disagree. The widget (D-076) may use a small piece of native Android code. Alerts are scheduled on the phone itself, so they fire on the minute even without internet.
- **D-082 · 2026-11-29** · For now, iPhone users use the web app in their browser and get notifications only on a computer. An iPhone app comes later and reuses most of the Android app.
- **D-084 · 2026-11-29** · A public homepage, shown before sign-in, presents Calendy, offers Sign in, and tells anyone without an invite that Calendy is invite-only for now. Its look comes from the owner's reference screenshots (D-077).
- **D-088 · 2026-11-30 · owner's design** · Calendy's look comes from the owner's Framer design (https://sleepy-ability-897865.framer.app/). Headings are in Newsreader and everything else in DM Sans, in forest green on warm cream, with sage panels, soft status pills and muted person colours. It applies to the homepage, sign-in and both apps, through the shared design colours in `packages/core`. The homepage uses the Framer page's words and its two photos (the drawer of bills and the GST invoice), kept on Calendy's own server. A matching evening palette serves dark mode.
- **D-089 · 2026-11-30 · owner's choice** · The homepage borrows the liveliness of a jiro.build template the owner liked, rebuilt in Calendy's own code:
  - letters rise into place, words fade in, and button and link labels roll over on hover
  - cards slide in, a strip of everyday things scrolls past, and sections rise into view
  - small live demos: Today with Household filters and working notification buttons; the template's AI chat card turned into a bill-reading Suggestion with a Claude / ChatGPT / Gemini switcher; Household tabs; My Stuff search; and Alert switches

  None of the template's own content, logos, fonts or video is used (all of it is hosted on jiro's servers). Motion switches off for people who ask their device for less motion.
- **D-090 · 2026-11-30 · owner's decision** · The homepage's Families heading reads "Two homes, two Households.", matching its card and D-062 (people can belong to several Households). The rest of the homepage keeps the owner's Framer wording.
- **D-091 · 2026-11-30 · owner's decision** · Testers sign in with Google. Supabase's free email only sends sign-in codes to the project owner, and emailing everyone else needs Calendy's own web address (domain) and email sender, so email codes for testers wait until there is a domain. The owner can still sign in by email.
- **D-092 · 2026-11-30 · owner's decision** · Calendy goes online (#3) before the invite-only gate (#4) is built. The owner shares the link only with people they trust, and the invite links are built next.
- **D-093 · 2026-11-30 · owner's approval** · The owner approved the homepage and sign-in design (#29).
- **D-094 · 2026-11-30** · Calendy's web app is live at https://calendy-eight.vercel.app, on Vercel's free plan. The Vercel project "calendy" is linked to the GitHub repository, so every push to the default branch republishes it. Its database is the owner's Supabase project "Calendy" (Mumbai, free plan). Sign-ins return to the live address. Keys for both services are stored as network secrets on the owner's cloud environment, never in the repository.
- **D-095 · 2026-11-30 · owner's setup** · Google sign-in on the live site runs in Google's "Testing" mode: only Google accounts on its Test users list (up to 100) can sign in, which serves as the invite list until #4. The owner adds testers in Google Auth Platform → Audience → Test users. Publishing it for everyone needs a privacy policy page and branding first. Until Calendy has its own domain, Google's sign-in page names the Supabase address instead of "Calendy". The owner signed in this way on the live site on 2026-11-30: Google, then the welcome screen, then Today.
- **D-096 · 2026-11-30** · On Supabase's free plan without our own email sender, the live site's sign-in email uses Supabase's standard design, which has a link but no code (new free projects can't change email templates since June 2026). The sign-in screen tells people to type the code or open the link. The custom code-and-button email (D-087) returns once Calendy has a domain and an email sender.
- **D-097 · 2026-11-30 · owner's decision** · Build order changes: Households and Reminders (#5, #6, #7) come before the invite links (#4). Google's Test users list already keeps Calendy private (D-095), and testers need something to try. The web app gets them first, for testers; the Android app follows before its test build.
- **D-102 · 2026-11-30 · owner's decision** · The whole web app comes first: the web part of every remaining task is built, in issue order, before any more Android work. Then the Android app catches up on everything, followed by its test build (#3) and the Play Store release (#30). This replaces D-097's plan to bring Households and Reminders to Android straight away. Issues stay open until both apps have them. Status of all 101 user stories on 2026-11-30: https://claude.ai/artifact/BS9TcQtbuPEYA7WxmDodVv
- **D-101 · 2026-11-30 · owner's choice** · Calendy's logo is **Month**: a calendar page whose last block of days is one bold tick, as if the days ahead are already taken care of. It sits beside the word "Calendy" in Newsreader, and it is the browser tab icon, the website header, the Android app icon and the splash screen, with a one-colour version for notifications. The mark has no letters, so it survives a rename (D-027). The owner first saw three other directions (Fold, a sheet of paper folded into a house; Ribbon; Notebook) and asked for a calendar grid with a tick instead, then picked Month over a classic ringed calendar and a tick breaking out of the page. Options compared: https://claude.ai/artifact/LtGBci8Q3AHHrSfWEHeNLQ (First written down as D-095, a number already taken by the Google sign-in setup.)

### Households and people

- **D-018 · 2026-11-28** · **Households** are built in from day one, so family members can share. Each Item and Reminder is either **Shared** with the Household or **Private**, and each Reminder can be assigned to a Member, who gets its Alerts. See `docs/adr/0001-households-from-day-one.md`.
- **D-032 · 2026-11-29** · A Reminder has one **Assignee** plus any number of **Watchers**, who also get its Alerts (e.g. both partners get "AC service due"). Owner's addition: people are picked by their user ID, and anyone who has the app installed on their phone gets the Alert as a phone notification (by email otherwise, per D-016). `Superseded by D-056` (picking people by user ID and phone notifications still apply).
- **D-056 · 2026-11-29 · owner's decision** · There are no Watchers. A Reminder's Alerts go only to its **Assignee** and the person who created it. That includes the Missed-medicine Alert (D-031) and the Morning summary (D-041): each person's summary lists only the Reminders they created or are assigned.
- **D-033 · 2026-11-29 · owner's addition** · An **Inner Circle** setting lets a user add other people who are already on Calendy, so they can be assigned Reminders and get Alerts. (How the Inner Circle relates to Households: round 4, Q1.) `Superseded by D-043`
- **D-043 · 2026-11-29 · owner's decision** · There is no separate Inner Circle: it is the same thing as a Household, and the name is **Household**. Each Member can be given a relation (e.g. Father, Sister) or a nickname. (Who sets it and who sees it: see D-058.)
- **D-058 · 2026-11-29** · **Labels** are optional. Each person can set their own Label (a relation or nickname) for any other Member, and only they see it; without one, they see the Member's name. Initial badges use the viewer's Label (e.g. "D" for Dad).
- **D-035 · 2026-11-29** · One person can belong to several Households (e.g. their own and their parents' in another city). Today shows all of them together, labelled by Household. `Superseded by D-055`
- **D-055 · 2026-11-29 · owner's decision** · Each person belongs to only one Household (owner's words: "only one household can exist"; that this means one per person, not one for the whole of Calendy, is being confirmed in round 6, Q1). Everything anyone in it creates is visible to every Member unless the creator makes it Private. The owner turned down using separate Households for separate groups of people. `Superseded by D-062` (the visibility rule still applies).
- **D-062 · 2026-11-29 · owner's decision** · Each person can **create** one Household, and can be a **Member** of several: their own plus other people's (e.g. you create "Home" and are also a Member of "Parents", which your father created). Within each Household, everything anyone creates is visible to every Member unless it's Private.
- **D-059 · 2026-11-29** · Anyone on Calendy can create a Household (one each, D-062) and add people to it. The Admin's control is over who joins Calendy at all.
- **D-066 · 2026-11-29** · Joining a Household moves nothing: the person keeps their own Household and everything in it. Any Item or Reminder can be moved ("Move to…") to another Household its creator belongs to. (Replaces the round 6 Q2 answer, which assumed people could only be in one Household.)
- **D-071 · 2026-11-29** · At first sign-in, a new person either creates their Household or accepts an invite to someone else's. No empty Household is created automatically.
- **D-099 · 2026-11-30 · Claude's choice while building #5–#7** · How Households and Reminders work in the first build (the owner can change any of this):
  - After the welcome screen comes a Household step: create one (named "Home" unless changed) or answer the requests waiting there. Today opens only once the person belongs to a Household (D-071).
  - "Ask to join" says plainly when no one on Calendy has that Username or email, so a typo is caught. The trade-off: a Member can tell whether an email address is on Calendy.
  - Only a Reminder's creator can make it Private or Shared again. Any Member can change everything else on a Shared Reminder (D-036), and the database records who marked it Done and when, using its own clock (D-020).
  - New Reminders go into the Household used last on that device (D-070), until the Household filter (D-067) is built.
  - Leaving a Household, removing Members and renaming a Household come in later tasks.
- **D-061 · 2026-11-29** · When someone leaves a Household, the Shared things they created stay with it. Their Private things in it are deleted, after a warning and a chance to download them.
- **D-036 · 2026-11-29** · New Items and Reminders are Shared by default, and any can be made Private. **Private** means visible to its creator and its Assignee (see D-057). All Members can view and edit Shared things. Only the person who created a Household can remove its Members.
- **D-046 · 2026-11-29** · **Private** means visible only to the people involved: its creator, its Assignee and its Watchers. `Superseded by D-057` (Watchers were dropped in D-056).
- **D-057 · 2026-11-29 · owner's decision** · **Private** means visible only to its creator and its Assignee, and to no one else. Private Reminders can be assigned like any other.
- **D-037 · 2026-11-29 · owner's addition** · Each tile shows by colour who created it, alongside the status colour from D-029 on the same tile. The owner's idea is to give each colour its own part of the tile. (Layout: see D-048.)
- **D-048 · 2026-11-29** · Proposed tile layout: a thick stripe down the left edge shows the status colour (D-047), and a small coloured circle with initials shows who created it; when the Reminder is for someone else it shows both, e.g. "M → D". A clickable mockup compares this with the owner's half-and-half tile and a third option, grouping by urgency, before the final choice (round 5, Q5). Mockup: https://claude.ai/artifact/23FGDYAMaTFHDne7zPUsVC `Superseded by D-060`
- **D-060 · 2026-11-29 · owner's choice after the mockup** · Tile design C, grouped by urgency. Late Reminders sit in a **Needs attention** group at the top, followed by Later today, Coming up and Done. A stripe down each tile's left edge is the colour of the person who created it; the status is written in a pill with its status colour (D-047); and the tile says who it's for when that's someone else (e.g. "You → Dad"). Mockup: https://claude.ai/artifact/23FGDYAMaTFHDne7zPUsVC (Which views use the grouping: round 6, Q4.)
- **D-049 · 2026-11-29** · Each person picks their own colour in their profile. If two people in someone's view have the same colour, Calendy adjusts one of them on that viewer's screen only.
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
- **D-029 · 2026-11-29 · owner's addition** · Reminders are colour-coded so that something important that's delayed is obvious at a glance. (What counts as important, and the colours: see D-047.)
- **D-047 · 2026-11-29** · Each Reminder has an **Important** flag, on by default for Medicine, Bill, Renewal and Warranty, and switchable for any Reminder. Status colours, always paired with words (e.g. "Overdue 3 days") because colour alone fails colour-blind people:

  | Colour | Meaning |
  |---|---|
  | Red | Important and late (an Overdue bill, a Missed medicine) |
  | Amber | Late but not Important (a to-do carried over 3 days) |
  | Blue | Due today |
  | Neutral | Upcoming |
  | Grey with a tick | Done |
- **D-030 · 2026-11-29** · A repeating Reminder that carries over does so only until its next occurrence is due. The old one is then recorded as **Missed**, and only the new one shows (e.g. a daily "Water plants" missed on Monday shows once on Tuesday). Overdue Reminders such as unpaid bills always stay visible, even when the next one is due.
- **D-104 · 2026-12-01 · Claude's choices while building #9** · How repeats behave (the owner can change any of this):
  - Today shows a repeating Reminder's current occurrence only. Its next one appears once the current one is Done or Skipped, so daily things don't fill Coming up. Unpaid bills are the exception: every unpaid one stays (D-030).
  - Editing a repeat asks "just this one, or this and all future ones?". "Just this one" turns that day into its own one-off Reminder and moves the repeat on; a new date for "all future ones" restarts the repeat from that date. Changing how it repeats always applies to all future ones.
  - A Skipped or Done Rolling repeat counts from the day it was done or skipped.
  - Missed occurrences show in the history straight away and are saved the next time anyone acts on that Reminder. The history shows the last 8 occurrences and "Done 27 of 30 in the last 30 days".
  - Undoing a Done puts that occurrence back. Delete removes the Reminder with all its repeats and history.
- **D-031 · 2026-11-29** · Medicines never carry over, because taking yesterday's dose today could be dangerous. The Alert goes off at the time. If the dose isn't marked Done within 30 minutes there's a follow-up Alert, and after 2 hours it's recorded as Missed and, if set up, an Alert goes to a chosen person (e.g. the owner, for their father's medicines). Changed by D-056: that Alert goes to the Reminder's creator.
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
- **D-118 · 2026-12-02 · Claude's choices while building #26** · How custom Categories and per-Reminder changes work (the owner can change any of this):
  - Custom Categories belong to a Household and are managed under "Your own Categories" on the Household page. Any Member can add, change or remove one, and every Member sees it. Each has a name (up to 40 letters, not the name of another Category), its Alerts (up to 5, chosen from 30, 14, 7, 3 and 1 days before, 1 hour before and on the day), what happens if it isn't done (Carries over, Stays Overdue or Passes), and whether its Reminders are Important.
  - In the Reminder form, custom Categories sit after the built-in ones. Changing a Category's Alerts or rule changes them for all its Reminders, except any Reminder that has its own.
  - Any Reminder except a medicine has an "Alerts and if it isn't done" section, folded away, that shows what it follows ("3 days before and on the day · Stays Overdue · as for Bill"). Changing it there changes only that Reminder, and "Use Bill's Alerts and rule again" undoes that. Medicines keep their safety rules (D-031).
  - Removing a Category that's in use says how many Reminders use it, Private ones included, and asks which Category they should move to (a built-in one other than Medicine, or another custom one). It moves them all, then removes the Category.
  - Underneath, a Reminder in a custom Category is stored as a To-do, so an app that doesn't know about custom Categories yet (the Android app, until it catches up) still shows it sensibly.

- **D-041 · 2026-11-29** · A **Morning summary** Alert at 8 am lists the day's Reminders. Quiet hours run from 10 pm to 7 am: Alerts wait until morning, except medicines and anything the user deliberately set for a time in that window. Both times are adjustable, and both can be turned off.
- **D-108 · 2026-12-01 · Claude's choices while building #15** · The Morning summary lists what the person created or was given that's due today or late, late things first, in one line ("2 for today, 1 needs attention: …"); on a day with nothing, no summary is sent. During quiet hours, an Alert waits until they end; a medicine, or the on-the-day Alert of something the person timed inside quiet hours, goes through at its time, while that Reminder's earlier Alerts (days before) still wait. Both settings live in Settings under "When Alerts arrive". (The owner can change any of this.)
- **D-042 · 2026-11-29** · Medicines can optionally track **Stock**: the user enters how many doses they have, each dose marked Done counts one down, and a reorder Alert goes off when about 5 days' supply is left. A medicine can have a **Course** (e.g. "for 10 days", often read from a prescription), after which its Reminder ends.
- **D-109 · 2026-12-01 · Claude's choices while building #16 and #17** · How medicines work (the owner can change any of this):
  - A medicine is one Reminder with a dose ("1 tablet, 5 mg") and up to 6 times a day; each dose shows and ticks off on its own. It repeats daily from its start date.
  - The Alert at the dose time and the 30-minute follow-up go to whoever takes it (the Assignee); the Missed Alert at 2 hours goes to them and to whoever set it up. This reads D-056 together with D-031: the person who set up Dad's tablet hears when he misses it, but not every time it's due.
  - A medicine added part-way through a day starts with the doses still to come, so earlier ones that day aren't Missed.
  - Stock is "doses left": each dose marked Done counts one down (Skipped or Missed don't). The reorder Alert goes to both people once per refill, when about 5 days are left. A Course is "for N days", after which the medicine stops by itself.
  - The Calendar shows one small marker a day with the number of doses, red when one was Missed; the day's details list each medicine. The List leaves medicines out (D-069).

### Views

- **D-004 · 2026-11-28 · brief** · The app has several built-in views of the same entries.
- **D-019 · 2026-11-28** · The first version has four views: **Today** (what's due now, plus anything overdue), **Calendar** (month and week grids), **List** (everything upcoming, filterable by category) and **My Stuff** (Items with their warranty status and bills).
- **D-063 · 2026-11-29** · Today shows everyone's Reminders, with a one-tap **Just mine** filter (only what the person created or is assigned). The app remembers the choice.
- **D-064 · 2026-11-29** · Today and List use the grouped tiles (D-060). Calendar shows each Reminder as a compact chip: a stripe in the creator's colour and a dot in its status colour. My Stuff has its own layout for Items. Mockup of all four views: https://claude.ai/artifact/36URDjkGXJMh78TFDzWPVs
- **D-065 · 2026-11-29 · owner's addition** · Every view can be filtered by Household. **All** shows everything from every Household the person belongs to; picking one Household shows only that Household's things. The owner's example: Calendar on All marks everything, and choosing Household 1 shows only Household 1's items. (Details: see D-067.)
- **D-067 · 2026-11-29** · The Household filter sits at the top of every view: **All**, one button per Household the person belongs to, and **Just mine**. It stays the same when switching views and is remembered for next time.
- **D-068 · 2026-11-29** · On All, each tile names its Household in words (e.g. "Parents · Medicine"), never as a colour, because colour already means status and who added it. The label disappears when a single Household is picked.
- **D-069 · 2026-11-29** · On the Calendar, Medicine Reminders appear as one marker per day with a count, which turns red on a day a dose was Missed, instead of a chip per dose. The List leaves Medicine Reminders out; they appear in Today and on the Calendar.
- **D-070 · 2026-11-29** · New Items and Reminders go into the Household picked in the filter; on All, the one used last. It can be changed while adding, including in a Suggestion.
- **D-086 · 2026-11-29 · owner's decision** · Calendy has search, from a search button at the top of every view in both apps. It finds Reminders (title and notes), Items (name and details) and Documents (file name, plus the text AI read from them when it made a Suggestion). Results are grouped into Reminders, Items and Documents, obey the visibility rule, and follow the Household filter, with one tap to search all Households. (The owner asked for search; Claude chose these details, which the owner can change.)
- **D-117 · 2026-12-02 · Claude's choices while building #25** · How search works (the owner can change any of this):
  - A magnifying-glass button sits at the top of every screen, next to the camera; on a keyboard, "/" opens it. Results appear as you type.
  - Words match from their start, so "daik" finds Daikin, in any language (Hindi works). Every word typed has to match. Reminders are found by title, notes and Category; Items by name, kind, brand, model, number and notes; Documents by file name and the words AI read from them, shown with the matching words highlighted. Documents still waiting in To review aren't searched.
  - Results are grouped into Reminders, Items and Documents, up to 20 of each, best matches first. A Reminder opens on its own page (new: each Reminder now has a link of its own), an Item opens its page, and a Document opens the Item or Reminder it's filed with.
  - Search follows the Household filter and Just mine, saying so ("Searching Home"), with "Search all Households" one tap away. The database runs each search as the person, so it can never find another Member's Private things or anything from a Household they aren't in.
- **D-072 · 2026-11-29** · Weeks start on Monday (changeable in settings). Today includes a "Coming up · next 7 days" group. The List ends with what was done in the last 7 days.
- **D-105 · 2026-12-01 · Claude's choices while building #10 to #12** · How the views work (the owner can change any of this):
  - The top of the app has Today, Calendar, List and Household (My Stuff joins when Items exist). Tapping your initial opens Settings, which holds "Weeks start on" for now and will gather the other settings as they're built.
  - The Household buttons only appear for people in more than one Household; Just mine is always there, with "Show everything" to clear the filter. The filter is remembered on each device.
  - The Calendar shows up to two chips a day with "+N more" and a day's details underneath, with "Add on this day". Repeating Reminders show all their coming dates. Things Done in the last week show on their dates; older history stays on each Reminder.
  - The List puts things with no date in an "Anytime" group after today, like Today does (D-098), and labels coming days "Tomorrow · Tue 1 Dec", "Thu 3 Dec" and so on.
  - When two people in view chose the same colour, the viewer's own colour stays and the other person's moves to a colour nobody in view uses (D-049).
- **D-098 · 2026-11-30 · Claude's choice while building #5–#7** · Today's groups, top to bottom: **Needs attention**, Later today, **Anytime** (to-dos with no date), Coming up · next 7 days, **Further ahead** (folded away until tapped, so something added for next month doesn't seem to vanish before the List view exists), and Done today. Within Needs attention, red comes before amber, then whatever is most days late. Passed appointments, and medicines Missed on earlier days, leave Today. Until Alerts are built, a medicine counts as Missed 2 hours after its time (D-031). (The owner can change any of this.)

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
- **D-111 · 2026-12-01 · Claude's choices while building #20** · How AI keys work (the owner can change any of this):
  - Settings has an AI section: pick Claude, ChatGPT or Gemini, paste the key, and Calendy checks it with that provider (by listing its models, which costs nothing) before saving. It then says only which provider's key is saved and since when; no characters of the key are ever shown.
  - The key is encrypted with AES-256-GCM using a secret kept in the web server's settings; the database holds only the encrypted value, which neither app can read.
  - A person can share their key with one of their Households; its Members then see "Asha shares a Claude key with Home". A person's own key is used before a shared one.
  - Local runs and the automatic tests use pretend providers, so tests never make real AI calls or cost anything.
- **D-114 · 2026-12-01 · Claude's choices while building #22** · How AI reads more kinds of paper (the owner can change any of this):
  - **Warranty cards and service receipts land on the right Item**: Calendy compares what AI read with the Household's Items (same model or policy number, or the same brand and kind with a name in common). The card then says "My Stuff · already there", and "Which Item" lets the person pick another or make a new one. A warranty card moves the Item's warranty date and its one Warranty Reminder; it never adds a second.
  - **Service receipts** are recorded as Done on the day of the service, shown in the Item's History ("AC service: done on 25 Nov 2026"). The servicing Reminder moves to the next service: the date on the receipt, or counted from the service date. If the Item has no servicing Reminder yet, one is made (a Rolling repeat).
  - **Utility, phone, internet and credit-card bills** become a one-off Bill Reminder for each bill, with the total amount due (not the minimum) and the due date. A bill marked as already paid is proposed unticked.
  - **Insurance policies** become an Item for the policy (or last year's, found by its number) and a Renewal Reminder with the premium.
  - **Amounts**: Bills and Renewals can carry an amount, shown on their tiles ("Bill · ₹2,340") and editable in the form. Rupees unless the document says otherwise; written the Indian way (₹1,23,456).
  - **Indian formats**: amounts with lakhs, dates written day first (15/12/2026), and digits in Indian scripts (१५/१२/२०२६) are all read correctly, even if an AI copies them as printed. A bill in Hindi or another language says "Read by Claude, from Hindi"; its own words are kept for search.
  - Prescriptions are recognised, and the card says medicines from prescriptions come next (#23).
  - Approve now saves everything in one step in the database, so a failure never leaves half of it saved.
  - The Item page shows each Reminder's date, amount and repeat.
- **D-115 · 2026-12-01 · Claude's choices while building #23** · How AI reads prescriptions (the owner can change any of this):
  - Each medicine on a prescription becomes its own line: name and strength, dose, times of day, how often (daily, alternate days or weekly), a Course when a duration is written, and food instructions in its notes along with the timing exactly as written ("1-0-1 after food x 5 days"), so it can be checked against the paper.
  - Indian prescription shorthand is understood: 1-0-1, OD, BD, TDS, QID, HS. Morning is 9:00 am, afternoon 2:00 pm, evening 6:00 pm and night 9:00 pm, as a starting point to change on the card.
  - Safety: the card says to check each medicine, dose and time against the photo, and the photo is shown larger. A medicine the AI found hard to read is highlighted in amber with "Hard to read"; one it was only fairly sure of says "Check this one". SOS ("when needed") medicines are left unticked, because they can't be reminded at set times.
  - "Who takes these?" picks the Assignee for all the medicines. It starts as the Member whose name matches the patient on the prescription, otherwise the person approving. Approved medicines are ordinary medicine Reminders: they start today, owe only the doses still to come today, and alert as in #16 (the dose time and 30-minute follow-up to whoever takes it, the Missed Alert to them and whoever set it up).
  - The prescription is kept with the first medicine.
- **D-116 · 2026-12-01 · Claude's choices while building #24** · How links work (the owner can change any of this):
  - The camera button's sheet has a "Paste a link" box whenever an AI key can be used. Calendy opens the page on its server, keeps its words (title, description, any event or product details it publishes, and its text) and AI suggests what to set up, as for a photo.
  - An event page becomes an Appointment Reminder with its date, time and place; a public notice (a water cut, a deadline) becomes a To-do on its date, or a Bill when it asks for money; a shop's product page becomes the Item with its usual warranty, counted from today until the person sets the day they bought it. An event that's already over is proposed unticked. A page with nothing to set up says so.
  - Pages that need signing in (e.g. an Amazon order), or are blocked, too big, a file, or built only in an app, show a clear message and "Add a screenshot or PDF", which opens the usual upload; once the screenshot is being read, the link's card goes away.
  - Safety: only http and https links on the usual ports, with no password in them, are opened, and never anything on Calendy's own server or a private network. Every address is checked before connecting, including where redirects lead and what a name really points to. A page gets 10 seconds, 2 MB and 5 redirects.
- **D-050 · 2026-11-29** · Each Suggestion appears as a card with the Document's photo alongside what the AI found, one line per proposed Item or Reminder. Each line can be unticked or edited; **Approve** saves the ticked lines and **Dismiss** discards the Suggestion. Undecided Suggestions wait in a **To review** list.
- **D-051 · 2026-11-29** · Documents come in through a camera and upload button available everywhere in the app, on every phone. On Android, Calendy also appears in the phone's share menu (iPhone doesn't allow this for websites; see Facts checked). With the native Android app (D-075), this is the app's own share option. Later: a personal forwarding email address for bills that arrive by email.
- **D-110 · 2026-12-01 · Claude's choices while building #18** · How Items and Documents work (the owner can change any of this):
  - An Item has a name, a kind (appliance, gadget, vehicle, ID document, insurance, subscription, other), and optional brand, model, purchase date, warranty or renewal date, number and notes. A Private Item, with its files, is visible only to whoever added it (Items have no Assignee).
  - Adding a warranty date offers "Remind me before it ends", which makes a Warranty Reminder linked to the Item. The Item page lists its Reminders and what was done on them, and can add one (a service for appliances and vehicles, a renewal for policies and documents).
  - Files are photos (JPEG, PNG, WebP, HEIC) and PDFs up to 20 MB, kept in private storage; they open through links that last 5 minutes. Whoever added a file can remove it; deleting an Item deletes its files.
  - The camera button at the top of every screen takes a photo or picks a file, then files it with something new for My Stuff, something already there, or a Reminder. Reminders show their files in their form.
- **D-112 · 2026-12-01 · Claude's choices while building #21** · How AI reads a bill (the owner can change any of this):
  - In the camera button's sheet, "Let Claude read it and suggest what to add" is the first choice whenever the person's own key, or one shared with the chosen Household, can be used. Without a key the sheet says where to add one, and everything else works by hand (D-014).
  - Reading happens on the server after the upload, so the person can leave; the Suggestion waits in **To review**, which a banner on every screen points to while anything waits. A read that hasn't finished after 6 minutes counts as failed and can be tried again.
  - A bill becomes up to three lines: the Item (the bill's most expensive product, not accessories or installation), a Warranty Reminder, and a repeating Servicing Reminder for things that need it (such as an AC every 6 months). When the bill doesn't state the warranty, AI proposes the usual one for that product and the card says to check the warranty card. A warranty that has already ended is proposed unticked.
  - Approve saves exactly the ticked lines, as edited, into the Household picked on the card; the bill is then filed with the new Item (or its first Reminder). If any part fails, nothing is kept. Dismiss deletes the Suggestion and its file. A Suggestion is visible only to whoever uploaded it.
  - When reading fails, the card says why in plain words (key not accepted, out of credit, busy, couldn't make it out, HEIC photo) and offers "Fill it in by hand", which opens the New Item form and files the bill with what's saved; "Try again" appears where trying again can help.
  - Models: Claude Opus 5.5 (with Anthropic's automatic retry on another Claude model if a safety check wrongly declines a bill), ChatGPT GPT-6.2 Astra and Gemini 4 Hydrogen, each provider's recommended model for new work on 2026-12-01. ChatGPT's and Gemini's can be changed in the server settings without a code change. OpenAI is asked not to keep the bill.
  - Photos are shrunk in the browser to at most 2400 pixels before uploading (bills stay sharp; uploads are quicker and storage lasts longer), and HEIC photos become JPEG where the browser can open them.
  - The text AI read is kept with the file for search (#25).
  - Sign out moved to Settings only, so the top bar fits on one line on a laptop.

### Technology

- **D-054 · 2026-11-29** · Claude chooses the technology and hosting: well-known, reliable tools, with running costs near zero while Calendy is invite-only. The choice and its reasons go in an ADR, explained in plain language.
- **D-073 · 2026-11-29** · Calendy is built with Next.js (React, TypeScript), hosted on Vercel's free plan. Supabase (Mumbai region) provides the database, sign-in, Document storage, and an every-minute job that sends Alerts. Phone notifications use standard Web Push, email uses Resend, and the Vercel AI SDK connects to Claude, ChatGPT and Gemini (since D-112, each provider's own SDK). See `docs/adr/0003-technology-and-hosting.md`. Updated by D-074, D-075 and D-081: ADR 0003 was rewritten on 2026-11-29 for the native Android app.
- **D-078 · 2026-11-29** · Automatic tests check five areas: the Reminder rules; who can see what (enforced by the database); the Alert sender (right person, right minute, exactly once); AI Suggestions (using saved sample AI answers); and a few complete journeys, in the browser and in the Android app.
- **D-079 · 2026-11-29** · The PRD is saved as `docs/PRD.md` (the copy every session reads) and published as a GitHub issue in the Calendy repository, labelled `ready-for-agent`. Published 2026-11-29: https://github.com/murtazatiz/Calendy/issues/1
- **D-080 · 2026-11-29** · Supabase's free plan is used while building. Before anyone relies on Calendy for medicines, it moves to the Pro plan (USD 25 a month) for backups and to avoid pausing.
- **D-106 · 2026-12-01 · Claude's choice while building #13** · The every-minute Alert sender runs in the web app's own server instead of a Supabase Edge Function: Supabase Cron calls it each minute with a shared secret. The Alert rules then run in the same TypeScript, with the same tests, as the rest of the shared Reminder rules, and there's one less thing to deploy. Its keys (the database's server key, the Web Push keys and the shared secret) are Vercel settings and a Supabase Vault entry, never in the repository. ADR 0003 is updated to match.
- **D-113 · 2026-12-01 · Claude's choice** · The web app's server runs in Vercel's Mumbai region (bom1), next to the database, instead of Washington (iad1). Each signed-in page asks the database several questions, and each one used to cross the world and back (about 0.2 seconds); now they stay in Mumbai. Calendy's first users are in India too. Changed in the Vercel project's settings; nothing in the code.
- **D-100 · 2026-11-30** · Database changes reach the live Supabase project with `pnpm db:push:live`, which applies any migrations it doesn't have yet, each in one transaction together with its record. Households and Reminders went live this way on 2026-11-30, just before the web app that uses them.

## Facts checked

- **2026-11-29** · Installed websites can appear in the phone's share menu on Android (Chrome), but not on iPhone: Safari doesn't support it, and the Apple bug has been open since 2019 with no timeline. Sources: [WebKit bug 194593](https://bugs.webkit.org/show_bug.cgi?id=194593), [Chrome's Web Share Target docs](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target.md.txt).

- **2026-11-29** · Vercel's free plan runs scheduled jobs only once a day, so it can't send Alerts on time. Source: [Vercel cron usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing).
- **2026-11-29** · Supabase's free plan: 0.5 GB database, 1 GB files, no backups, and projects pause after 7 days of low activity. Pro is USD 25 a month per project. Sources: [Supabase pricing](https://supabase.com/pricing), [Supabase project pausing](https://supabase.com/docs/guides/platform/free-project-pausing.md).
- **2026-11-29** · Supabase Cron can call an Edge Function every minute; the free plan includes 500,000 Edge Function calls a month, and every minute uses about 43,200. Sources: [Scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions.md), [Edge Function pricing](https://supabase.com/docs/guides/functions/pricing).
- **2026-11-29** · Resend's free plan sends 100 emails a day and 3,000 a month. Source: [Resend sending limits](https://resend.com/docs/knowledge-base/resend-sending-limits).
- **2026-11-29** · iPhone phone notifications from a website need iOS 16.4 or later, the site added to the home screen, and permission asked for after a tap. Sources: [Apple: web push in web apps](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers.md), [WebKit announcement](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados).

- **2026-11-29** · Android lets calendar and reminder apps fire notifications on the exact minute (the `USE_EXACT_ALARM` permission), but Google Play asks for a permissions declaration when publishing. Sources: [Android 14 exact alarms](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms), [Play policy handout](https://services.google.cn/fh/files/misc/play_policy_handout_202208.pdf).
- **2026-11-29** · Android home-screen widgets can be built inside a React Native (Expo) app, either with the react-native-android-widget library or with a small piece of native Android code (Jetpack Glance); Expo's own widget library supports Android only in early form. Sources: [Expo widgets blog](https://expo.dev/blog/home-screen-widgets-and-live-activities-in-expo), [Expo widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md), [Android widgets with Expo and Glance](https://reactnativerelay.com/article/react-native-android-widgets-expo-glance-2026).

- **2026-11-30** · Supabase's built-in email only sends to members of the project's team; reaching anyone else needs our own email sender (custom SMTP). Since 3 June 2026, new free projects using the built-in sender can't change their email templates. Sources: [Supabase SMTP docs](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase changelog](https://supabase.com/changelog/29370-supabase-auth-changes-to-default-email-provider).

## Open questions

The requirements interview finished on 2026-11-29 after eight rounds, and the PRD is in `docs/PRD.md`. Still open:

1. The Android app ID, needed in #3: the permanent identifier Google Play uses (e.g. `app.calendy`). It can never change after the first release, so pick one that survives a rename (D-027).
2. Privacy and Terms pages: the Framer footer links to them, but they don't exist yet. Google Play needs a privacy policy (#30). For now the footer links to the homepage's Privacy section.
