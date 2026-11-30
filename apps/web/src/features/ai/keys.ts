import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { type AiProvider, isAiProvider, type KeyCheck } from "@calendy/core";
import { createAdminClient } from "@/lib/supabase/admin";

// AI keys on the server (issue #20, ADR 0002). Keys are encrypted with AES-256-GCM using a
// secret that lives in the server's settings, never in the database. Nothing here logs a key,
// and no function returns one to a browser.

function secret(): Buffer {
  const raw = process.env.AI_KEY_SECRET;
  const key = raw ? Buffer.from(raw, "base64") : null;
  if (!key || key.length !== 32) throw new Error("AI_KEY_SECRET must be 32 bytes, base64");
  return key;
}

export function encryptKey(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

export function decryptKey(stored: string): string {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

/** Pretend providers for local runs and tests (AI_PROVIDER_STUB=1): no real calls, no cost. */
export const usingStubProvider = () => process.env.AI_PROVIDER_STUB === "1";

/** Asks the provider whether a key works, with the cheapest call each offers (listing models). */
export async function checkKey(provider: AiProvider, key: string): Promise<KeyCheck> {
  if (usingStubProvider()) return key.includes("good") ? "ok" : "invalid";
  const request =
    provider === "anthropic"
      ? new Request("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } })
      : provider === "openai"
        ? new Request("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } })
        : new Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", { headers: { "x-goog-api-key": key } });
  try {
    const res = await fetch(request, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    if (res.ok || res.status === 429) return "ok";
    return res.status === 400 || res.status === 401 || res.status === 403 ? "invalid" : "unreachable";
  } catch {
    return "unreachable";
  }
}

export async function storeKey(personId: string, provider: AiProvider, key: string): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("ai_keys")
    .upsert({ person_id: personId, provider, secret: encryptKey(key) }, { onConflict: "person_id" });
  return !error;
}

export interface UsableKey {
  provider: AiProvider;
  apiKey: string;
  /** Whose key it is: the person's own, or a Member's shared with the Household (D-038). */
  ownerId: string;
  shared: boolean;
}

/** The key to use for someone's AI request in a Household: their own, or one shared with it. */
export async function keyFor(personId: string, householdId: string): Promise<UsableKey | null> {
  const db = createAdminClient();
  const { data: own } = await db.from("ai_keys").select("provider, secret").eq("person_id", personId).maybeSingle();
  if (own && isAiProvider(own.provider)) return { provider: own.provider, apiKey: decryptKey(own.secret), ownerId: personId, shared: false };
  // A shared key counts only for Members of that Household.
  const { data: member } = await db.from("household_members").select("person_id").eq("household_id", householdId).eq("person_id", personId).maybeSingle();
  if (!member) return null;
  const { data: shared } = await db
    .from("ai_keys")
    .select("person_id, provider, secret")
    .eq("shared_household_id", householdId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!shared || !isAiProvider(shared.provider)) return null;
  return { provider: shared.provider, apiKey: decryptKey(shared.secret), ownerId: shared.person_id, shared: true };
}
