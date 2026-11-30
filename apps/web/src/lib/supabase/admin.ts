import "server-only";
import type { Database } from "@calendy/core";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

/**
 * The server's own database access, past the access rules. Only for work that isn't one
 * person's, such as sending everyone's Alerts. Never reaches a browser.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
