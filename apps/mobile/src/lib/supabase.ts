// The session is kept in expo-sqlite's localStorage, as Expo's Supabase guide recommends,
// so people stay signed in across app launches.
import "expo-sqlite/localStorage/install";
import type { Database } from "@calendy/core";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

// Written out in full so Expo can inline them at build time.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error(
    "EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set. " +
      'Run "pnpm env:local" from the repository root, or copy apps/mobile/.env.example to apps/mobile/.env.local.',
  );
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    // There's no browser address bar on a phone to read a session from.
    detectSessionInUrl: false,
  },
});

// Only refresh the session while the app is on screen.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
