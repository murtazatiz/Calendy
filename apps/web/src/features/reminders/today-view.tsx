"use client";

import {
  category,
  describeRepeat,
  deviceTimeZone,
  forWhom,
  type HistoryEntry,
  type Occurrence,
  occurrencesToShow,
  type Placed,
  TODAY_GROUP_LABELS,
  TODAY_GROUPS,
  type TodayGroup,
  shownName,
  todayBoard,
} from "@calendy/core";
import Link from "next/link";
import { type ReactNode, useMemo, useOptimistic, useState, useTransition } from "react";
import { Button } from "@/components/button";
import { Pill, Tick } from "@/components/pill";
import { useToast } from "@/components/toast";
import type { Household, Member } from "@/features/households/queries";
import { useNow } from "@/lib/use-minute";
import { resolveOne, setDone, undoOne } from "./actions";
import type { Reminder } from "./queries";
import { lastHousehold, ReminderEditor, rememberHousehold } from "./reminder-editor";

type Item = Occurrence<Reminder>;
type Change = { key: string; doneAt: string | null };

/** Shows a tick (or takes it away) straight away, while the database records it. */
function applyChange(done: Record<string, string | null>, change: Change): Record<string, string | null> {
  return { ...done, [change.key]: change.doneAt };
}

/** Today: everything that needs doing, grouped by urgency in tile design C (D-060, D-072). */
export function TodayView({
  personId,
  firstName,
  households,
  reminders,
  history,
}: {
  personId: string;
  firstName: string;
  households: Household[];
  reminders: Reminder[];
  history: Record<string, HistoryEntry[]>;
}) {
  const now = useNow();
  const toast = useToast();
  const [overrides, change] = useOptimistic<Record<string, string | null>, Change>({}, applyChange);
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<{ reminder: Reminder | null; item?: Item } | null>(null);

  const people = useMemo(() => {
    const map = new Map<string, Member>();
    for (const h of households) for (const m of h.members) map.set(m.id, m);
    return map;
  }, [households]);
  const householdName = useMemo(() => new Map(households.map((h) => [h.id, h.name])), [households]);
  const several = households.length > 1;
  const alone = households.every((h) => h.members.length === 1);

  const board = useMemo(() => {
    if (!now) return null;
    const zone = deviceTimeZone();
    const items = reminders
      .flatMap((r) => occurrencesToShow(r, history[r.id] ?? [], now, zone))
      .map((item) => (item.key in overrides ? { ...item, doneAt: overrides[item.key] } : item));
    return todayBoard(items, now, zone);
  }, [reminders, history, overrides, now]);
  const total = board ? TODAY_GROUPS.reduce((sum, g) => sum + board[g].length, 0) : 0;

  function toggleDone(item: Item) {
    const r = item.reminder;
    const done = !item.doneAt;
    startTransition(async () => {
      change({ key: item.key, doneAt: done ? new Date().toISOString() : null });
      const outcome = !r.repeat
        ? await setDone(r.id, done)
        : done
          ? await resolveOne(r.id, item.dueDate ?? "", "done", deviceTimeZone())
          : item.historyId
            ? await undoOne(item.historyId)
            : { ok: true as const };
      if (!outcome.ok) toast(outcome.message, "problem");
      else toast(done ? `Done: ${r.title}` : `Not done yet: ${r.title}`);
    });
  }

  function saved(message: string) {
    setEditing(null);
    toast(message);
  }

  const tile = (placed: Placed<Item>) => (
    <ReminderTile
      key={placed.reminder.key}
      placed={placed}
      people={people}
      personId={personId}
      householdName={several ? householdName.get(placed.reminder.reminder.householdId) : undefined}
      onToggle={() => toggleDone(placed.reminder)}
      onOpen={() => setEditing({ reminder: placed.reminder.reminder, item: placed.reminder })}
    />
  );

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-[2.75rem] text-ink">Today</h1>
        <Button type="button" label="Add Reminder" onClick={() => setEditing({ reminder: null })} className="mb-1" />
      </div>

      {!board ? (
        <BoardSkeleton />
      ) : total === 0 ? (
        <section className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          <p className="font-display text-2xl font-semibold">Nothing for today yet, {firstName}.</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">
            Add a bill, a medicine, a service date or a simple to-do. Everyone in your Household sees it, unless
            you make it Private.
          </p>
          <Button
            type="button"
            variant="quiet"
            label="Add your first Reminder"
            arrow
            className="mt-5"
            onClick={() => setEditing({ reminder: null })}
          />
        </section>
      ) : (
        <div className="flex flex-col gap-7">
          {TODAY_GROUPS.map((group) =>
            board[group].length === 0 ? null : group === "later" ? (
              <details key={group} className="group/later">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-muted [&::-webkit-details-marker]:hidden">
                  <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 transition-transform group-open/later:rotate-90" fill="currentColor">
                    <path d="M4 2.5l4 3.5-4 3.5z" />
                  </svg>
                  {TODAY_GROUP_LABELS.later}
                  <Count n={board.later.length} />
                </summary>
                <ul className="mt-2.5 flex flex-col gap-2">{board.later.map(tile)}</ul>
              </details>
            ) : (
              <Group key={group} group={group} count={board[group].length}>
                {board[group].map(tile)}
              </Group>
            ),
          )}
        </div>
      )}

      {alone ? (
        <aside className="flex flex-col gap-3 rounded-2xl bg-sage p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px]">
            <strong className="font-semibold">Calendy works best together.</strong> Ask your family to join{" "}
            {households[0].name}, so you can share Reminders and give each other things to do.
          </p>
          <Link href="/household" className="shrink-0 font-semibold text-accent underline-offset-4 hover:underline">
            Add people
          </Link>
        </aside>
      ) : null}

      {editing ? (
        <ReminderEditor
          reminder={editing.reminder}
          occurrence={editing.item && editing.reminder?.repeat ? editing.item : null}
          history={editing.reminder ? (history[editing.reminder.id] ?? []) : []}
          households={households}
          personId={personId}
          defaultHouseholdId={lastHousehold(households)}
          onClose={() => setEditing(null)}
          onSaved={(draftHousehold, message) => {
            rememberHousehold(draftHousehold);
            saved(message);
          }}
          onDeleted={(reminder) => {
            setEditing(null);
            toast(`Deleted: ${reminder.title}`);
          }}
        />
      ) : null}
    </>
  );
}

