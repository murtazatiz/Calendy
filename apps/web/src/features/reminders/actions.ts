"use server";

import { type CleanReminder, checkDraft, deviceTimeZone, type ReminderDraft, type SnoozeChoice } from "@calendy/core";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { resolveOccurrenceAs, snoozeAs } from "./operations";

// Reminder actions (issues #6, #7 and #9). The database checks who may do what (and stamps
// who did something, and when); these explain any refusal in plain words.

export type Outcome = { ok: true } | { ok: false; message: string; field?: keyof ReminderDraft };

const TRY_AGAIN: Outcome = { ok: false, message: "Something went wrong. Check your connection and try again." };
const GONE: Outcome = { ok: false, message: "This Reminder was deleted, or made Private, by someone else." };

/** A time zone name the browser sent, or India's when it isn't one (D-026). */
function zone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return timeZone;
  } catch {
    return deviceTimeZone();
  }
}

/**
 * Adds a Reminder, or changes one. For a repeating Reminder this changes it and all future
 * occurrences; `occurrence` is the one being looked at, so a new date restarts the repeat there.
 */
export async function saveReminder(id: string | null, draft: ReminderDraft, occurrence: string | null = null): Promise<Outcome> {
  const checked = checkDraft(draft);
  if (!checked.ok) return { ok: false, message: checked.message, field: checked.field };
  const supabase = await createClient();
  const value = checked.value;

  // Keep a repeat's place unless its date was changed here.
  const update: Omit<CleanReminder, "due_date"> & { due_date?: string | null; repeat_anchor?: string | null } = { ...value };
  if (id && value.repeat_kind && occurrence) {
    if (value.due_date === occurrence) delete update.due_date;
    else update.repeat_anchor = value.due_date;
  } else if (id && value.repeat_kind) {
    update.repeat_anchor = value.due_date;
  }

  const { data, error } = id
    ? await supabase.from("reminders").update(update).eq("id", id).select("id")
    : await supabase.from("reminders").insert(value).select("id");

  if (error?.code === "42501") {
    return { ok: false, message: "Only Members of that Household can be given it, and only its creator can make it Private." };
  }
  if (error) return TRY_AGAIN;
  if (!data.length) return GONE;
  refresh();
  return { ok: true };
}

export async function setDone(id: string, done: boolean): Promise<Outcome> {
  const supabase = await createClient();
  // The database replaces this time with its own clock and records who did it.
  const { data, error } = await supabase
    .from("reminders")
    .update({ done_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id");
  if (error) return TRY_AGAIN;
  if (!data.length) return GONE;
  refresh();
  return { ok: true };
}

/**
 * Done, Skip, or "change just this one" for one occurrence of a repeating Reminder (issue #9).
 * The shared Reminder rules work out what to record and when it's next due.
 */
export async function resolveOne(
  reminderId: string,
  occurrence: string,
  outcome: "done" | "skipped" | "moved",
  timeZone: string,
  oneOff: ReminderDraft | null = null,
  time: string | null = null,
): Promise<Outcome> {
  const result = await resolveOccurrenceAs(await createClient(), reminderId, occurrence, outcome, zone(timeZone), oneOff, time);
  if (result.ok) refresh();
  return result;
}

/** Snoozes an Alert (D-020): it comes back later; the Reminder's date stays as it is. */
export async function snoozeAlert(reminderId: string, occurrence: string | null, choice: SnoozeChoice, timeZone: string) {
  const result = await snoozeAs(await createClient(), reminderId, occurrence, choice, zone(timeZone));
  if (result.ok) refresh();
  return result;
}

/** Undoes a Done (or Skip) on a repeating Reminder's occurrence. */
export async function undoOne(historyId: string): Promise<Outcome> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("undo_occurrence", { entry: historyId });
  if (error?.code === "P0002") {
    refresh();
    return { ok: true };
  }
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}

export async function deleteReminder(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}
