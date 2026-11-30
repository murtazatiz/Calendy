import { deviceTimeZone } from "@calendy/core";
import { type NextRequest, NextResponse } from "next/server";
import { markDoneAs, snoozeAs } from "@/features/reminders/operations";
import { createClient } from "@/lib/supabase/server";

// The buttons on a notification (issue #13): Done, or Snooze for an hour. The browser sends
// the person's own sign-in with the request, so the usual access rules apply.

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ ok: false, message: "Signed out" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    action?: string;
    reminderId?: string;
    occurrence?: string | null;
    time?: string | null;
  } | null;
  if (!body?.reminderId || (body.action !== "done" && body.action !== "snooze")) {
    return NextResponse.json({ ok: false, message: "Unknown action" }, { status: 400 });
  }
  const { data: profile } = await supabase.from("profiles").select("time_zone").eq("id", auth.user.id).maybeSingle();
  const zone = profile?.time_zone ?? deviceTimeZone();
  const result =
    body.action === "done"
      ? await markDoneAs(supabase, body.reminderId, body.occurrence ?? null, zone, body.time ?? null)
      : await snoozeAs(supabase, body.reminderId, body.occurrence ?? null, "1h", zone);
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
