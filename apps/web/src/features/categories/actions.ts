"use server";

import { type CategoryDraft, checkCustomCategory } from "@calendy/core";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// A Household's own Categories (issue #26, D-040). Any Member can add, change or remove them;
// the database checks they're a Member.

export type Outcome = { ok: true } | { ok: false; message: string; field?: keyof CategoryDraft };

const TRY_AGAIN = { ok: false, message: "Something went wrong. Check your connection and try again." } as const;

export async function saveCategory(householdId: string, id: string | null, draft: CategoryDraft): Promise<Outcome> {
  const supabase = await createClient();
  const { data: others } = await supabase.from("categories").select("id, name").eq("household_id", householdId);
  const checked = checkCustomCategory(
    draft,
    (others ?? []).filter((c) => c.id !== id).map((c) => c.name),
  );
  if (!checked.ok) return checked;
  const value = { ...checked.value, alert_offsets: checked.value.alert_offsets.map((o) => ({ ...o })) };
  const { error } = id
    ? await supabase.from("categories").update(value).eq("id", id)
    : await supabase.from("categories").insert({ ...value, household_id: householdId });
  if (error?.code === "23505") return { ok: false, field: "name", message: "There’s already a Category with that name." };
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}

/** How many Reminders use a Category, Private ones included (just the number). */
export async function categoryUses(id: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("category_uses", { p_category: id });
  return data ?? 0;
}

/** Removes a Category, moving its Reminders to `moveTo`: a built-in Category, or "custom:<id>". */
export async function removeCategory(id: string, moveTo: string): Promise<Outcome> {
  const supabase = await createClient();
  const custom = moveTo.startsWith("custom:") ? moveTo.slice(7) : null;
  const { error } = await supabase.rpc("remove_category", {
    p_category: id,
    p_move_to: custom ? undefined : moveTo,
    p_move_to_custom: custom ?? undefined,
  });
  if (error) return error.code === "22023" ? { ok: false, message: "Pick a Category to move its Reminders to." } : TRY_AGAIN;
  refresh();
  return { ok: true };
}
