import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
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
  return <WelcomeForm personId={person.id} />;
}
