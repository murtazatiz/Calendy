"use client";

import type { PersonColourId } from "@calendy/core";
import { type CSSProperties, type ReactNode, useState } from "react";
import { Appear } from "../motion";
import { icons } from "../icons";
import { useToast } from "../toast";
import { Chip, GroupLabel, SageFrame, Tile, type Tone } from "./demo-ui";

// The hero's working miniature of Today: filter by Household, tick things off, and answer the
// phone notification. Example data only.

type Group = "needs" | "later" | "coming" | "done";
interface Reminder {
  id: string;
  title: string;
  meta: string;
  household: "Home" | "Parents";
  by: PersonColourId;
  mine: boolean;
  group: Group;
  tone: Tone;
  status: string;
}

const START: Reminder[] = [
  { id: "elec", title: "Electricity bill · ₹2,340", meta: "Parents · Bill", household: "Parents", by: "rose", mine: false, group: "needs", tone: "red", status: "Overdue 3 days" },
  { id: "bp-am", title: "BP tablet · 8:00 am", meta: "You → Dad · Parents · Medicine", household: "Parents", by: "teal", mine: true, group: "needs", tone: "red", status: "Missed" },
  { id: "plants", title: "Water the plants", meta: "Home · Chore", household: "Home", by: "violet", mine: false, group: "needs", tone: "amber", status: "Carried over 2 days" },
  { id: "dentist", title: "Dentist · 5:30 pm", meta: "Home · Appointment", household: "Home", by: "teal", mine: true, group: "later", tone: "blue", status: "Due today" },
  { id: "bp-pm", title: "BP tablet · 8:00 pm", meta: "You → Dad · Parents · Medicine", household: "Parents", by: "teal", mine: true, group: "later", tone: "blue", status: "Due today" },
  { id: "ac", title: "AC service, bedroom · Sat 12 Dec", meta: "Home · Servicing", household: "Home", by: "teal", mine: true, group: "coming", tone: "neutral", status: "In 5 days" },
  { id: "car", title: "Car insurance renewal · Sun 13 Dec", meta: "Home · Renewal", household: "Home", by: "violet", mine: false, group: "coming", tone: "neutral", status: "In 6 days" },
  { id: "card", title: "Credit-card bill", meta: "Home · Bill", household: "Home", by: "teal", mine: true, group: "done", tone: "done", status: "Done" },
];

const GROUPS: { id: Group; label: string }[] = [
  { id: "needs", label: "Needs attention" },
  { id: "later", label: "Later today" },
  { id: "coming", label: "Coming up" },
  { id: "done", label: "Done today" },
];

type Filter = "All" | "Home" | "Parents" | "Just mine";

