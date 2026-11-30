import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { CreateHouseholdForm } from "@/features/households/create-household-form";
import { getMyHouseholds, getMyRequests } from "@/features/households/queries";
import { RequestList } from "@/features/households/request-list";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Your Household" };

/** After the welcome screen: create a Household, or join one you've been asked to (D-071). */
export default function StartPage() {
  return (
    <AuthShell wordmarkHref="/today">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Start />
      </Suspense>
    </AuthShell>
  );
}

async function Start() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, requests] = await Promise.all([getMyHouseholds(person.id), getMyRequests()]);
  if (households.length > 0) redirect("/today");

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">One more step</p>
        <h1 className="display text-[2.6rem] text-ink">Your Household</h1>
        <p className="text-muted">
          A Household is the people you share Reminders with: your family, or the people you live with. You can
          belong to more than one.
        </p>
      </div>

      {requests.length > 0 ? (
        <section aria-labelledby="waiting" className="flex flex-col gap-3">
          <h2 id="waiting" className="text-sm font-bold text-muted">
            Waiting for you
          </h2>
          <RequestList requests={requests} goTo="/today" />
          <p className="mt-2 flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
            or start your own
          </p>
        </section>
      ) : null}

      <CreateHouseholdForm goTo="/today" />
    </div>
  );
}
