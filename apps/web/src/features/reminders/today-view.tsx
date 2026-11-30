"use client";

import {
  category,
  deviceTimeZone,
  forWhom,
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
import { setDone } from "./actions";
import type { Reminder } from "./queries";
import { lastHousehold, ReminderEditor, rememberHousehold } from "./reminder-editor";

type Change = { id: string; doneAt: string | null; by: string };

/** Shows a tick straight away, while the database records it. */
function applyChange(reminders: Reminder[], change: Change): Reminder[] {
  return reminders.map((r) =>
    r.id === change.id ? { ...r, doneAt: change.doneAt, doneBy: change.doneAt ? change.by : null } : r,
  );
}

/** Today: everything that needs doing, grouped by urgency in tile design C (D-060, D-072). */
export function TodayView({
  personId,
  firstName,
  households,
  reminders,
}: {
  personId: string;
  firstName: string;
  households: Household[];
  reminders: Reminder[];
}) {
  const now = useNow();
  const toast = useToast();
  const [shown, change] = useOptimistic(reminders, applyChange);
  const [, startTransition] = useTransition();
  const [editing, setEditing] = useState<{ reminder: Reminder | null } | null>(null);

  const people = useMemo(() => {
    const map = new Map<string, Member>();
    for (const h of households) for (const m of h.members) map.set(m.id, m);
    return map;
  }, [households]);
  const householdName = useMemo(() => new Map(households.map((h) => [h.id, h.name])), [households]);
  const several = households.length > 1;
  const alone = households.every((h) => h.members.length === 1);

  const board = useMemo(() => (now ? todayBoard(shown, now, deviceTimeZone()) : null), [shown, now]);
  const total = board ? TODAY_GROUPS.reduce((sum, g) => sum + board[g].length, 0) : 0;

  function toggleDone(reminder: Reminder) {
    const done = !reminder.doneAt;
    startTransition(async () => {
      change({ id: reminder.id, doneAt: done ? new Date().toISOString() : null, by: personId });
      const outcome = await setDone(reminder.id, done);
      if (!outcome.ok) toast(outcome.message, "problem");
      else toast(done ? `Done: ${reminder.title}` : `Not done yet: ${reminder.title}`);
    });
  }

  function saved(message: string) {
    setEditing(null);
    toast(message);
  }

  const tile = (placed: Placed<Reminder>) => (
    <ReminderTile
      key={placed.reminder.id}
      placed={placed}
      people={people}
      personId={personId}
      householdName={several ? householdName.get(placed.reminder.householdId) : undefined}
      onToggle={() => toggleDone(placed.reminder)}
      onOpen={() => setEditing({ reminder: placed.reminder })}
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
  placed: { reminder: r, status },
  people,
  personId,
  householdName,
  onToggle,
  onOpen,
}: {
  placed: Placed<Reminder>;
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