function Group({ group, count, children }: { group: TodayGroup; count: number; children: ReactNode }) {
  const id = `group-${group}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className={`flex items-center gap-2 text-sm font-bold ${group === "needs" ? "text-ink" : "text-muted"}`}>
        {group === "needs" ? <span aria-hidden="true" className="size-2 rounded-full bg-status-red" /> : null}
        {TODAY_GROUP_LABELS[group]}
        <Count n={count} />
      </h2>
      <ul className="mt-2.5 flex flex-col gap-2">{children}</ul>
    </section>
  );
}

function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-line px-2 py-px text-xs font-bold text-muted">{n}</span>;
}

function ReminderTile({
  placed: {
    reminder: { reminder: r },
    status,
  },
  people,
  personId,
  householdName,
  onToggle,
  onOpen,
}: {
  placed: Placed<Item>;
  people: Map<string, Member>;
  personId: string;
  householdName?: string;
  onToggle: () => void;
  onOpen: () => void;
}) {
  const creator = r.createdBy ? people.get(r.createdBy) : undefined;
  const done = status.state === "done";
  const meta = [
    category(r.category).label,
    r.repeat ? describeRepeat(r.repeat) : null,
    householdName,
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

function BoardSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading Today">
      <div className="h-4 w-32 rounded bg-line" />
      <div className="h-16 rounded-xl bg-line/60" />
      <div className="h-16 rounded-xl bg-line/60" />
    </div>
  );
}
