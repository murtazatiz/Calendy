"use client";

import {
  addDays,
  calendarPlacements,
  formatDayHeading,
  isoDate,
  localDateIn,
  medicineDays,
  monthGrid,
  occurrencesToShow,
  type Placement,
  reminderStatus,
  shownName,
  type Tone,
  WEEKDAY_SHORT,
  weekDates,
} from "@calendy/core";
import { useMemo, useState } from "react";
import { Button } from "@/components/button";
import type { Member } from "@/features/households/queries";
import type { Reminder } from "@/features/reminders/queries";
import { BoardSkeleton, FilterBar, useViewKit, type ViewData } from "./view-kit";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOT: Record<Tone, string> = {
  red: "var(--status-red)",
  amber: "var(--status-amber)",
  blue: "var(--status-blue)",
  neutral: "var(--status-neutral)",
  done: "var(--status-done)",
};

type Place = Placement<Reminder>;

function parts(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

/** The Calendar (issue #11, D-064): month and week, compact chips, tap a day to see it. */
export function CalendarView(data: ViewData) {
  const { households, history, weekStart } = data;
  const kit = useViewKit(data);
  const { now, zone, visible, withOverrides, people } = kit;
  const today = now ? isoDate(localDateIn(now, zone)) : null;

  const [layout, setLayout] = useState<"month" | "week">("month");
  const [focus, setFocus] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const anchor = focus ?? today;
  const day = selected ?? today;

  const dates = useMemo(() => {
    if (!anchor) return [];
    const { year, month } = parts(anchor);
    return layout === "month" ? monthGrid(year, month, weekStart) : weekDates(anchor, weekStart);
  }, [anchor, layout, weekStart]);

  // Medicines get one marker a day with a count instead of a chip per dose (D-069).
  const medicines = useMemo(() => visible.filter((r) => r.category === "medicine"), [visible]);
  const medsByDay = useMemo(() => {
    const map = new Map<string, { doses: number; missed: number; names: { title: string; doses: number; missed: number }[] }>();
    if (!now || dates.length === 0) return map;
    for (const r of medicines) {
      for (const [date, d] of medicineDays(r, history[r.id] ?? [], dates[0], dates[dates.length - 1], now, zone)) {
        const day = map.get(date) ?? { doses: 0, missed: 0, names: [] };
        day.doses += d.doses;
        day.missed += d.missed;
        day.names.push({ title: r.title, ...d });
        map.set(date, day);
      }
    }
    return map;
  }, [medicines, history, dates, now, zone]);

  const byDay = useMemo(() => {
    const map = new Map<string, Place[]>();
    if (!now || dates.length === 0) return map;
    const from = dates[0];
    const until = dates[dates.length - 1];
    for (const r of visible) {
      if (r.category === "medicine") continue;
      for (const p of calendarPlacements(r, history[r.id] ?? [], from, until, now, zone)) {
        const placed = withOverrides([p])[0] as Place;
        map.set(p.shownOn, [...(map.get(p.shownOn) ?? []), placed]);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.dueTime ?? "").localeCompare(b.dueTime ?? "") || a.title.localeCompare(b.title));
    }
    return map;
  }, [visible, history, dates, now, zone, withOverrides]);

  if (!now || !anchor || !day) return <BoardSkeleton />;

  const { year, month } = parts(anchor);
  const title =
    layout === "month"
      ? `${MONTHS[month - 1]} ${year}`
      : `${parts(dates[0]).day} ${MONTHS[parts(dates[0]).month - 1].slice(0, 3)} – ${parts(dates[6]).day} ${MONTHS[parts(dates[6]).month - 1].slice(0, 3)}`;

  function move(step: number) {
    if (!anchor) return;
    if (layout === "week") setFocus(addDays(anchor, 7 * step));
    else {
      const total = year * 12 + (month - 1) + step;
      setFocus(isoDate({ year: Math.floor(total / 12), month: (total % 12) + 1, day: 1 }));
    }
  }

  const weekdays = Array.from({ length: 7 }, (_, i) => WEEKDAY_SHORT[(weekStart + i) % 7]);
  const chosen = byDay.get(day) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-[2.75rem] text-ink">Calendar</h1>
        <Button type="button" label="Add Reminder" onClick={() => kit.openNew(day)} className="mb-1" />
      </div>
      <FilterBar households={households} filter={kit.filter} onChange={kit.setFilter} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <NavButton label={layout === "month" ? "Previous month" : "Previous week"} onClick={() => move(-1)} dir="prev" />
          <h2 className="min-w-[9.5rem] text-center font-display text-xl font-semibold" aria-live="polite">
            {title}
          </h2>
          <NavButton label={layout === "month" ? "Next month" : "Next week"} onClick={() => move(1)} dir="next" />
          <button
            type="button"
            onClick={() => {
              setFocus(null);
              setSelected(null);
            }}
            className="ml-1 rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage"
          >
            Today
          </button>
        </div>
        <div role="group" aria-label="Calendar layout" className="flex gap-1 rounded-full bg-surface p-1 ring-1 ring-line">
          {(["month", "week"] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={layout === l}
              onClick={() => setLayout(l)}
              className={`rounded-full px-3.5 py-1 text-sm font-semibold ${layout === l ? "bg-accent text-on-accent" : "text-muted hover:text-ink"}`}
            >
              {l === "month" ? "Month" : "Week"}
            </button>
          ))}
        </div>
      </div>

      {layout === "month" ? (
        <div className="grid grid-cols-7 gap-1" role="group" aria-label={title}>
          {weekdays.map((w) => (
            <div key={w} aria-hidden="true" className="pb-1 text-center text-[11px] font-bold tracking-wide text-muted uppercase">
              {w}
            </div>
          ))}
          {dates.map((date) => {
            const places = byDay.get(date) ?? [];
            const meds = medsByDay.get(date);
            const p = parts(date);
            const outside = p.month !== month;
            return (
              <button
                key={date}
                type="button"
                aria-pressed={date === day}
                aria-label={`${formatDayHeading(p)}: ${places.length === 1 ? "1 Reminder" : `${places.length} Reminders`}${medsLabel(meds)}`}
                onClick={() => setSelected(date)}
                className={`flex min-h-16 min-w-0 flex-col gap-0.5 overflow-hidden rounded-lg border bg-surface p-1 text-left transition-colors sm:min-h-20 ${
                  date === day ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong"
                } ${outside ? "opacity-45" : ""}`}
              >
                <span className="flex items-center justify-between gap-0.5">
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums ${
                      date === today ? "bg-accent text-on-accent" : "text-ink"
                    }`}
                  >
                    {p.day}
                  </span>
                  {meds && today ? <MedMarker meds={meds} date={date} today={today} /> : null}
                </span>
                {places.slice(0, 2).map((place) => (
                  <Chip key={place.key} place={place} people={people} now={now} zone={zone} />
                ))}
                {places.length > 2 ? <span className="pl-1 text-[10px] font-bold text-muted">+{places.length - 2} more</span> : null}
              </button>
            );
          })}
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5" aria-label={title}>
          {dates.map((date) => {
            const places = byDay.get(date) ?? [];
            const meds = medsByDay.get(date);
            const p = parts(date);
            return (
              <li key={date}>
                <button
                  type="button"
                  aria-pressed={date === day}
                  aria-label={`${formatDayHeading(p)}: ${places.length === 1 ? "1 Reminder" : `${places.length} Reminders`}${medsLabel(meds)}`}
                  onClick={() => setSelected(date)}
                  className={`grid w-full grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 rounded-xl border bg-surface p-2.5 text-left ${
                    date === day ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong"
                  }`}
                >
                  <span className="grid justify-items-center text-[11px] font-bold text-muted uppercase">
                    {WEEKDAY_SHORT[p.weekday]}
                    <span className={`text-lg tabular-nums ${date === today ? "text-accent" : "text-ink"}`}>{p.day}</span>
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-1">
                    {places.length === 0 && !meds ? <span className="text-sm text-muted">Nothing</span> : null}
                    {meds && today ? <MedMarker meds={meds} date={date} today={today} /> : null}
                    {places.map((place) => (
                      <Chip key={place.key} place={place} people={people} now={now} zone={zone} large />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <section aria-labelledby="day-panel" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="day-panel" className="font-display text-xl font-semibold">
            {formatDayHeading(parts(day))}
          </h2>
          <button type="button" onClick={() => kit.openNew(day)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
            Add on this day
          </button>
        </div>
        {chosen.length === 0 && !medsByDay.get(day) ? (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-muted">Nothing on this day.</p>
        ) : null}
        {chosen.length > 0 ? (
          <ul className="flex flex-col gap-2">{chosen.map((place) => kit.tile(place, reminderStatus(place, now, zone)))}</ul>
        ) : null}
        {day === today && medicines.length ? (
          <ul className="flex flex-col gap-2" aria-label="Today’s doses">
            {withOverrides(medicines.flatMap((r) => occurrencesToShow(r, history[r.id] ?? [], now, zone)))
              .filter((o) => o.dueDate === today)
              .map((o) => kit.tile(o, reminderStatus(o, now, zone)))}
          </ul>
        ) : medsByDay.get(day) ? (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-surface text-sm" aria-label="Medicines this day">
            {medsByDay.get(day)?.names.map((m) => (
              <li key={m.title} className="flex justify-between gap-3 px-4 py-2.5">
                <span className="font-semibold">{m.title}</span>
                <span className={m.missed ? "font-semibold text-danger" : "text-muted"}>
                  {m.doses === 1 ? "1 dose" : `${m.doses} doses`}
                  {m.missed ? ` · ${m.missed} missed` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {kit.editor}
    </div>
  );
}

function medsLabel(meds: { doses: number; missed: number } | undefined): string {
  if (!meds) return "";
  return `, ${meds.doses === 1 ? "1 medicine dose" : `${meds.doses} medicine doses`}${meds.missed ? `, ${meds.missed} missed` : ""}`;
}

/** One small marker a day for medicines, with a count; red on a day a dose was Missed (D-069). */
function MedMarker({ meds, date, today }: { meds: { doses: number; missed: number }; date: string; today: string }) {
  const tone: Tone = meds.missed ? "red" : date < today ? "done" : date === today ? "blue" : "neutral";
  return (
    <span aria-hidden="true" data-testid="medicine-marker" data-tone={tone} className="inline-flex items-center gap-0.5 text-[10px] font-bold text-muted tabular-nums">
      <span className="h-1.5 w-3 rounded-full" style={{ background: DOT[tone] }} />
      {meds.doses}
    </span>
  );
}

/** A compact chip: a stripe in its creator's colour and a dot in its status colour (D-064). */
function Chip({ place, people, now, zone, large = false }: { place: Place; people: Map<string, Member>; now: Date; zone: string; large?: boolean }) {
  const creator = place.reminder.createdBy ? people.get(place.reminder.createdBy) : undefined;
  const status = reminderStatus(place, now, zone);
  const colour = creator ? `var(--person-${creator.colour})` : "var(--line-strong)";
  return (
    <span
      className={`relative flex min-w-0 items-center gap-1 overflow-hidden rounded font-semibold text-ink ${
        large ? "max-w-full py-0.5 pr-2 pl-2.5 text-xs" : "py-px pr-1 pl-1.5 text-[10px] leading-tight"
      } ${status.state === "done" ? "line-through decoration-line-strong" : ""}`}
      style={{ background: `color-mix(in srgb, ${colour} 13%, var(--surface))` }}
      title={`${place.title}: ${status.text}${creator ? `, added by ${shownName(creator)}` : ""}`}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px]" style={{ background: colour }} />
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: DOT[status.tone] }} />
      <span className="truncate">{place.title}</span>
    </span>
  );
}

function NavButton({ label, onClick, dir }: { label: string; onClick: () => void; dir: "prev" | "next" }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full bg-surface text-ink ring-1 ring-line hover:bg-sage"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
        <path d={dir === "prev" ? "M10 3.5L5.5 8l4.5 4.5" : "M6 3.5L10.5 8 6 12.5"} />
      </svg>
    </button>
  );
}
