"use client";

import Image from "next/image";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Button } from "../button";
import { icons } from "../icons";
import { useToast } from "../toast";

// The template's AI chat card, reimagined for Calendy: pick an AI provider, watch it read a bill,
// then tick, edit and approve the Suggestion (D-013, D-015, D-050). Example data only.

const PROVIDERS = [
  { id: "claude", name: "Claude", dot: "#D97656" },
  { id: "chatgpt", name: "ChatGPT", dot: "#10A37F" },
  { id: "gemini", name: "Gemini", dot: "#8E75FF" },
] as const;
type ProviderId = (typeof PROVIDERS)[number]["id"];

const LINES = [
  { id: "item", title: "Item: 1.5 ton split AC", detail: "Bought 14-06-2026 · ₹42,990" },
  { id: "warranty", title: "Warranty ends 13-06-2027", detail: "Alerts 30 and 7 days before" },
  { id: "service", title: "First service · in 6 months", detail: "Then 6 months after each service" },
] as const;

type Phase = "waiting" | "reading" | "ready" | "saved" | "dismissed";

export function SuggestionDemo() {
  const toast = useToast();
  const card = useRef<HTMLDivElement>(null);
  const [provider, setProvider] = useState<ProviderId>("claude");
  const [phase, setPhase] = useState<Phase>("waiting");
  const [ticked, setTicked] = useState<Record<string, boolean>>({ item: true, warranty: true, service: true });
  const name = PROVIDERS.find((p) => p.id === provider)!.name;

  // Start reading when the card scrolls into view.
  useEffect(() => {
    const el = card.current;
    if (!el || phase !== "waiting") return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPhase("reading");
          seen.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, [phase]);

  useEffect(() => {
    if (phase !== "reading") return;
    const done = setTimeout(() => setPhase("ready"), 1500);
    return () => clearTimeout(done);
  }, [phase, provider]);

  function readAgain(next: ProviderId = provider) {
    setProvider(next);
    setTicked({ item: true, warranty: true, service: true });
    setPhase("reading");
  }

  function approve() {
    const count = LINES.filter((l) => ticked[l.id]).length;
    if (!count) {
      toast("Tick at least one line to save");
      return;
    }
    setPhase("saved");
    toast(`Saved ${count} ${count === 1 ? "thing" : "things"} to Home`);
  }

  return (
    <div ref={card} className="grid overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_30px_60px_-40px_rgb(23_54_42/0.45)] md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
      <div className="relative min-h-60 bg-[#B9B3A2] md:min-h-full">
        <Image
          src="/images/gst-invoice.webp"
          alt="A photo of a GST tax invoice for a 1.5 ton split AC, ₹42,990, bought 14-06-2026"
          fill
          sizes="(min-width: 768px) 460px, 100vw"
          className="object-cover"
        />
        {phase === "reading" ? (
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/3 animate-[scan_1.5s_ease-in-out_infinite] bg-gradient-to-b from-transparent via-[#9CCBAF]/35 to-transparent" />
        ) : null}
      </div>

      <div className="flex flex-col gap-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="eyebrow">Suggestion</p>
          <div role="radiogroup" aria-label="Read it with" className="flex gap-1 rounded-full border border-line bg-tile p-1">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={provider === p.id}
                onClick={() => readAgain(p.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  provider === p.id ? "bg-sage text-ink shadow-sm" : "text-muted hover:text-ink"
                }`}
              >
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: p.dot }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>

        <h3 className="text-[22px] font-bold tracking-tight text-ink">From this bill</h3>

        <div aria-live="polite" className="flex min-h-[13.5rem] flex-col gap-2.5">
          {phase === "waiting" || phase === "reading" ? (
            <div className="flex items-center gap-3 rounded-xl bg-tile px-4 py-3.5 text-[14px] font-medium text-muted">
              <span className="flex gap-1" aria-hidden="true">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="typing-dot size-1.5 rounded-full bg-accent" style={{ "--d": `${d}ms` } as CSSProperties} />
                ))}
              </span>
              {name} is reading the bill…
            </div>
          ) : null}

          {phase === "ready"
            ? LINES.map((line, i) => (
                <div
                  key={`${provider}-${line.id}`}
                  className="bubble-in flex items-center gap-3 rounded-xl border border-line bg-tile px-3 py-2.5"
                  style={{ "--d": `${i * 160}ms` } as CSSProperties}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={ticked[line.id]}
                    aria-label={line.title}
                    onClick={() => setTicked((t) => ({ ...t, [line.id]: !t[line.id] }))}
                    className={`grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] transition-colors ${
                      ticked[line.id] ? "border-accent bg-accent text-on-accent" : "border-line-strong bg-surface"
                    }`}
                  >
                    {ticked[line.id] ? (
                      <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                        <path d="M2.5 6.5l2.2 2.2L9.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : null}
                  </button>
                  <div className={`min-w-0 flex-1 ${ticked[line.id] ? "" : "opacity-55"}`}>
                    <p className="text-[14px] font-semibold text-ink">{line.title}</p>
                    <p className="text-[12px] text-muted">{line.detail}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Edit ${line.title}`}
                    onClick={() => toast("In the app, this opens the line for editing")}
                    className="grid size-8 place-items-center rounded-full text-muted hover:bg-sage hover:text-ink"
                  >
                    <icons.pencil width={15} height={15} />
                  </button>
                </div>
              ))
            : null}

          {phase === "saved" || phase === "dismissed" ? (
            <div className="bubble-in flex flex-col items-start gap-3 rounded-xl bg-sage/70 px-4 py-4">
              <p className="text-[15px] font-semibold text-ink">
                {phase === "saved"
                  ? "Saved to Home. You’ll find them in Today and in My Stuff."
                  : "Dismissed. Nothing was saved."}
              </p>
              <Button label="Read it again" variant="quiet" className="h-9! px-3! text-sm" onClick={() => readAgain()} />
            </div>
          ) : null}
        </div>

        {phase === "ready" ? (
          <div className="flex items-center gap-2">
            <Button label="Approve" onClick={approve} />
            <Button
              label="Dismiss"
              variant="quiet"
              onClick={() => {
                setPhase("dismissed");
                toast("Dismissed. Nothing was saved");
              }}
            />
          </div>
        ) : null}

        <p className="mt-auto text-[12px] text-muted">
          Read with {name}, using your own AI key. Nothing is saved until you approve.
        </p>
      </div>
    </div>
  );
}
