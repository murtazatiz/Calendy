import "server-only";
import type { InviteRecord } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";

export interface Invite extends InviteRecord {
  id: string;
}

/** The Admin's invites, newest first (empty for anyone else). */
export async function getInvites(): Promise<Invite[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_invites");
  if (error) throw error;
  return data.map((i) => ({
    id: i.id,
    createdAt: i.created_at,
    expiresAt: i.expires_at,
    usedAt: i.used_at,
    revokedAt: i.revoked_at,
    usedByName: i.used_by_name,
    usedByUsername: i.used_by_username,
  }));
}
