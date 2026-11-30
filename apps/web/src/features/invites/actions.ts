"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// The Admin's invite actions (issue #4). The database checks that the caller is the Admin.

export async function createInvite(): Promise<{ ok: true; token: string } | { ok: false; message: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite");
  if (error?.code === "42501") return { ok: false, message: "Only Calendy’s Admin can invite people." };
  if (error || !data) return { ok: false, message: "Something went wrong. Check your connection and try again." };
  refresh();
  return { ok: true, token: data };
}

export async function revokeInvite(id: string): Promise<{ ok: boolean; message?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invite", { invite: id });
  if (error) return { ok: false, message: "Couldn’t cancel that link. Try again." };
  refresh();
  return { ok: true };
}
