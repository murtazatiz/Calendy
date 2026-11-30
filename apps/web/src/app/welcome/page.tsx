import { inviteProblem } from "@calendy/core";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/button";
import { joinAccess } from "@/features/invites/access";
import { getCurrentPerson } from "@/lib/person";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

export default function WelcomePage() {
  return (
    <AuthShell wordmarkHref="/today">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Welcome />
      </Suspense>
    </AuthShell>
  );
}

/** First sign-in only: people who already have a profile go straight to Today. */
async function Welcome() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (person.profile) redirect("/today");
  const access = await joinAccess();
  if (!access.ok) return <InviteOnly message={inviteProblem(access.reason)} />;
  return <WelcomeForm />;
}

/** Signed in, but without an invite: nothing is set up (issue #4). */
function InviteOnly({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-5">
      <p className="eyebrow">Invite-only</p>
      <h1 className="display text-[2.6rem] text-ink">Calendy is invite-only for now</h1>
      <p role="alert" className="text-[17px] text-muted">
        {message}
      </p>
      <form action="/auth/sign-out" method="post">
        <Button type="submit" variant="quiet" label="Sign out" />
      </form>
    </div>
  );
}
