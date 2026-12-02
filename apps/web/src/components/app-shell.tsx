import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { TimeZoneSync } from "@/features/alerts/time-zone-sync";
import { UploadButton } from "@/features/items/upload-button";
import { SearchButton } from "@/features/search/search-button";
import { countToReview } from "@/features/suggestions/queries";
import type { Profile } from "@/lib/person";
import { Arrow } from "./button";
import { PersonBadge } from "./person-badge";
import { Wordmark } from "./wordmark";

// The frame around the signed-in app: wordmark, the views, and who's signed in.

const VIEWS = [
  { href: "/today", label: "Today" },
  { href: "/calendar", label: "Calendar" },
  { href: "/list", label: "List" },
  { href: "/stuff", label: "My Stuff" },
  { href: "/household", label: "Household" },
  { href: "/admin", label: "Admin" },
] as const;

export function AppShell({
  profile,
  isAdmin = false,
  current,
  children,
}: {
  profile: Profile;
  /** Only Calendy's Admin sees the Admin view (issue #4). */
  isAdmin?: boolean;
  current: (typeof VIEWS)[number]["href"] | "/settings" | "/review" | "/reminder";
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-5">
        <Wordmark href="/today" />
        <nav aria-label="Views" className="order-last -mx-1 flex w-[calc(100%+0.5rem)] gap-0.5 overflow-x-auto rounded-full bg-sage p-1 sm:order-none sm:mx-0 sm:w-auto">
          {VIEWS.filter((view) => isAdmin || view.href !== "/admin").map((view) => {
            const active = view.href === current;
            return (
              <Link
                key={view.href}
                href={view.href}
                aria-current={active ? "page" : undefined}
                className={`flex-1 shrink-0 rounded-full px-2.5 py-1.5 text-center text-[13px] font-semibold whitespace-nowrap transition-colors sm:flex-none sm:px-3.5 sm:text-sm ${
                  active ? "bg-surface text-ink shadow-[0_1px_3px_rgb(26_43_35/0.12)]" : "text-muted hover:text-ink"
                }`}
              >
                {view.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <SearchButton />
          <UploadButton />
          <Link
            href="/settings"
            aria-label="Settings"
            aria-current={current === "/settings" ? "page" : undefined}
            title={`${profile.name} (@${profile.username}): Settings`}
            className="rounded-full p-0.5 ring-accent hover:ring-2"
          >
            <PersonBadge name={profile.name} colour={profile.colour} />
          </Link>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-6 pt-2 pb-20">
        {current === "/review" ? null : (
          <Suspense fallback={null}>
            <ReviewBanner />
          </Suspense>
        )}
        {children}
      </main>
      <TimeZoneSync current={profile.timeZone} />
    </div>
  );
}

/** To review (D-050): on every screen while Suggestions wait for a decision. */
async function ReviewBanner() {
  const count = await countToReview();
  if (!count) return null;
  return (
    <Link
      href="/review"
      className="group -mb-2 flex items-center justify-between gap-3 rounded-2xl bg-sage px-4 py-3 text-[15px] ring-1 ring-line transition-colors hover:ring-accent"
    >
      <span>
        <span className="font-semibold text-accent">To review</span>
        <span className="text-muted">
          {" "}
          · {count === 1 ? "1 Suggestion from AI is" : `${count} Suggestions from AI are`} waiting for you
        </span>
      </span>
      <Arrow />
    </Link>
  );
}
