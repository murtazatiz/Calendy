"use client";

import { useState } from "react";
import { icons } from "../icons";
import { useToast } from "../toast";
import { CardTitle, Chip, Pill } from "./demo-ui";

// The small working pieces inside the "everyday things" cards. Example data only.

/** Families: switch between two Households, as people in several Households do (D-062). */
export function HouseholdCard() {
  const [household, setHousehold] = useState<"Home" | "Parents">("Parents");
  const shared =
    household === "Parents"
      ? { who: "You → Dad", what: "BP tablet · 8:00 pm", alerts: "Alerts: you and Dad" }
      : { who: "Riya → You", what: "Car insurance renewal · Sun 13 Dec", alerts: "Alerts: you and Riya" };
  const privateThing = household === "Parents" ? "Passport renewal" : "Mum’s birthday gift";
  return (
    <div className="rounded-2xl border border-white/60 bg-surface/90 p-4 shadow-[0_16px_40px_-28px_rgb(23_54_42/0.6)]">
      <CardTitle icon={<icons.users width={17} height={17} />}>Household</CardTitle>
      <div className="mt-3 flex gap-1.5" role="group" aria-label="Household">
        {(["Home", "Parents"] as const).map((h) => (
          <Chip key={h} active={household === h} onClick={() => setHousehold(h)}>
            {h}
          </Chip>
        ))}
      </div>
      <div key={household} className="bubble-in mt-3 flex flex-col gap-2">
        <div className="rounded-xl border border-line bg-tile p-3">
          <div className="flex items-center justify-between">
            <p className="text-[15px] font-bold text-ink">{shared.who}</p>
            <Pill tone="neutral">Shared</Pill>
          </div>
          <p className="mt-1 text-[13px] font-medium text-ink">{shared.what}</p>
          <p className="text-[12px] text-muted">{shared.alerts}</p>
        </div>
        <div className="flex items-center justify-between rounded-xl px-1 py-1.5">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <icons.lock width={14} height={14} className="text-muted" /> {privateThing}
          </p>
          <span className="rounded-full bg-tile px-2 py-0.5 text-[11px] font-bold text-ink">Private</span>
        </div>
      </div>
    </div>
  );
}

const STUFF = [
  {
    icon: icons.wind,
    name: "Split AC",
    detail: "Warranty until Jun 2027 · 3 documents",
    printed: "gst tax invoice split ac 1.5 ton 42,990 42990 installation warranty",
  },
  { icon: icons.car, name: "Car", detail: "Insurance renews 13 Dec", printed: "policy comprehensive insurance renewal puc premium" },
  { icon: icons.book, name: "Passport", detail: "Expires 2031", printed: "republic of india passport expiry 2031" },
];

/** My Stuff: search even finds words printed on a bill (D-086). */
export function MyStuffCard() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const found = STUFF.filter((s) => !q || `${s.name} ${s.detail} ${s.printed}`.toLowerCase().includes(q));
  return (
    <section
      aria-label="Example: My Stuff"
      className="rounded-2xl border border-white/60 bg-surface/90 p-4 shadow-[0_16px_40px_-28px_rgb(23_54_42/0.6)]"
    >
      <CardTitle icon={<icons.search width={16} height={16} />}>My Stuff</CardTitle>
      <label className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-tile px-2.5 py-1.5 focus-within:border-accent">
        <icons.search width={14} height={14} className="text-muted" />
        <span className="sr-only">Search My Stuff</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search text printed on a bill, e.g. 42,990"
          className="w-full bg-transparent text-[13px] text-ink placeholder:text-muted focus:outline-none"
        />
      </label>
      <ul className="mt-2 flex min-h-[9.5rem] flex-col gap-1.5">
        {found.map((s) => (
          <li key={s.name} className="bubble-in flex items-center gap-3 rounded-lg border border-line bg-tile px-2.5 py-2">
            <span className="grid size-8 place-items-center rounded-lg bg-sage text-ink">
              <s.icon width={16} height={16} />
            </span>
            <span>
              <span className="block text-[13px] font-bold text-ink">{s.name}</span>
              <span className="block text-[12px] text-muted">{s.detail}</span>
            </span>
          </li>
        ))}
        {!found.length ? <li className="px-1 py-3 text-[13px] text-muted">Nothing matches. Try “warranty” or “42,990”.</li> : null}
      </ul>
    </section>
  );
}

/** Alerts: the settings people can change (D-041, D-074). */
export function AlertSettingsCard() {
  const toast = useToast();
  const [on, setOn] = useState({ summary: true, quiet: true, android: true });
  const rows = [
    { key: "summary", icon: icons.clock, name: "Morning summary", detail: "Every morning at 8:00 am" },
    { key: "quiet", icon: icons.bell, name: "Quiet hours", detail: "At night · Medicines still alert" },
    { key: "android", icon: icons.phone, name: "Android notifications", detail: "On the exact minute, even offline" },
  ] as const;
  return (
    <div className="rounded-2xl border border-white/60 bg-surface/90 p-4 shadow-[0_16px_40px_-28px_rgb(23_54_42/0.6)]">
      <CardTitle icon={<icons.bell width={16} height={16} />}>Alert settings</CardTitle>
      <p className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-tile px-2.5 py-1.5 text-[12px] text-muted">
        <icons.bell width={13} height={13} /> Phone and browser · No email Alerts
      </p>
      <ul className="mt-2 flex flex-col gap-1.5">
        {rows.map((r) => (
          <li key={r.key} className="flex items-center gap-3 rounded-lg border border-line bg-tile px-2.5 py-2">
            <span className="grid size-8 place-items-center rounded-lg bg-sage text-ink">
              <r.icon width={16} height={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-ink">{r.name}</span>
              <span className="block text-[12px] text-muted">{r.detail}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={on[r.key]}
              aria-label={r.name}
              onClick={() => {
                setOn((s) => ({ ...s, [r.key]: !s[r.key] }));
                toast(`${r.name} ${on[r.key] ? "off" : "on"}`);
              }}
              className={`relative h-6 w-10 shrink-0 rounded-full transition-colors ${on[r.key] ? "bg-accent" : "bg-line-strong"}`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-surface shadow transition-transform duration-300 ease-out-soft ${on[r.key] ? "translate-x-4" : ""}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
