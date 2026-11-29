import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

// Temporary homepage. The real one is designed from the owner's reference screenshots (issue #29).
export default function HomePage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Wordmark />
        <Link
          href="/sign-in"
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-line-strong"
        >
          Sign in
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-6 pb-24">
        <h1 className="font-display text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-6xl">
          Everything your family needs to remember.
        </h1>
        <p className="max-w-xl text-lg text-muted">
          Medicines, bills, servicing, warranties and the everyday to-dos, shared with the people who help you
          keep on top of them.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/sign-in"
            className="rounded-full bg-accent px-6 py-3 font-semibold text-on-accent hover:opacity-90"
          >
            Sign in
          </Link>
          <p className="text-sm text-muted">Calendy is invite-only for now.</p>
        </div>
      </main>
    </div>
  );
}
