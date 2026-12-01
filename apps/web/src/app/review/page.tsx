import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ToastProvider } from "@/components/toast";
import { ViewSkeleton } from "@/components/view-skeleton";
import { getAiKeyStatus } from "@/features/ai/queries";
import { getMyHouseholds } from "@/features/households/queries";
import { getItemRefs, getSuggestions } from "@/features/suggestions/queries";
import { ReviewView } from "@/features/suggestions/review-view";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "To review" };

export default function ReviewPage() {
  return (
    <Suspense fallback={<ViewSkeleton />}>
      <Review />
    </Suspense>
  );
}

async function Review() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, suggestions, keys, items] = await Promise.all([getMyHouseholds(person.id), getSuggestions(), getAiKeyStatus(), getItemRefs()]);
  if (households.length === 0) redirect("/start");
  return (
    <ToastProvider>
      <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/review">
        <ReviewView suggestions={suggestions} households={households} items={items} personId={person.id} hasAiKey={Boolean(keys.own || keys.shared.length)} />
      </AppShell>
    </ToastProvider>
  );
}