export function TodayDemo() {
  const toast = useToast();
  const [items, setItems] = useState(START);
  const [filter, setFilter] = useState<Filter>("All");
  const [dentistAnswered, setDentistAnswered] = useState(false);

  const visible = items.filter((r) =>
    filter === "All" ? true : filter === "Just mine" ? r.mine : r.household === filter,
  );

  function markDone(id: string) {
    setItems((all) =>
      all.map((r) => (r.id === id ? { ...r, group: "done", tone: "done", status: "Done" } : r)),
    );
  }
  function toggle(r: Reminder) {
    if (r.group === "done") {
      const original = START.find((s) => s.id === r.id);
      if (original && original.group !== "done") {
        setItems((all) => all.map((x) => (x.id === r.id ? original : x)));
        toast(`${r.title.split(" · ")[0]} is back on the list`);
      }
      return;
    }
    markDone(r.id);
    toast(`${r.title.split(" · ")[0]} marked Done`);
  }

  function answerDentist(answer: "Done" | "Snooze" | "Skip") {
    setDentistAnswered(true);
    if (answer === "Done") {
      markDone("dentist");
      toast("Dentist marked Done");
    } else if (answer === "Snooze") {
      toast("Snoozed for 15 minutes");
    } else {
      setItems((all) => all.map((r) => (r.id === "dentist" ? { ...r, group: "done", tone: "done", status: "Skipped" } : r)));
      toast("Skipped this time");
    }
  }

  return (
    <section aria-label="Example: Today in Calendy">
    <SageFrame className="p-3 pb-28 sm:p-5 sm:pb-24 lg:pb-5">
      {/* The app in a browser window */}
      <Appear delayMs={350} className="overflow-hidden rounded-[18px] border border-white/70 bg-[color-mix(in_srgb,var(--sage)_45%,var(--surface))] shadow-[0_20px_40px_-24px_rgb(23_54_42/0.5)] lg:mr-36">
        <div className="flex items-center gap-3 border-b border-line/70 px-3 py-2">
          <span className="flex gap-1" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className="size-1.5 rounded-full bg-line-strong" />
            ))}
          </span>
          <span className="flex flex-1 items-center justify-center gap-1 rounded-md bg-sage/80 px-2 py-1 text-[11px] font-medium text-muted sm:flex-none sm:px-16">
            <icons.lock width={11} height={11} /> Calendy
          </span>
          <icons.panel width={14} height={14} className="ml-auto text-muted" />
        </div>

        <div className="px-3 pt-3 pb-3 sm:px-4 lg:pr-[4.75rem]">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">Today</p>
            <p className="text-[11px] font-medium text-muted">Monday, 7 Dec 2026</p>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Show">
            {(["All", "Home", "Parents", "Just mine"] as Filter[]).map((f) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
                {f}
              </Chip>
            ))}
          </div>

          <div className="mt-2 min-h-[22rem]">
            {GROUPS.map((g) => {
              const rows = visible.filter((r) => r.group === g.id);
              if (!rows.length) return null;
              return (
                <div key={g.id}>
                  <GroupLabel>{g.label}</GroupLabel>
                  <ul className="flex flex-col gap-1.5">
                    {rows.map((r) => (
                      <li key={r.id} className="bubble-in" style={{ "--d": "0ms" } as CSSProperties}>
                        <Tile
                          by={r.by}
                          title={r.title}
                          meta={r.meta}
                          tone={r.tone}
                          status={r.status}
                          done={r.group === "done"}
                          action={
                            <button
                              type="button"
                              onClick={() => toggle(r)}
                              aria-label={r.group === "done" ? `Undo ${r.title}` : `Mark ${r.title} Done`}
                              className={`grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors ${
                                r.group === "done"
                                  ? "border-status-done bg-status-done text-tile"
                                  : "border-line-strong hover:border-accent hover:bg-sage"
                              }`}
                            >
                              {r.group === "done" ? (
                                <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                                  <path d="M2.5 6.5l2.2 2.2L9.5 3.8" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              ) : null}
                            </button>
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </Appear>

      {/* The phone, with notifications arriving one by one */}
      <Appear
        delayMs={700}
        className="absolute right-3 -bottom-10 w-[214px] rounded-[30px] border-[3px] border-ink bg-ink p-[3px] shadow-[0_24px_48px_-20px_rgb(23_54_42/0.7)] sm:right-5 sm:w-[220px] lg:top-auto lg:right-4 lg:bottom-6 lg:w-[210px]"
      >
        <div className="rounded-[25px] bg-[linear-gradient(170deg,#CBDDBF,#B4CCA9)] px-2.5 pt-2 pb-3 text-[#1A2B23]">
          <div className="flex items-center justify-between px-1 text-[10px] font-semibold">
            <span>4:30</span>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#1A2B23]" />
            <icons.wifi width={12} height={12} />
          </div>
          <p className="mt-2 px-1 text-[15px] font-bold">Notifications</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            <Notification delayMs={1300} time="8:00 am" text="Good morning. 5 Reminders today, 2 need attention." />
            <Notification delayMs={1900} time="10:00 am" text="Dad’s 8:00 am BP tablet was missed. Maybe give him a call?" />
            {!dentistAnswered ? (
              <Notification delayMs={2500} time="Now" text="Dentist in 1 hour · 5:30 pm">
                <div className="mt-1.5 flex gap-3">
                  {(["Done", "Snooze", "Skip"] as const).map((answer) => (
                    <button
                      key={answer}
                      type="button"
                      onClick={() => answerDentist(answer)}
                      className="rounded text-[10px] font-bold text-[#20503D] hover:underline"
                    >
                      {answer}
                    </button>
                  ))}
                </div>
              </Notification>
            ) : null}
          </ul>
          <span aria-hidden="true" className="mx-auto mt-3 block h-1 w-14 rounded-full bg-[#1A2B23]/60" />
        </div>
      </Appear>
    </SageFrame>
    </section>
  );
}

function Notification({
  delayMs,
  time,
  text,
  children,
}: {
  delayMs: number;
  time: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <Appear as="li" kind="bubble" delayMs={delayMs} className="rounded-xl bg-white/75 px-2.5 py-2 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between text-[10px] font-semibold">
        <span className="flex items-center gap-1">
          <icons.bell width={10} height={10} /> Calendy
        </span>
        <span className="font-medium opacity-70">{time}</span>
      </div>
      <p className="mt-0.5 text-[11px] leading-snug">{text}</p>
      {children}
    </Appear>
  );
}
