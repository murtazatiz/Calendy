"use client";

import {
  deviceTimeZone,
  formatDayHeading,
  type HistoryEntry,
  historySummary,
  isOutcome,
  OUTCOME_WORDS,
  shownName,
  unrecordedLapses,
} from "@calendy/core";
import { useEffect, useState } from "react";
import type { Member } from "@/features/households/queries";
import { createClient } from "@/lib/supabase/client";
import type { Reminder } from "./queries";

/** What happened to a repeating Reminder's recent occurrences (D-020), e.g. "Done 27 of 30". */
export function RepeatHistory({
  reminder,
  recent,
  people,
  personId,
}: {
  reminder: Reminder;
  recent: HistoryEntry[];
  people: Member[];
  personId: string;
}) {
  const [loaded, setLoaded] = useState<HistoryEntry[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("reminder_history")
      .select("id, due_date, due_time, outcome, at, by")
      .eq("reminder_id", reminder.id)
      .order("due_date", { ascending: false })
      .limit(60)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setLoaded(
          data.flatMap((h) =>
            isOutcome(h.outcome) ? [{ id: h.id, dueDate: h.due_date, dueTime: h.due_time, outcome: h.outcome, at: h.at, by: h.by }] : [],
          ),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [reminder.id]);

  const zone = deviceTimeZone();
  const now = new Date();
  const recorded = loaded ?? recent;
  const lapses = unrecordedLapses(reminder, recorded, now, zone).map((l) => ({ ...l, id: `lapse-${l.dueDate}`, at: "", by: null }));
  const entries = [...lapses, ...recorded].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const summary = historySummary(entries, now, zone);
  const name = (id: string | null) => {
    if (!id) return null;
    if (id === personId) return "you";
    const member = people.find((m) => m.id === id);
    return member ? shownName(member) : null;
  };

  return (
    <section aria-labelledby="repeat-history" className="flex flex-col gap-2">
      <h3 id="repeat-history" className="text-sm font-semibold">
        History
      </h3>
      {entries.length === 0 ? (
        <p className="text-sm text-muted">{loaded ? "Nothing yet: this is its first time." : "Loading…"}</p>
      ) : (
        <>
          {summary ? <p className="text-sm">{summary}</p> : null}
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line text-sm">
            {entries.slice(0, 8).map((e) => {
              const who = e.outcome === "done" || e.outcome === "skipped" ? name(e.by) : null;
              const [y, m, d] = e.dueDate.split("-").map(Number);
              const day = formatDayHeading({ year: y, month: m, day: d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() });
              return (
                <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span>{day}</span>
                  <span className={e.outcome === "done" ? "font-semibold text-accent" : e.outcome === "missed" ? "font-semibold text-danger" : "text-muted"}>
                    {OUTCOME_WORDS[e.outcome]}
                    {who ? ` by ${who}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
