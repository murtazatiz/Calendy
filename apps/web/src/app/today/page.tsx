import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PersonBadge } from "@/components/person-badge";
import { Wordmark } from "@/components/wordmark";
import { getCurrentPerson } from "@/lib/person";
import { DayHeading } from "./day-heading";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 sm:px-8">
      <Suspense fallback={<TodaySkeleton />}>
        <Today />
      </Suspense>
    </div>
  );
}

async function Today() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const { name, username, colour } = person.profile;

  return (
    <>
      <header className="flex items-center justify-between gap-4 py-6">
        <Wordmark href="/today" />
        <div className="flex items-center gap-3">
          <PersonBadge name={name} colour={colour} />
          <div className="hidden text-right leading-tight sm:block">
            <p className="text-sm font-semibold">{name}</p>
            <p className="text-xs text-muted">@{username}</p>
          </div>
          <form action="/auth/sign-out" method="post">
            <button type="submit" className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="flex flex-col gap-6 pt-4 pb-16">
        <div className="flex flex-col gap-1">
          <DayHeading />
          <h1 className="font-display text-4xl font-bold tracking-tight">Today</h1>
        </div>

        <section className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          <p className="font-display text-xl font-semibold">Nothing for today yet, {name}.</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">
            Your Reminders will show up here: medicines, bills, servicing and everyday to-dos.
          </p>
        </section>
      </main>
    </>
  );
}

function TodaySkeleton() {
  return (
    <div className="flex flex-col gap-6 py-6" aria-busy="true">
      <div className="h-7 w-28 rounded-md bg-line" />
      <div className="mt-6 h-10 w-40 rounded-md bg-line" />
      <div className="h-36 rounded-2xl bg-line" />
    </div>
  );
}
