"use client";

import { category, describeRepeat, formatAmount, formatTime, shortDate } from "@calendy/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast";
import type { Household } from "@/features/households/queries";
import type { HistoryEntry } from "@calendy/core";
import type { Reminder } from "./queries";
import { ReminderEditor } from "./reminder-editor";

/** A Reminder on its own page (issue #25): its details, with the usual form open to change it. */
export function ReminderPage({ reminder, history, households, personId }: { reminder: Reminder; history: HistoryEntry[]; households: Household[]; personId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(true);
  const household = households.find((h) => h.id === reminder.householdId);
  const when = reminder.dueDate ? `${shortDate(reminder.dueDate)}${reminder.dueTime ? `, ${formatTime(reminder.dueTime.slice(0, 5))}` : ""}` : "No date";
  const details = [
    category(reminder.category).label,
    when,
    reminder.repeat ? describeRepeat(reminder.repeat) : null,
    reminder.amount !== null ? formatAmount(reminder.amount, reminder.currency ?? "INR") : null,
    households.length > 1 ? household?.name : null,
    reminder.doneAt ? "Done" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href="/today" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
          ← Today
        </Link>
        <h1 className="font-display text-[2.4rem] leading-tight font-semibold break-words">{reminder.title}</h1>
        <p className="text-muted">{details}</p>
        {reminder.notes ? <p className="mt-2 whitespace-pre-line">{reminder.notes}</p> : null}
      </header>
      <div>
        <Button type="button" label="Open" onClick={() => setEditing(true)} />
      </div>
      {editing ? (
        <ReminderEditor
          reminder={reminder}
          occurrence={null}
          history={history}
          households={households}
          personId={personId}
          defaultHouseholdId={reminder.householdId}
          onClose={() => setEditing(false)}
          onSaved={(_householdId, message) => {
            setEditing(false);
            toast(message);
            router.refresh();
          }}
          onDeleted={(deleted) => {
            toast(`Deleted: ${deleted.title}`);
            router.push("/today");
          }}
        />
      ) : null}
    </>
  );
}
