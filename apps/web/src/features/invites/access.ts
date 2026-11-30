import "server-only";
import { type InviteStatus, isInviteStatus } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";
import { inviteTokenFromCookie } from "./cookie";

export type JoinAccess = { ok: true } | { ok: false; reason: Exclude<InviteStatus, "valid"> | "none" };

/**
 * Whether the signed-in person may set up an account (issue #4): they're the Admin, they
 * already used an invite, or the invite link they opened still works.
 */
export async function joinAccess(): Promise<JoinAccess> {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("may_join");
  if (allowed) return { ok: true };
  const token = await inviteTokenFromCookie();
  if (!token) return { ok: false, reason: "none" };
  const { data } = await supabase.rpc("invite_status", { token });
  const status = isInviteStatus(data) ? data : "unknown";
  return status === "valid" ? { ok: true } : { ok: false, reason: status };
}
