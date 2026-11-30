"use server";

import { createClient } from "@/lib/supabase/server";

/** Remembers this browser so Alerts reach it (issue #13). */
export async function savePushSubscription(input: {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent: string;
}): Promise<{ ok: boolean }> {
  if (!input.endpoint.startsWith("https://") || !input.p256dh || !input.auth) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    endpoint: input.endpoint,
    p256dh: input.p256dh,
    auth: input.auth,
    user_agent: input.userAgent,
  });
  return { ok: !error };
}

export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return { ok: !error };
}

/** Keeps the person's time zone current, so Alerts follow them when they travel (D-026). */
export async function setTimeZone(timeZone: string): Promise<void> {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
  } catch {
    return;
  }
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  await supabase.from("profiles").update({ time_zone: timeZone }).eq("id", auth.user.id);
}
