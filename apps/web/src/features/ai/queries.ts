import "server-only";
import { type AiProvider, isAiProvider } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";

export interface AiKeyStatus {
  /** The person's own key: which provider, where it's shared, when saved. Never the key. */
  own: { provider: AiProvider; sharedHouseholdId: string | null; savedAt: string } | null;
  /** Keys others share with the person's Households. */
  shared: { householdId: string; provider: AiProvider; ownerName: string; ownerId: string }[];
}

export async function getAiKeyStatus(): Promise<AiKeyStatus> {
  const supabase = await createClient();
  const [{ data: own }, { data: shared }] = await Promise.all([
    supabase.from("ai_keys").select("provider, shared_household_id, updated_at").maybeSingle(),
    supabase.rpc("shared_ai_keys"),
  ]);
  return {
    own: own && isAiProvider(own.provider) ? { provider: own.provider, sharedHouseholdId: own.shared_household_id, savedAt: own.updated_at } : null,
    shared: (shared ?? []).flatMap((s) =>
      isAiProvider(s.provider) ? [{ householdId: s.household_id, provider: s.provider, ownerName: s.owner_name, ownerId: s.owner_id }] : [],
    ),
  };
}
