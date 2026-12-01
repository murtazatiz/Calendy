"use client";

import {
  ALL_HOUSEHOLDS,
  category,
  coloursFor,
  describeRepeat,
  deviceTimeZone,
  formatAmount,
  forWhom,
  type HistoryEntry,
  type HouseholdFilter,
  inFilter,
  type Occurrence,
  type ReminderStatus,
  readFilter,
  shownName,
  TODAY_GROUP_LABELS,
  type TodayGroup,
  type WeekStart,
} from "@calendy/core";
import { type ReactNode, useCallback, useMemo, useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { Pill, Tick } from "@/components/pill";
import { useToast } from "@/components/toast";
import type { Household, Member } from "@/features/households/queries";
import { resolveOne, setDone, undoOne } from "@/features/reminders/actions";
import type { Reminder } from "@/features/reminders/queries";
import { lastHousehold, ReminderEditor, rememberHousehold } from "@/features/reminders/reminder-editor";
import { useNow } from "@/lib/use-minute";

// What Today, Calendar and List share (issues #10 to #12): the Household filter, tiles,
// marking things Done, and the add and edit sheet.

export interface ViewData {
  personId: string;
  firstName: string;
  households: Household[];
  reminders: Reminder[];
  history: Record<string, HistoryEntry[]>;
  weekStart: WeekStart;
}

export type Item = Occurrence<Reminder>;

/* ---------- the filter, remembered on this device (D-067) ---------- */

const FILTER_KEY = "calendy.filter";
const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    return localStorage.getItem(FILTER_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => e.key === FILTER_KEY && onChange();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFilter(householdIds: string[]): [HouseholdFilter, (next: HouseholdFilter) => void] {
  const raw = useSyncExternalStore(subscribe, readStored, () => null);
  const filter = useMemo(() => readFilter(raw, householdIds), [raw, householdIds]);
  const set = useCallback((next: HouseholdFilter) => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify(next));
    } catch {
      // Private windows can refuse storage; the filter still works until the page closes.
    }
    for (const listener of listeners) listener();
  }, []);
  return [filter, set];
}

/* ---------- the shared kit ---------- */

export function useViewKit(data: ViewData) {
  const { personId, households, reminders } = data;
  const now = useNow();
  const zone = deviceTimeZone();
  const toast = useToast();
  const householdIds = useMemo(() => households.map((h) => h.id), [households]);
  const [filter, setFilter] = useFilter(householdIds);
  const [overrides, change] = useOptimistic<Record<string, string | null>, { key: string; doneAt: string | null }>(
    {},
    (done, c) => ({ ...done, [c.key]: c.doneAt }),
  );
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<{ reminder: Reminder | null; item?: Item; date?: string } | null>(null);

  // Everyone in view, in the colours this viewer sees them in (D-049).
  const people = useMemo(() => {
    const all = new Map<string, Member>();
    for (const h of households) for (const m of h.members) all.set(m.id, m);
    const colours = coloursFor([...all.values()], personId);
    return new Map([...all].map(([id, m]) => [id, { ...m, colour: colours.get(id) ?? m.colour }]));
  }, [households, personId]);

  const householdName = useMemo(() => new Map(households.map((h) => [h.id, h.name])), [households]);
  const showHousehold = households.length > 1 && filter.household === "all";
  const visible = useMemo(() => reminders.filter((r) => inFilter(r, filter, personId)), [reminders, filter, personId]);
  const withOverrides = useCallback(
    (items: Item[]) => items.map((item) => (item.key in overrides ? { ...item, doneAt: overrides[item.key] } : item)),
    [overrides],
  );

  function toggleDone(item: Item) {
    const r = item.reminder;
    const done = !item.doneAt;
    startTransition(async () => {
      change({ key: item.key, doneAt: done ? new Date().toISOString() : null });
      const outcome = !r.repeat
        ? await setDone(r.id, done)
        : done
          ? await resolveOne(r.id, item.dueDate ?? "", "done", zone, null, r.doseTimes ? item.dueTime : null)
          : item.historyId
            ? await undoOne(item.historyId)
            : { ok: true as const };
      if (!outcome.ok) toast(outcome.message, "problem");
      else toast(done ? `Done: ${r.title}` : `Not done yet: ${r.title}`);
    });
  }

  const openNew = (date?: string) => setEditing({ reminder: null, date });
  const openItem = (item: Item) => setEditing({ reminder: item.reminder, item });

  const tile = (item: Item, status: ReminderStatus) => (
    <ReminderTile
      key={item.key}
      item={item}
      status={status}
      people={people}
      personId={personId}
      householdName={showHousehold ? householdName.get(item.reminder.householdId) : undefined}
      onToggle={() => toggleDone(item)}
      onOpen={() => openItem(item)}
    />
  );

  const editor = editing ? (
    <ReminderEditor
      reminder={editing.reminder}
      occurrence={editing.item && editing.reminder?.repeat ? editing.item : null}
      history={editing.reminder ? (data.history[editing.reminder.id] ?? []) : []}
      households={households}
      personId={personId}
      defaultHouseholdId={filter.household !== "all" ? filter.household : lastHousehold(households)}
      defaultDate={editing.date}
      onClose={() => setEditing(null)}
      onSaved={(householdId, message) => {
        rememberHousehold(householdId);
        setEditing(null);
        toast(message);
      }}
      onDeleted={(reminder) => {
        setEditing(null);
        toast(`Deleted: ${reminder.title}`);
      }}
    />
  ) : null;

  return { now, zone, filter, setFilter, people, visible, withOverrides, tile, openNew, openItem, editor };
}

