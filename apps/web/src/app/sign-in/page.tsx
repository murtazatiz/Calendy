import type { Metadata } from "next";
import { Suspense } from "react";
import { Wordmark } from "@/components/wordmark";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

// Interim design; restyled from the owner's reference screenshots in issue #29.
export default function SignInPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4">
      <header className="py-6">
        <Wordmark />
      </header>
      <main className="flex flex-1 flex-col justify-center pb-24">
        <Suspense>
          <SignInForm />
        </Suspense>
      </main>
    </div>
  );
}
