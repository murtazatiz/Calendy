import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ViewSkeleton } from "@/components/view-skeleton";
import { ToastProvider } from "@/components/toast";
import { TodayView } from "@/features/reminders/today-view";
import { loadViewData } from "@/features/views/load";
import { DayHeading } from "./day-heading";

export const metadata: Metadata = { title: "Today" };

export default function TodayPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const { person, data } = await loadViewData();
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/today">
        <TodayView {...data} heading={<DayHeading />} />
      </AppShell>
    </ToastProvider>
  );
}
