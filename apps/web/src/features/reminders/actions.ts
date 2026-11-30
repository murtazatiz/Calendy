"use server";

import { checkDraft, type ReminderDraft } from "@calendy/core";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Reminder actions (issues #6 and #7). The database checks who may do what (and stamps
// who marked it Done, and when); these explain any refusal in plain words.

export type Outcome = { ok: true } | { ok: false; message: string; field?: keyof ReminderDraft };

const TRY_AGAIN: Outcome = { ok: false, message: "Something went wrong. Check your connection and try again." };
const GONE: Outcome = { ok: false, message: "This Reminder was deleted, or made Private, by someone else." };

export async function saveReminder(id: string | null, draft: ReminderDraft): Promise<Outcome> {
  const checked = checkDraft(draft);
  if (!checked.ok) return { ok: false, message: checked.message, field: checked.field };
  const supabase = await createClient();

  const { data, error } = id
    ? await supabase.from("reminders").update(checked.value).eq("id", id).select("id")
    : await supabase.from("reminders").insert(checked.value).select("id");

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

export async function deleteReminder(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}
