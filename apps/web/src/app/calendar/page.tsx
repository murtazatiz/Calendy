import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { CalendarView } from "@/features/views/calendar-view";
import { loadViewData } from "@/features/views/load";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <Calendar />
    </Suspense>
  );
}

async function Calendar() {
  const { person, data } = await loadViewData();
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/calendar">
        <CalendarView {...data} />
      </AppShell>
    </ToastProvider>
  );
}
