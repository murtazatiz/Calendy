# Calendy

A life-admin app for keeping track of what people need to do or remember, and of the things they own.

## Language

### Reminders

**Reminder**:
Anything the user needs to do or remember, such as taking a medicine, paying a bill, a chore, an appointment or a plain to-do. It may have a date and time, a **Repeat** and **Alerts**, and always has a **Category**.
_Avoid_: Task, to-do, chore, event

**Category**:
The kind of **Reminder** (e.g. Bill, Medicine, Chore). It sets the Reminder's default **Alerts** and whether, when not done, it will **Carry over**, become **Overdue** or be **Passed**. Besides the built-in ones, a **Household** can add its own (a custom Category), and one Reminder can change its own Alerts and what happens when it isn't done.
_Avoid_: Type, tag, label

**Important**:
A flag on a **Reminder** that makes it show red when it's late. On by default for the Medicine, Bill, Renewal and Warranty **Categories**.
_Avoid_: Priority, urgent, starred

**Alert**:
A notification that tells someone about a **Reminder** at a set moment.
_Avoid_: Ping, nudge

**Morning summary**:
The single **Alert** each morning that lists the day's **Reminders**.
_Avoid_: Digest, briefing

**Repeat**:
The rule that makes a **Reminder** come back. Every Repeat is either a **Fixed repeat** or a **Rolling repeat**.
_Avoid_: Recurrence, schedule

**Fixed repeat**:
A **Repeat** whose next date comes from the calendar, whenever the last one was done (e.g. the 15th of every month).

**Rolling repeat**:
A **Repeat** whose next date is counted from when the **Reminder** was last done (e.g. 6 months after the last AC service).

### What happens to a Reminder

**Done**:
What the user marks a **Reminder** when they've done it. It is recorded in the Reminder's history.
_Avoid_: Complete, finished, checked off

**Snooze**:
Putting off a **Reminder**'s **Alert** for a short while (e.g. 15 minutes), without changing its date.

**Skip**:
Choosing not to do one occurrence of a **Reminder**. It is recorded in the history, and a **Repeat** moves on to the next one.

**Carry over**:
Moving a **Reminder** that wasn't **Done** to the next day automatically, every day, until it is.
_Avoid_: Roll over (too close to **Rolling repeat**), postpone

**Overdue**:
The state of a **Reminder** whose date has passed without being marked **Done** or **Skipped**, and that stays on its original date until it is.
_Avoid_: Late

**Missed**:
An occurrence of a **Reminder** that was never **Done** and has been closed off: a medicine dose not marked Done within 2 hours, or a repeating to-do replaced by its next occurrence. It is recorded in the history.
_Avoid_: Failed, lost

**Passed**:
What happens to a **Reminder** such as an appointment once its time has gone by: it moves into history without becoming **Overdue**.
_Avoid_: Expired, lapsed (those describe warranties and policies)

**Needs attention**:
The group at the top of Today holding every **Reminder** that's late: **Overdue**, carried over, or a medicine **Missed** today.
_Avoid_: Urgent, alerts

### Medicines

**Course**:
The period a medicine is taken for (e.g. 10 days). Its **Reminder** ends when the Course does.

**Stock**:
How many doses of a medicine are left, counted down each time a dose is marked **Done**.

### People and Households

**Admin**:
The person who runs Calendy and decides who can join it.
_Avoid_: Owner, superuser

**Username**:
The unique name each person picks at sign-up (e.g. @murtaza), used to add them to a **Household**.
_Avoid_: User ID, handle

**Household**:
A group of people, such as a family at home, who share **Items** and **Reminders**. Each person can create one Household and be a **Member** of several.
_Avoid_: Inner Circle, family, group, team, space

**Member**:
A person who belongs to a **Household**.
_Avoid_: User (when meaning someone in a Household)

**Label**:
The relation or nickname a person gives another **Member** (e.g. Dad, Papa), seen only by them. Without one, the Member's name is shown.
_Avoid_: Alias, display name

**Shared**:
Visible to every **Member** of the **Household**.

**Private**:
Visible only to its creator and its **Assignee**.
_Avoid_: Hidden, personal

**Assignee**:
The **Member** a **Reminder** is for. The Assignee and the Reminder's creator are the only people who get its **Alerts**.
_Avoid_: Owner, responsible person, watcher

### Things you own

**Item**:
Anything the user owns or holds that has papers or dates to track, such as an AC, a car, a passport, an insurance policy or a subscription. It holds its **Documents** and has its own **Reminders**.
_Avoid_: Asset, product, purchase, belonging

**Document**:
A file the user has uploaded, such as a bill photo, a warranty card or a PDF.
_Avoid_: Attachment, file, upload

### AI

**Suggestion**:
A proposal from the AI, drawn from a **Document** or a link, to create or change **Items** and **Reminders**. Nothing in it takes effect until the user approves it.
_Avoid_: Draft, proposal, recommendation

**To review**:
The list of **Suggestions** waiting for the user to approve or dismiss.
_Avoid_: Inbox, queue, pending

**AI key**:
The user's own key for an AI provider, which the app uses for their AI features. A **Member** can share theirs with their **Household**.
_Avoid_: API key, token