/* ---------- pieces ---------- */

/** All, one button per Household, and Just mine (D-067). */
export function FilterBar({
  households,
  filter,
  onChange,
}: {
  households: Household[];
  filter: HouseholdFilter;
  onChange: (next: HouseholdFilter) => void;
}) {
  const options = [{ id: "all", name: "All" }, ...households.map((h) => ({ id: h.id, name: h.name }))];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {households.length > 1 ? (
        <div role="group" aria-label="Household" className="flex flex-wrap gap-1 rounded-full bg-surface p-1 ring-1 ring-line">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={filter.household === o.id}
              onClick={() => onChange({ ...filter, household: o.id })}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                filter.household === o.id ? "bg-accent text-on-accent" : "text-muted hover:text-ink"
              }`}
            >
              {o.name}
            </button>
          ))}
        </div>
      ) : null}
      <button
        type="button"
        aria-pressed={filter.mine}
        onClick={() => onChange({ ...filter, mine: !filter.mine })}
        className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition-colors ${
          filter.mine ? "bg-sage text-accent ring-accent" : "bg-surface text-muted ring-line hover:text-ink"
        }`}
      >
        Just mine
      </button>
      {filter.household !== "all" || filter.mine ? (
        <button type="button" onClick={() => onChange(ALL_HOUSEHOLDS)} className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          Show everything
        </button>
      ) : null}
    </div>
  );
}

export function Group({
  id,
  label,
  count,
  tone,
  children,
}: {
  id: string;
  label: string;
  count: number;
  tone?: "needs";
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`group-${id}`}>
      <h2 id={`group-${id}`} className={`flex items-center gap-2 text-sm font-bold ${tone === "needs" ? "text-ink" : "text-muted"}`}>
        {tone === "needs" ? <span aria-hidden="true" className="size-2 rounded-full bg-status-red" /> : null}
        {label}
        <Count n={count} />
      </h2>
      <ul className="mt-2.5 flex flex-col gap-2">{children}</ul>
    </section>
  );
}

export const groupLabel = (group: TodayGroup) => TODAY_GROUP_LABELS[group];

export function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-line px-2 py-px text-xs font-bold text-muted">{n}</span>;
}

export function ReminderTile({
  item,
  status,
  people,
  personId,
  householdName,
  onToggle,
  onOpen,
}: {
  item: Item;
  status: ReminderStatus;
  people: Map<string, Member>;
  personId: string;
  householdName?: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const r = item.reminder;
  const creator = r.createdBy ? people.get(r.createdBy) : undefined;
  const done = status.state === "done";
  const meta = [
    householdName,
    category(r.category).label,
    r.amount !== null ? formatAmount(r.amount, r.currency ?? "INR") : null,
    r.dose,
    r.category === "medicine" ? null : r.repeat ? describeRepeat(r.repeat) : null,
    r.stock !== null ? `${r.stock} left` : null,
    forWhom(r.createdBy, r.assigneeId, personId, (id) => {
      const member = people.get(id);
      return member && shownName(member);
    }),
    r.isPrivate ? "Private" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li
      className={`relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-xl border border-line py-3 pr-3 pl-4 shadow-[0_1px_2px_rgb(26_43_35/0.05)] sm:grid-cols-[auto_minmax(0,1fr)_auto] ${
        done ? "bg-surface" : "bg-tile"
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-2 left-1.5 w-1 rounded-full"
        style={{ background: creator ? `var(--person-${creator.colour})` : "var(--line-strong)" }}
      />
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Done: ${r.title}`}
        onClick={onToggle}
        className={`row-span-2 grid size-7 place-items-center rounded-full border-2 transition-colors sm:row-span-1 ${
          done ? "border-accent bg-accent text-on-accent" : "border-line-strong text-transparent hover:border-accent hover:text-accent"
        }`}
      >
        <Tick className="size-3.5" />
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 text-left">
        <span className={`block truncate text-[15px] font-semibold ${done ? "text-muted line-through decoration-line-strong" : "text-ink"}`}>
          {r.title}
        </span>
        <span className="block truncate text-[13px] text-muted">
          {meta}
          {creator ? <span className="sr-only">, added by {creator.id === personId ? "you" : shownName(creator)}</span> : null}
        </span>
      </button>
      <span className="col-start-2 justify-self-start sm:col-start-auto sm:justify-self-end">
        <Pill tone={status.tone} size="md">
          {status.text}
        </Pill>
      </span>
    </li>
  );
}

export function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-32 rounded bg-line" />
      <div className="h-16 rounded-xl bg-line/60" />
      <div className="h-16 rounded-xl bg-line/60" />
    </div>
  );
}
