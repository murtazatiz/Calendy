# Technology and hosting: one TypeScript codebase, Supabase behind it

Calendy is one repository with three parts, all in TypeScript:
- the **web app**, built with Next.js and hosted on Vercel's free plan
- the **Android app**, built with React Native and Expo and published on Google Play
- a **shared package** holding the Reminder rules, which both apps and the server use

**Supabase** (Mumbai region) is the backend for both apps.

We chose this for two reasons. First, the shared rules mean the web app and the Android app can never disagree about whether something is Overdue, and an iPhone app later reuses most of the Android work. Second, Alerts must fire on the minute (an 8 am medicine). Android phones can schedule them locally, and Supabase's free plan can run a job every minute for everything else, while Vercel's free plan only runs scheduled jobs once a day.

## The pieces

| Job | Tool | Notes (checked 2026-11-29) |
|---|---|---|
| Web app | Next.js on Vercel (free plan) | The free plan is meant for personal, non-commercial use |
| Android app | React Native with Expo, on Google Play | The widget (later) may use a small piece of native Android code |
| Reminder rules | One shared TypeScript package | Statuses, Repeats, Carry over, Missed, which Alerts are due and to whom |
| Database, sign-in, Documents | Supabase, Mumbai region | Row-level security makes the database itself enforce Shared and Private |
| Alerts on an Android phone | Scheduled on the phone with Android's exact alarms | Fire on the minute without internet; Google Play needs a permissions declaration |
| Alerts on a computer, and Alerts that depend on what someone else did | Supabase Cron every minute → the web app's own server (a Vercel function) → Web Push (browsers) and Firebase Cloud Messaging (Android) | Every minute is about 43,200 calls a month, well inside both free plans. Changed on 2026-12-01 from a Supabase Edge Function (D-106) |
| Sign-in link emails, the only email Calendy sends | Resend, as Supabase's mail sender | 100 a day on the free plan |
| AI (Claude, ChatGPT, Gemini) | Each provider's own official SDK on the server (`@anthropic-ai/sdk`, `openai`, `@google/genai`), all asked for the same JSON answer; both apps send AI requests through the server, which decrypts the AI key. Updated 2026-12-01 (D-112): the providers' own SDKs carry each one's newest features first, such as Claude's automatic retry on a safety decline | See ADR 0002 |

## Who delivers which Alert

To avoid duplicates, each Alert has exactly one sender:
- **Time-based Alerts for someone with the Android app**: the phone schedules them itself. Whenever their Reminders change, the server sends the phone a silent sync message so that its schedule stays current.
- **Alerts that depend on what happened** (a medicine still not Done after 2 hours, which alerts its creator) and **all Alerts to the web app**: the server sends them.

## Consequences

- **Free while building.** Supabase moves to Pro (USD 25 a month) before anyone relies on Calendy for medicines (D-080).
- **Google Play needs:** a developer account in the owner's name, a declaration for exact alarms, and a data-safety form that covers health information (medicines).
- **Computer notifications** need the browser's permission, and arrive while that browser is running.
- **iPhone users** have the web app only until the iPhone app is built (D-082).
- **If Calendy ever charges money,** the web app moves to Vercel Pro.

## Considered options

- **Kotlin for Android**: rejected. It's the most "pure" Android, but every Reminder rule would be written twice and kept in sync, and an iPhone app would start from scratch.
- **An installable website (PWA)**: rejected by the owner (D-075).
- **Vercel's own scheduled jobs**: rejected, because on the free plan they run once a day.
- **Cloudflare (Workers, D1, R2, Cron Triggers)**: the fallback if Supabase's costs become a problem.
- **One always-on server**: it costs money from day one and needs looking after.
