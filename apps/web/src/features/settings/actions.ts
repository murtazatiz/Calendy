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
