import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Wordmark } from "@/components/wordmark";
import { getCurrentPerson } from "@/lib/person";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "Welcome" };

export default function WelcomePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <header className="py-6">
        <Wordmark href="/today" />
      </header>
      <main className="flex flex-1 flex-col justify-center pb-24">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Welcome />
        </Suspense>
      </main>
    </div>
  );
}

/** First sign-in only: people who already have a profile go straight to Today. */
async function Welcome() {
  const person = await getCurrentPerson();
  if (!person) redirect("/sign-in");
  if (person.profile) redirect("/today");
  return <WelcomeForm personId={person.id} />;
}
