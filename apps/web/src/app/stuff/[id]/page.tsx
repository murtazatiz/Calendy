import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { getMyHouseholds } from "@/features/households/queries";
import { ItemPageView } from "@/features/items/item-page";
import { getItem } from "@/features/items/queries";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Item" };

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <ItemContent params={params} />
    </Suspense>
  );
}

async function ItemContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [households, page] = await Promise.all([getMyHouseholds(person.id), getItem(id)]);
  if (!page) notFound();
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/stuff">
        <ItemPageView page={page} households={households} personId={person.id} />
      </AppShell>
    </ToastProvider>
  );
}
