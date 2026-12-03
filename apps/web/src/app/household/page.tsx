import { coloursFor, type PersonColourId, shownName } from "@calendy/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { PersonBadge } from "@/components/person-badge";
import { CategoryManager } from "@/features/categories/category-manager";
import { AskToJoinForm } from "@/features/households/ask-to-join-form";
import { CreateHouseholdForm } from "@/features/households/create-household-form";
import { LabelEditor } from "@/features/households/label-editor";
import { getMyHouseholds, getMyRequests, getWaitingOn, type Household } from "@/features/households/queries";
import { RequestList } from "@/features/households/request-list";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Household" };

export default function HouseholdPage() {
  return (
    <Suspense fallback={<div className="mx-auto min-h-dvh max-w-3xl" aria-busy="true" />}>
      <Households />
    </Suspense>
  );
}

async function Households() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  const [households, requests] = await Promise.all([getMyHouseholds(person.id), getMyRequests()]);
  if (households.length === 0) redirect("/start");
  const createdOne = households.some((h) => h.createdBy === person.id);
  // Everyone in view, in the colours this viewer sees them in (D-049).
  const colours = coloursFor(
    households.flatMap((h) => h.members),
    person.id,
  );

  return (
    <AppShell profile={person.profile} isAdmin={person.isAdmin} current="/household">
      <h1 className="display text-[2.6rem] text-ink">{households.length > 1 ? "Your Households" : "Your Household"}</h1>

      {requests.length > 0 ? (
        <section aria-labelledby="waiting" className="flex flex-col gap-3">
          <h2 id="waiting" className="text-sm font-bold text-muted">
            Waiting for you
          </h2>
          <RequestList requests={requests} />
        </section>
      ) : null}

      {households.map((household) => (
        <HouseholdCard key={household.id} household={household} personId={person.id} colours={colours} />
      ))}

      {createdOne ? null : (
        <section aria-labelledby="own" className="rounded-2xl border border-dashed border-line-strong p-6">
          <h2 id="own" className="font-display text-2xl font-semibold">
            Start your own Household
          </h2>
          <p className="mt-1 mb-4 text-muted">You can create one Household of your own, as well as being in others.</p>
          <CreateHouseholdForm />
        </section>
      )}
    </AppShell>
  );
}

async function HouseholdCard({
  household,
  personId,
  colours,
}: {
  household: Household;
  personId: string;
  colours: Map<string, PersonColourId>;
}) {
  const waitingOn = await getWaitingOn(household.id);
  const creator = household.members.find((m) => m.id === household.createdBy);
  const creatorName = creator ? shownName(creator) : null;
  return (
    <section aria-label={household.name} className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-[1.75rem] leading-tight font-semibold">{household.name}</h2>
        <p className="text-sm text-muted">
          {household.createdBy === personId ? "Created by you" : creatorName ? `Created by ${creatorName}` : null}
        </p>
      </div>

      <h3 className="mt-5 mb-2 text-sm font-bold text-muted">
        {household.members.length === 1 ? "1 Member" : `${household.members.length} Members`}
      </h3>
      <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-tile">
        {household.members.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
            <PersonBadge name={shownName(member)} colour={colours.get(member.id) ?? member.colour} size={36} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-semibold">
                {shownName(member)}
                {member.id === personId ? <span className="font-normal text-muted"> (you)</span> : null}
              </p>
              <p className="truncate text-sm text-muted">
                {member.label ? `${member.name} · ` : ""}@{member.username}
              </p>
            </div>
            {member.id === household.createdBy ? (
              <span className="rounded-full bg-sage px-2.5 py-1 text-xs font-semibold text-accent">Created it</span>
            ) : null}
            {member.id === personId ? null : <LabelEditor personId={member.id} name={member.name} label={member.label} />}
          </li>
        ))}
      </ul>

      {waitingOn.length > 0 ? (
        <>
          <h3 className="mt-5 mb-2 text-sm font-bold text-muted">Asked to join</h3>
          <ul className="flex flex-col gap-1.5">
            {waitingOn.map((w) => (
              <li key={w.id} className="flex items-center gap-2 text-[15px]">
                <span aria-hidden="true" className="size-2 rounded-full bg-status-amber" />
                {w.name} <span className="text-muted">@{w.username} · hasn’t answered yet</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-6">
        <AskToJoinForm householdId={household.id} householdName={household.name} />
      </div>

      <CategoryManager householdId={household.id} householdName={household.name} categories={household.categories} />
    </section>
  );
}
