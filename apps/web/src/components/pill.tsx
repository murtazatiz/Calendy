import type { Tone } from "@calendy/core";
import type { ReactNode } from "react";

// A status pill: always words, with a soft status colour behind them (D-047).

const pillTone: Record<Tone, string> = {
  red: "bg-(--pill-red-bg) text-(--pill-red-ink)",
  amber: "bg-(--pill-amber-bg) text-(--pill-amber-ink)",
  blue: "bg-(--pill-blue-bg) text-(--pill-blue-ink)",
  neutral: "bg-(--pill-neutral-bg) text-(--pill-neutral-ink)",
  done: "bg-(--pill-neutral-bg) text-(--pill-neutral-ink)",
};

export function Pill({ tone, size = "sm", children }: { tone: Tone; size?: "sm" | "md"; children: ReactNode }) {
  const sizing = size === "md" ? "px-2.5 py-1 text-[12px]" : "px-2 py-0.5 text-[11px]";
  return (
    <span data-tone={tone} className={`inline-flex shrink-0 items-center gap-1 rounded-full font-bold whitespace-nowrap ${sizing} ${pillTone[tone]}`}>
      {tone === "done" ? <Tick className="size-3" /> : null}
      {children}
    </span>
  );
}

export function Tick({ className = "size-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth={1.6}>
      <path d="M2.5 6.5l2.2 2.2L9.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
