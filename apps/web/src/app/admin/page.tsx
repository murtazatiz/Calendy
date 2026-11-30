import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { InviteAdmin } from "@/features/invites/invite-admin";
import { getInvites } from "@/features/invites/queries";
import { getCurrentPerson } from "@/lib/person";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="mx-auto min-h-dvh max-w-3xl" aria-busy="true" />}>
      <Admin />
    </Suspense>
  );
}

/** Calendy's Admin only (issue #4): everyone else gets "page not found". */
async function Admin() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (!person.profile) redirect("/welcome");
  if (!person.isAdmin) notFound();
  const invites = await getInvites();

  return (
    <AppShell profile={person.profile} isAdmin current="/admin">
      <h1 className="display text-[2.6rem] text-ink">Admin</h1>
      <InviteAdmin invites={invites} />
    </AppShell>
  );
}
