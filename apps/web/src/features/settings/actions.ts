"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Weeks start on Sunday (0) or Monday (1), for this person in both apps (D-072). */
export async function setWeekStart(weekStart: 0 | 1): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user || (weekStart !== 0 && weekStart !== 1)) return { ok: false };
  const { error } = await supabase.from("profiles").update({ week_start: weekStart }).eq("id", auth.user.id);
  if (error) return { ok: false };
  refresh();
  return { ok: true };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The Morning summary and quiet hours (issue #15, D-041). */
export async function setAlertSettings(input: {
  summaryOn: boolean;
  summaryTime: string;
  quietOn: boolean;
  quietStart: string;
  quietEnd: string;
}): Promise<{ ok: boolean; message?: string }> {
  if (![input.summaryTime, input.quietStart, input.quietEnd].every((t) => TIME.test(t))) {
    return { ok: false, message: "Pick times like 8:00 am." };
  }
  if (input.quietOn && input.quietStart === input.quietEnd) {
    return { ok: false, message: "Quiet hours need different start and end times." };
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "You’ve been signed out. Sign in again to carry on." };
  const { error } = await supabase
    .from("profiles")
    .update({
      summary_on: input.summaryOn,
      summary_time: input.summaryTime,
      quiet_on: input.quietOn,
      quiet_start: input.quietStart,
      quiet_end: input.quietEnd,
    })
    .eq("id", auth.user.id);
  if (error) return { ok: false, message: "Couldn’t save that. Try again." };
  refresh();
  return { ok: true };
}
