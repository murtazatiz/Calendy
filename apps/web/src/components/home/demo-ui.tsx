import type { PersonColourId } from "@calendy/core";
import type { ReactNode } from "react";

// Small pieces of the Calendy app, drawn for the homepage the way the owner's design shows them.

export type Tone = "red" | "amber" | "blue" | "neutral" | "done";

const pillTone: Record<Tone, string> = {
  red: "bg-(--pill-red-bg) text-(--pill-red-ink)",
  amber: "bg-(--pill-amber-bg) text-(--pill-amber-ink)",
  blue: "bg-(--pill-blue-bg) text-(--pill-blue-ink)",
  neutral: "bg-(--pill-neutral-bg) text-(--pill-neutral-ink)",
  done: "bg-(--pill-neutral-bg) text-(--pill-neutral-ink)",
};

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${pillTone[tone]}`}>
      {tone === "done" ? (
        <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth={1.6}>
          <path d="M2.5 6.5l2.2 2.2L9.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {children}
    </span>
  );
}

/** A Reminder tile: stripe in the creator's colour, title, details, status pill (design C, D-060). */
export function Tile({
  by,
  title,
  meta,
  tone,
  status,
  done = false,
  action,
}: {
  by: PersonColourId;
  title: string;
  meta: string;
  tone: Tone;
  status: string;
  done?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="relative flex min-w-0 items-center gap-2.5 overflow-hidden rounded-lg border border-line bg-tile py-2 pr-2.5 pl-3.5 shadow-[0_1px_2px_rgb(26_43_35/0.05)]">
      <span aria-hidden="true" className="absolute inset-y-1.5 left-1 w-[3px] rounded-full" style={{ background: `var(--person-${by})` }} />
      {action}
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[13px] font-semibold ${done ? "text-muted line-through decoration-line-strong" : "text-ink"}`}>{title}</p>
        <p className="truncate text-[11px] text-muted">{meta}</p>
      </div>
      <Pill tone={tone}>{status}</Pill>
    </div>
  );
}

export function GroupLabel({ children }: { children: ReactNode }) {
  return <p className="mt-2 mb-1 text-[12px] font-bold text-muted first:mt-0">{children}</p>;
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  const look = active ? "bg-accent text-on-accent" : "bg-tile text-ink hover:bg-sage";
  return onClick ? (
    <button type="button" aria-pressed={active} onClick={onClick} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${look}`}>
      {children}
    </button>
  ) : (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${look}`}>{children}</span>
  );
}

/** The soft sage frame the design puts behind product pictures. */
export function SageFrame({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={`relative rounded-[28px] border border-white/50 bg-[linear-gradient(140deg,var(--sage)_0%,var(--sage-deep)_100%)] shadow-[0_30px_60px_-40px_rgb(23_54_42/0.45)] ${className}`}
    >
      {children}
    </div>
  );
}

/** A small card heading with an icon, as in the "everyday things" cards. */
export function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[15px] font-bold text-ink">
      <span aria-hidden="true" className="text-muted">
        {icon}
      </span>
      {children}
    </p>
  );
}
