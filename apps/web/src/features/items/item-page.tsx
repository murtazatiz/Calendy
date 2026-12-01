"use client";

import {
  describeRepeat,
  deviceTimeZone,
  formatAmount,
  isoDate,
  itemKindLabel,
  localDateIn,
  occurrencesToShow,
  reminderStatus,
  shortDate,
  warrantyStatus,
  type CategoryId,
} from "@calendy/core";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/button";
import { Pill } from "@/components/pill";
import { useToast } from "@/components/toast";
import type { Household } from "@/features/households/queries";
import { ReminderEditor } from "@/features/reminders/reminder-editor";
import { useNow } from "@/lib/use-minute";
import { DocumentList } from "./document-list";
import { ItemEditor } from "./item-editor";
import type { ItemPage } from "./queries";

const REMINDER_FOR: Record<string, CategoryId> = {
  appliance: "servicing",
  vehicle: "servicing",
  gadget: "warranty",
  insurance: "renewal",
  subscription: "renewal",
  id_document: "renewal",
  other: "todo",
};

/** One Item: its details, Documents, Reminders and what was done on it (issue #18, D-011). */
export function ItemPageView({ page, households, personId }: { page: ItemPage; households: Household[]; personId: string }) {
  const { item, documents, reminders, history } = page;
  const toast = useToast();
  const now = useNow();
  const zone = deviceTimeZone();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const household = households.find((h) => h.id === item.householdId);
  const warranty = now ? warrantyStatus(item.warrantyUntil, now, zone) : null;

  const details: [string, string | null][] = [
    ["Kind", itemKindLabel(item.kind)],
    ["Brand", item.brand],
    ["Model", item.model],
    ["Bought on", item.purchaseDate ? shortDate(item.purchaseDate) : null],
    [item.kind === "insurance" || item.kind === "subscription" ? "Renews or ends" : "Warranty until", item.warrantyUntil ? shortDate(item.warrantyUntil) : null],
    [item.kind === "vehicle" ? "Registration" : "Number", item.policyNumber],
    ["Household", households.length > 1 ? (household?.name ?? null) : null],
    ["Notes", item.notes],
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link href="/stuff" className="self-start text-sm font-semibold text-accent underline-offset-4 hover:underline">
        ← My Stuff
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-[2.6rem] text-ink">{item.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {warranty ? (
              <Pill tone={warranty.tone} size="md">
                {warranty.text}
              </Pill>
            ) : null}
            {item.isPrivate ? (
              <Pill tone="neutral" size="md">
                Private
              </Pill>
            ) : null}
          </div>
        </div>
        <Button type="button" variant="quiet" label="Edit" onClick={() => setEditing(true)} />
      </div>

      <section aria-labelledby="details" className="rounded-2xl border border-line bg-surface p-5">
        <h2 id="details" className="sr-only">
          Details
        </h2>
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {details
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="font-semibold break-words">{v}</dd>
              </div>
            ))}
        </dl>
      </section>

      <section aria-labelledby="documents" className="flex flex-col gap-3">
        <h2 id="documents" className="font-display text-2xl font-semibold">
          Documents
        </h2>
        <DocumentList documents={documents} personId={personId} target={{ householdId: item.householdId, itemId: item.id }} />
      </section>

      <section aria-labelledby="item-reminders" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="item-reminders" className="font-display text-2xl font-semibold">
            Reminders
          </h2>
          <button type="button" onClick={() => setAdding(true)} className="rounded-full px-3 py-1.5 text-sm font-semibold text-accent hover:bg-sage">
            Add a Reminder for it
          </button>
        </div>
        {reminders.length === 0 ? (
          <p className="text-sm text-muted">None yet, such as its servicing, warranty end or renewal.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line bg-tile">
            {reminders.map((r) => {
              const current = now ? occurrencesToShow(r, [], now, zone).find((o) => !o.doneAt) : undefined;
              const status = now && current ? reminderStatus(current, now, zone) : null;
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="block text-[13px] text-muted">
                      {[
                        (current?.dueDate ?? r.dueDate) ? shortDate(current?.dueDate ?? r.dueDate ?? "") : null,
                        r.amount !== null ? formatAmount(r.amount, r.currency ?? "INR") : null,
                        r.repeat ? describeRepeat(r.repeat) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  {status ? (
                    <Pill tone={status.tone} size="md">
                      {status.text}
                    </Pill>
                  ) : r.doneAt ? (
                    <Pill tone="done" size="md">
                      Done
                    </Pill>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {history.length ? (
        <section aria-labelledby="service-history" className="flex flex-col gap-3">
          <h2 id="service-history" className="font-display text-2xl font-semibold">
            History
          </h2>
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {history.map((h) => (
              // The day it was really done: for a service receipt, the day of the service (issue #22).
              <li key={h.id}>
                {h.reminderTitle}: done{now ? ` on ${shortDate(isoDate(localDateIn(new Date(h.at), zone)))}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {editing ? (
        <ItemEditor
          item={item}
          households={households}
          personId={personId}
          defaultHouseholdId={item.householdId}
          onClose={() => setEditing(false)}
          onSaved={(message) => {
            setEditing(false);
            toast(message);
          }}
        />
      ) : null}
      {adding ? (
        <ReminderEditor
          reminder={null}
          occurrence={null}
          history={[]}
          households={households}
          personId={personId}
          defaultHouseholdId={item.householdId}
          preset={{
            itemId: item.id,
            category: REMINDER_FOR[item.kind],
            title: REMINDER_FOR[item.kind] === "servicing" ? `${item.name} service` : `${item.name} renewal`,
            isPrivate: item.isPrivate,
          }}
          onClose={() => setAdding(false)}
          onSaved={(_household, message) => {
            setAdding(false);
            toast(message);
          }}
          onDeleted={() => setAdding(false)}
        />
      ) : null}
    </div>
  );
}
