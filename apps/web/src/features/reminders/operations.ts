import "server-only";
import { checkDraft, type ReminderDraft, resolveOccurrence, type SnoozeChoice, snoozeUntil } from "@calendy/core";
import type { createClient } from "@/lib/supabase/server";
import { REMINDER_COLUMNS, REMINDERS, toHistory, toReminder } from "./queries";

// Reminder work shared by the app's actions and the notification buttons (issue #13).
// Each runs as the signed-in person, so the database's access rules apply.

type Client = Awaited<ReturnType<typeof createClient>>;
export type Result = { ok: true; message?: string } | { ok: false; message: string; field?: keyof ReminderDraft };

const TRY_AGAIN = { ok: false, message: "Something went wrong. Check your connection and try again." } as const;
const GONE = { ok: false, message: "This Reminder was deleted, or made Private, by someone else." } as const;
const CHANGED = { ok: false, message: "Someone just changed this Reminder. Have another look and try again." } as const;

export async function resolveOccurrenceAs(
  supabase: Client,
  reminderId: string,
  occurrence: string,
  outcome: "done" | "skipped" | "moved",
  timeZone: string,
  oneOff: ReminderDraft | null = null,
  time: string | null = null,
): Promise<Result> {
  const { data: row, error } = await supabase.from(REMINDERS).select(REMINDER_COLUMNS).eq("id", reminderId).maybeSingle();
  if (error) return TRY_AGAIN;
  const reminder = row && toReminder(row);
  if (!reminder || !reminder.repeat || !reminder.dueDate) return GONE;

  let oneOffRow = null;
  if (oneOff) {
    const checked = checkDraft({ ...oneOff, repeats: false });
    if (!checked.ok) return { ok: false, message: checked.message, field: checked.field };
    oneOffRow = checked.value;
  }

  const { data: historyRows, error: historyError } = await supabase
    .from("reminder_history")
    .select("id, due_date, due_time, outcome, at, by")
    .eq("reminder_id", reminderId)
    .gte("due_date", reminder.dueDate);
  if (historyError) return TRY_AGAIN;
  const history = historyRows.flatMap((h) => toHistory(h) ?? []);

  const plan = resolveOccurrence(reminder, history, occurrence, outcome, new Date(), timeZone, time);
  const { error: saveError } = await supabase.rpc("resolve_occurrences", {
    reminder: reminderId,
    expected_due: reminder.dueDate,
    entries: plan.entries.map((e) => ({ due_date: e.dueDate, due_time: e.dueTime, outcome: e.outcome })),
    new_due: plan.newDue,
    one_off: oneOffRow ? { ...oneOffRow } : undefined,
  });
  if (saveError?.code === "P0003") return CHANGED;
  if (saveError) return TRY_AGAIN;
  return { ok: true };
}

/** Marks a Reminder (or one occurrence of a repeating one) Done. */
export async function markDoneAs(
  supabase: Client,
  reminderId: string,
  occurrence: string | null,
  timeZone: string,
  time: string | null = null,
): Promise<Result> {
  const { data: row } = await supabase.from("reminders").select("repeat_kind").eq("id", reminderId).maybeSingle();
  if (!row) return GONE;
  if (row.repeat_kind && occurrence) return resolveOccurrenceAs(supabase, reminderId, occurrence, "done", timeZone, null, time);
  const { data, error } = await supabase
    .from("reminders")
    .update({ done_at: new Date().toISOString() })
    .eq("id", reminderId)
    .select("id");
  if (error) return TRY_AGAIN;
  return data.length ? { ok: true } : GONE;
}

export async function snoozeAs(
  supabase: Client,
  reminderId: string,
  occurrence: string | null,
  choice: SnoozeChoice,
  timeZone: string,
): Promise<Result> {
  const until = snoozeUntil(choice, new Date(), timeZone);
  const { error } = await supabase.from("alert_snoozes").insert({ reminder_id: reminderId, occurrence, until: until.toISOString() });
  if (error?.code === "42501") return GONE;
  if (error) return TRY_AGAIN;
  const at = until.toLocaleString("en-IN", { timeZone, weekday: "short", hour: "numeric", minute: "2-digit" });
  return { ok: true, message: `Snoozed until ${at}` };
}
