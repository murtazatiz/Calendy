import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { getMyHouseholds } from "@/features/households/queries";
import { getReminder } from "@/features/reminders/queries";
import { ReminderPage } from "@/features/reminders/reminder-page";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Reminder" };

/** One Reminder, opened from a search result or a link (issue #25). */
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <OneReminder params={params} />
    </Suspense>
  );
}

async function OneReminder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  // A Reminder someone can't see (Private, another Household, deleted) is simply not found.
  const [households, found] = await Promise.all([getMyHouseholds(person.id), /^[0-9a-f-]{36}$/i.test(id) ? getReminder(id) : null]);
  if (!found) notFound();
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/reminder">
        <ReminderPage reminder={found.reminder} history={found.history} households={households} personId={person.id} />
      </AppShell>
    </ToastProvider>
  );
}
