"use client";

import { listGroups, occurrencesToShow, reminderStatus } from "@calendy/core";
import { useMemo } from "react";
import { Button } from "@/components/button";
import { BoardSkeleton, FilterBar, Group, useViewKit, type ViewData } from "./view-kit";

/** The List (issue #12, D-072): everything still to do, day by day, then what was done recently. */
export function ListView(data: ViewData) {
  const { households, history } = data;
  const kit = useViewKit(data);
  const { now, zone, visible, withOverrides } = kit;

  const groups = useMemo(() => {
    if (!now) return null;
    const items = withOverrides(visible.flatMap((r) => occurrencesToShow(r, history[r.id] ?? [], now, zone, 7)));
    return listGroups(items, now, zone);
  }, [visible, history, withOverrides, now, zone]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-[2.75rem] text-ink">List</h1>
        <Button type="button" label="Add Reminder" onClick={() => kit.openNew()} className="mb-1" />
      </div>
      <FilterBar households={households} filter={kit.filter} onChange={kit.setFilter} />
      {!groups || !now ? (
        <BoardSkeleton />
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-line bg-surface px-6 py-10 text-center text-muted">Nothing to show yet.</p>
      ) : (
        <div className="flex flex-col gap-7">
          {groups.map((g) => (
            <Group key={g.key} id={g.key} label={g.label} count={g.items.length} tone={g.key === "needs" ? "needs" : undefined}>
              {g.items.map((item) => kit.tile(item, reminderStatus(item, now, zone)))}
            </Group>
          ))}
          <p className="text-sm text-muted">Medicines show in Today and on the Calendar, so they don’t repeat down the List.</p>
        </div>
      )}
      {kit.editor}
    </div>
  );
}
