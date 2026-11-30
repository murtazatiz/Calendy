# Calendy

Everything a family needs to do or remember (medicines, bills, servicing, warranties and everyday to-dos), as a web app and an Android app. What we're building and why: [`docs/PRD.md`](docs/PRD.md) and [`docs/DECISIONS.md`](docs/DECISIONS.md).

## What's here

| Folder | What it is |
|---|---|
| `apps/web` | The web app (Next.js 16) |
| `apps/mobile` | The Android app (React Native, Expo SDK 58) |
| `packages/core` | Shared by both apps: the Reminder rules (Categories, late things, Today's groups), Household and Username rules, colours, database types |
| `supabase` | The database: migrations, access rules, the sign-in email, and database tests |

## Live

The web app is live at https://calendy-eight.vercel.app. Every push to the default branch republishes it on Vercel. Its database and sign-in run on the Supabase project "Calendy" (Mumbai). New database migrations must also be applied there, with `pnpm db:push:live` (see below).

## Running it on your computer

You need Node.js 22, pnpm 10 and Docker (local Supabase runs in Docker).

```bash
pnpm install
```

```bash
pnpm dev
```

`pnpm dev` starts the local Supabase, writes each app's settings file, and opens the web app at http://localhost:3000. Sign-in emails don't really get sent: they land in the local inbox at http://127.0.0.1:54324, where you'll find the 6-digit code.

### The Android app

With `pnpm dev` (or `pnpm db:start` and `pnpm env:local`) running, start an Android emulator, then:

```bash
pnpm dev:android
```

The app reaches your computer at `10.0.2.2`, the emulator's address for it. On a real phone, change `EXPO_PUBLIC_SUPABASE_URL` in `apps/mobile/.env.local` to your computer's Wi-Fi address.

## Checking it

```bash
pnpm check
```

Lint, type checks and unit tests for every part.

```bash
pnpm test:db
```

Database tests: who can see and change what (needs local Supabase running).

```bash
pnpm test:e2e
```

Full journeys in a real browser at laptop and phone sizes (needs local Supabase running).

GitHub runs all of these, plus a build of the Android bundle, on every push.

## Changing the database

Add a new file to `supabase/migrations`, run `pnpm db:reset` to apply it, then `pnpm db:types` to refresh the shared database types.

When it's ready to go live, apply it to the live database before pushing the code that needs it:

```bash
pnpm db:push:live
```

It applies only the migrations the live database doesn't have yet (add `--dry-run` to just list them). It needs a Supabase access token in `SUPABASE_ACCESS_TOKEN`; Calendy's cloud sessions supply one automatically.
