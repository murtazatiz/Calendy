"use server";

import { cleanAiKey, isAiProvider, keyCheckMessage } from "@calendy/core";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checkKey, storeKey } from "./keys";

// AI key settings (issue #20). The key travels from the browser to here once, is checked and
// encrypted, and is never sent back.

export type Outcome = { ok: true; message: string } | { ok: false; message: string };

export async function saveAiKey(provider: string, input: string): Promise<Outcome> {
  if (!isAiProvider(provider)) return { ok: false, message: "Pick Claude, ChatGPT or Gemini." };
  const cleaned = cleanAiKey(input);
  if (!cleaned.ok) return cleaned;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "You’ve been signed out. Sign in again to carry on." };
  const check = await checkKey(provider, cleaned.key);
  if (check !== "ok") return { ok: false, message: keyCheckMessage(check, provider) };
  if (!(await storeKey(auth.user.id, provider, cleaned.key))) return { ok: false, message: "Couldn’t save the key. Try again." };
  refresh();
  return { ok: true, message: "Saved. Calendy will never show this key again." };
}

export async function shareAiKey(householdId: string | null): Promise<Outcome> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "You’ve been signed out. Sign in again to carry on." };
  const { error } = await supabase.from("ai_keys").update({ shared_household_id: householdId }).eq("person_id", auth.user.id);
  if (error) return { ok: false, message: "You can only share your key with your own Households." };
  refresh();
  return { ok: true, message: householdId ? "Shared." : "No longer shared." };
}

export async function removeAiKey(): Promise<Outcome> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "You’ve been signed out. Sign in again to carry on." };
  const { error } = await supabase.from("ai_keys").delete().eq("person_id", auth.user.id);
  if (error) return { ok: false, message: "Couldn’t remove the key. Try again." };
  refresh();
  return { ok: true, message: "Removed. Calendy no longer has your key." };
}
