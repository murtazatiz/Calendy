import type { ReactNode } from "react";
import { icons } from "./icons";
import { Appear, RisingText, Swoosh } from "./motion";
import { Wordmark } from "./wordmark";

// The frame around sign-in and the welcome screen: the form on the left, and on wide screens
// a sage panel in the homepage's style with a few notifications arriving (D-088, D-089).

export function AuthShell({ children, wordmarkHref = "/" }: { children: ReactNode; wordmarkHref?: string }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] sm:px-10">
        <header className="py-6">
          <Wordmark href={wordmarkHref} />
        </header>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-16">{children}</main>
      </div>
      <AuthPanel />
    </div>
  );
}

const NOTES = [
  { time: "8:00 am", text: "Good morning. 5 Reminders today, 2 need attention." },
  { time: "10:00 am", text: "Dad’s 8:00 am BP tablet was missed. Maybe give him a call?" },
  { time: "Now", text: "Car insurance renews in 6 days." },
];

function AuthPanel() {
  return (
    <aside aria-hidden="true" className="hidden p-4 lg:block">
      <div className="sticky top-4 flex h-[calc(100dvh-2rem)] flex-col justify-between overflow-hidden rounded-[30px] border border-white/50 bg-[linear-gradient(150deg,var(--sage),var(--sage-deep))] p-10 xl:p-14">
        <div className="flex flex-col gap-5">
          <p className="eyebrow">The shared home notebook</p>
          <p className="display text-[clamp(2.6rem,4.4vw,4rem)] text-ink">
            <RisingText text="A little less to" startMs={150} />
            <br />
            <span className="relative inline-block italic">
              <RisingText text="remember." startMs={560} stepMs={34} className="pr-[0.06em] text-accent" />
              <Swoosh delayMs={1100} className="absolute -bottom-[0.06em] left-0 h-[0.16em] w-[96%] text-accent" />
            </span>
          </p>
        </div>
        <ul className="flex max-w-sm flex-col gap-2.5 self-end">
          {NOTES.map((note, i) => (
            <Appear
              as="li"
              kind="bubble"
              key={note.time}
              delayMs={1300 + i * 600}
              className="rounded-2xl bg-surface/80 px-4 py-3 text-ink shadow-[0_14px_30px_-20px_rgb(23_54_42/0.6)] backdrop-blur"
            >
              <span className="flex items-center justify-between text-[12px] font-semibold">
                <span className="flex items-center gap-1.5">
                  <icons.bell width={12} height={12} /> Calendy
                </span>
                <span className="font-medium text-muted">{note.time}</span>
              </span>
              <span className="mt-1 block text-[14px] leading-snug">{note.text}</span>
            </Appear>
          ))}
        </ul>
      </div>
    </aside>
  );
}

/** Text inputs on sign-in and welcome. */
export const fieldClass =
  "h-12 w-full rounded-xl border border-line-strong bg-surface px-4 text-base text-ink placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-3 focus:ring-sage";
