# Technology and hosting: Next.js on Vercel, with Supabase

Calendy is a Next.js (React, TypeScript) website, installable to the phone's home screen, hosted on Vercel's free plan. Supabase provides everything behind it: the Postgres database, sign-in, Document storage, and the clock that sends Alerts. We chose it because Alerts must go out on the minute (an 8 am medicine), and Vercel's free plan only runs scheduled jobs once a day, while Supabase's free plan can run one every minute. Supabase also bundles Google and email-link sign-in, private file storage, and row-level security, which lets the database itself enforce who may see Private and Shared things.

## The pieces

| Job | Tool | Free allowance (checked 2026-11-29) |
|---|---|---|
| Website and installable app | Next.js on Vercel (free plan) | Meant for personal, non-commercial use |
| Database, sign-in, Documents | Supabase, Mumbai region | 0.5 GB database, 1 GB files, 50,000 monthly users |
| Sending Alerts on time | Supabase Cron runs every minute and calls an Edge Function | 500,000 calls a month; every minute uses about 43,200 |
| Phone notifications | Standard Web Push, sent by that Edge Function | Free; no third-party service |
| Email Alerts and sign-in links | Resend | 100 emails a day, 3,000 a month |
| AI (Claude, ChatGPT, Gemini) | Vercel AI SDK, one interface for all three, called only from the server with the user's AI key | Paid by the user's AI key (D-007) |
| AI key protection | AES-256-GCM encryption; the encryption key is a server secret kept outside the database | See ADR 0002 |

## Consequences

- **Free while building and testing.** Before a family relies on Calendy for medicines, move Supabase to the Pro plan (USD 25 a month): the free plan has no backups, and it pauses projects after 7 days of low activity.
- **Email is the first limit we'll hit.** Emailing every Alert (D-016) at 100 emails a day lasts roughly a dozen active people. After that, either pay for Resend or send email only when a phone notification can't be delivered.
- **If Calendy ever charges money,** Vercel's free plan no longer fits, and the app moves to Vercel Pro.
- **iPhone notifications** need iOS 16.4 or later, with Calendy added to the home screen, and permission requested after a tap.

## Considered options

- **Vercel's own scheduled jobs**: rejected, because on the free plan they run once a day, with up to an hour's drift.
- **Cloudflare (Workers, D1, R2, Cron Triggers)**: cheaper still, with every-minute scheduling free, but sign-in, privacy rules and push need more assembly. This is the fallback if Supabase's costs become a problem.
- **One always-on server (e.g. Railway or Fly.io)**: the simplest mental model, but it costs money from day one and needs looking after.
