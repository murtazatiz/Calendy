"use client";

import { occurrencesToShow, TODAY_GROUPS, todayBoard } from "@calendy/core";
import Link from "next/link";
import { type ReactNode, useMemo } from "react";
import { Button } from "@/components/button";
import { AlertsPrompt } from "@/features/alerts/alerts-prompt";
import { BoardSkeleton, Count, FilterBar, Group, groupLabel, useViewKit, type ViewData } from "@/features/views/view-kit";

/** Today: everything that needs doing, grouped by urgency in tile design C (D-060, D-072). */
export function TodayView({ heading, ...data }: ViewData & { heading?: ReactNode }) {
  const { households, history, firstName } = data;
  const kit = useViewKit(data);
  const { now, zone, visible, withOverrides } = kit;

  const board = useMemo(() => {
    if (!now) return null;
    const items = withOverrides(visible.flatMap((r) => occurrencesToShow(r, history[r.id] ?? [], now, zone)));
    return todayBoard(items, now, zone);
  }, [visible, history, withOverrides, now, zone]);
  const total = board ? TODAY_GROUPS.reduce((sum, g) => sum + board[g].length, 0) : 0;
  const filtered = kit.filter.household !== "all" || kit.filter.mine;
  const alone = households.every((h) => h.members.length === 1);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        {heading}
        <div className="flex items-end justify-between gap-4">
          <h1 className="display text-[2.75rem] text-ink">Today</h1>
          <Button type="button" label="Add Reminder" onClick={() => kit.openNew()} className="mb-1" />
        </div>
      </div>
      <FilterBar households={households} filter={kit.filter} onChange={kit.setFilter} />
      <AlertsPrompt />

      {!board ? (
        <BoardSkeleton />
      ) : total === 0 ? (
        <section className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          {filtered ? (
            <p className="font-display text-2xl font-semibold">Nothing here with this filter.</p>
          ) : (
            <>
              <p className="font-display text-2xl font-semibold">Nothing for today yet, {firstName}.</p>
              <p className="mx-auto mt-2 max-w-sm text-muted">
                Add a bill, a medicine, a service date or a simple to-do. Everyone in your Household sees it, unless
                you make it Private.
              </p>
              <Button type="button" variant="quiet" label="Add your first Reminder" arrow className="mt-5" onClick={() => kit.openNew()} />
            </>
          )}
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
                  {groupLabel("later")}
                  <Count n={board.later.length} />
                </summary>
                <ul className="mt-2.5 flex flex-col gap-2">{board.later.map((p) => kit.tile(p.reminder, p.status))}</ul>
              </details>
            ) : (
              <Group key={group} id={group} label={groupLabel(group)} count={board[group].length} tone={group === "needs" ? "needs" : undefined}>
                {board[group].map((p) => kit.tile(p.reminder, p.status))}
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

      {kit.editor}
    </div>
  );
}
