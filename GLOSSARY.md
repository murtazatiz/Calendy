# Calendy

A life-admin app for keeping track of what people need to do or remember, and of the things they own.

## Language

### Reminders

**Reminder**:
Anything the user needs to do or remember, such as taking a medicine, paying a bill, a chore, an appointment or a plain to-do. It may have a date and time, a **Repeat** and **Alerts**.
_Avoid_: Task, to-do, chore, event

**Alert**:
A notification that tells the user about a **Reminder** at a set moment.
_Avoid_: Ping, nudge

**Repeat**:
The rule that makes a **Reminder** come back. Every Repeat is either a **Fixed repeat** or a **Rolling repeat**.
_Avoid_: Recurrence, schedule

**Fixed repeat**:
A **Repeat** whose next date comes from the calendar, whenever the last one was done (e.g. the 15th of every month).

**Rolling repeat**:
A **Repeat** whose next date is counted from when the **Reminder** was last done (e.g. 6 months after the last AC service).

**Done**:
What the user marks a **Reminder** when they've done it. It is recorded in the Reminder's history.
_Avoid_: Complete, finished, checked off

**Snooze**:
Putting off a **Reminder**'s **Alert** for a short while (e.g. 15 minutes), without changing its date.

**Skip**:
Choosing not to do one occurrence of a **Reminder**. It is recorded in the history, and a **Repeat** moves on to the next one.

**Overdue**:
The state of a **Reminder** whose date has passed without being marked **Done** or **Skipped**, and that stays on its original date.
_Avoid_: Late, missed

**Carry over**:
Moving a **Reminder** that wasn't **Done** to the next day automatically, every day, until it is.
_Avoid_: Roll over (too close to **Rolling repeat**), postpone

### Households

**Household**:
A group of people, usually a family, who share **Items** and **Reminders**.
_Avoid_: Family, group, team, space

**Member**:
A person who belongs to a **Household**.
_Avoid_: User (when meaning someone in a Household)

**Shared**:
Visible to every **Member** of the **Household**.

**Private**:
Visible only to the **Member** who created it.
_Avoid_: Hidden, personal

**Assignee**:
The **Member** a **Reminder** is for, who gets its **Alerts**.
_Avoid_: Owner, responsible person

### Things you own

**Item**:
Something the user has bought and wants to keep track of, such as an AC, a fridge or a phone. It holds its **Documents** and has its own **Reminders**.
_Avoid_: Asset, product, purchase, belonging

**Document**:
A file the user has uploaded, such as a bill photo, a warranty card or a PDF.
_Avoid_: Attachment, file, upload

### AI

**Suggestion**:
A proposal from the AI, drawn from a **Document** or a link, to create or change **Items** and **Reminders**. Nothing in it takes effect until the user approves it.
_Avoid_: Draft, proposal, recommendation

**AI key**:
The user's own key for an AI provider, which the app uses for that user's AI features.
_Avoid_: API key, token
