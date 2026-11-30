import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { getMyHouseholds } from "@/features/households/queries";
import { getItems } from "@/features/items/queries";
import { StuffView } from "@/features/items/stuff-view";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "My Stuff" };

export default function StuffPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <Stuff />
    </Suspense>
  );
}

async function Stuff() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, items] = await Promise.all([getMyHouseholds(person.id), getItems()]);
  if (households.length === 0) redirect("/start");
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/stuff">
        <StuffView personId={person.id} households={households} items={items} />
      </AppShell>
    </ToastProvider>
  );
}
