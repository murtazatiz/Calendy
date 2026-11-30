import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { ListView } from "@/features/views/list-view";
import { loadViewData } from "@/features/views/load";

export const metadata: Metadata = { title: "List" };

export default function ListPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <List />
    </Suspense>
  );
}

async function List() {
  const { person, data } = await loadViewData();
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/list">
        <ListView {...data} />
      </AppShell>
    </ToastProvider>
  );
}
