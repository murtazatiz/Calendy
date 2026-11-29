import type { Database } from "@calendy/core";
import { createBrowserClient } from "@supabase/ssr";
import { supabaseKey, supabaseUrl } from "./env";

/** Supabase in the browser, signed in as the visitor (the session lives in cookies). */
export function createClient() {
  return createBrowserClient<Database>(supabaseUrl, supabaseKey);
}
