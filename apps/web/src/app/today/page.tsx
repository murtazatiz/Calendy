import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { getMyHouseholds } from "@/features/households/queries";
import { getToday } from "@/features/reminders/queries";
import { TodayView } from "@/features/reminders/today-view";
import { getCurrentPerson } from "@/lib/person";
import { DayHeading } from "./day-heading";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, { reminders, history }] = await Promise.all([getMyHouseholds(person.id), getToday()]);
  if (households.length === 0) redirect("/start");

  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/today">
        <div className="flex flex-col gap-1">
          <DayHeading />
          <TodayView
            personId={person.id}
            firstName={person.profile.name.split(" ")[0]}
            households={households}
            reminders={reminders}
            history={history}
          />
        </div>
      </AppShell>
    </ToastProvider>
  );
}

function TodaySkeleton() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8" aria-busy="true">
      <div className="h-7 w-28 rounded-md bg-line" />
      <div className="mt-6 h-10 w-40 rounded-md bg-line" />
      <div className="h-36 rounded-2xl bg-line" />
    </div>
  );
}
