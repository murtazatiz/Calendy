"use client";

import {
  coloursFor,
  deviceTimeZone,
  inFilter,
  itemKindLabel,
  occurrencesToShow,
  reminderStatus,
  type ReminderStatus,
  warrantyStatus,
} from "@calendy/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/button";
import { Pill } from "@/components/pill";
import { useToast } from "@/components/toast";
import type { Household } from "@/features/households/queries";
import { FilterBar, useFilter } from "@/features/views/view-kit";
import { useNow } from "@/lib/use-minute";
import { ItemEditor } from "./item-editor";
import type { ItemSummary } from "./queries";

const URGENCY: Record<string, number> = { red: 0, amber: 1, blue: 2, neutral: 3, done: 4 };

/** My Stuff (issue #18, D-064): every Item with its important dates and how many Documents it holds. */
export function StuffView({ personId, households, items }: { personId: string; households: Household[]; items: ItemSummary[] }) {
  const router = useRouter();
  const toast = useToast();
  const now = useNow();
  const zone = deviceTimeZone();
  const householdIds = useMemo(() => households.map((h) => h.id), [households]);
  const [filter, setFilter] = useFilter(householdIds);
  const [adding, setAdding] = useState(false);
  const colours = useMemo(() => coloursFor(households.flatMap((h) => h.members), personId), [households, personId]);
  const names = new Map(households.map((h) => [h.id, h.name]));
  const shown = items.filter((i) => inFilter({ householdId: i.householdId, createdBy: i.createdBy, assigneeId: i.createdBy }, filter, personId));
  const showHousehold = households.length > 1 && filter.household === "all";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-[2.75rem] text-ink">My Stuff</h1>
        <Button type="button" label="Add Item" onClick={() => setAdding(true)} className="mb-1" />
      </div>
      <FilterBar households={households} filter={filter} onChange={setFilter} />

      {shown.length === 0 ? (
        <section className="rounded-2xl border border-line bg-surface px-6 py-10 text-center">
          <p className="font-display text-2xl font-semibold">{items.length ? "Nothing here with this filter." : "Nothing here yet."}</p>
          {items.length ? null : (
            <p className="mx-auto mt-2 max-w-md text-muted">
              Add the things with papers or dates: the AC, the car, passports, insurance, subscriptions. Keep their bills
              here, and never hunt for a warranty card again.
            </p>
          )}
        </section>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Items">
          {shown.map((item) => {
            const pills: { text: string; tone: ReminderStatus["tone"] }[] = [];
            if (now) {
              const warranty = warrantyStatus(item.warrantyUntil, now, zone);
              const upcoming = item.reminders
                .flatMap((r) => occurrencesToShow(r, [], now, zone))
                .filter((o) => !o.doneAt && o.dueDate)
                .map((o) => ({ o, status: reminderStatus(o, now, zone) }))
                .sort((a, b) => URGENCY[a.status.tone] - URGENCY[b.status.tone] || (a.o.dueDate ?? "").localeCompare(b.o.dueDate ?? ""))[0];
              if (upcoming) pills.push({ text: `${upcoming.o.title}: ${upcoming.status.text}`, tone: upcoming.status.tone });
              if (warranty && !item.reminders.some((r) => r.category === "warranty" && !r.doneAt)) pills.push(warranty);
            }
            const colour = item.createdBy ? colours.get(item.createdBy) : undefined;
            const meta = [
              showHousehold ? names.get(item.householdId) : null,
              itemKindLabel(item.kind),
              item.brand,
              item.documents === 1 ? "1 Document" : `${item.documents} Documents`,
              item.isPrivate ? "Private" : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <li key={item.id}>
                <Link
                  href={`/stuff/${item.id}`}
                  className="relative flex h-full flex-col gap-2 overflow-hidden rounded-2xl border border-line bg-tile py-4 pr-4 pl-5 shadow-[0_1px_2px_rgb(26_43_35/0.05)] transition-colors hover:border-line-strong"
                >
                  <span aria-hidden="true" className="absolute inset-y-3 left-1.5 w-1 rounded-full" style={{ background: colour ? `var(--person-${colour})` : "var(--line-strong)" }} />
                  <span className="text-[17px] font-semibold">{item.name}</span>
                  <span className="text-[13px] text-muted">{meta}</span>
                  {pills.length ? (
                    <span className="flex flex-wrap gap-1.5">
                      {pills.map((p) => (
                        <Pill key={p.text} tone={p.tone} size="md">
                          {p.text}
                        </Pill>
                      ))}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <ItemEditor
          item={null}
          households={households}
          personId={personId}
          defaultHouseholdId={filter.household !== "all" ? filter.household : households[0].id}
          onClose={() => setAdding(false)}
          onSaved={(message, id) => {
            setAdding(false);
            toast(message);
            if (id) router.push(`/stuff/${id}`);
          }}
        />
      ) : null}
    </div>
  );
}
