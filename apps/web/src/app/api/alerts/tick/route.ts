import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { type Sender, sendDueAlerts, webPushSender } from "@/features/alerts/dispatch";

// Called every minute by the database's scheduled job (issue #13). Only callers holding the
// shared secret get in.

function authorised(request: NextRequest): boolean {
  const secret = process.env.ALERTS_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(given);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** For the automatic tests only: a pretend sender that delivers to nobody. */
const pretendSender: Sender = async () => "ok";

export async function POST(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  const testing = process.env.ALERTS_ALLOW_TEST_CLOCK === "1";
  const at = request.nextUrl.searchParams.get("now");
  const now = testing && at ? new Date(at) : new Date();
  const sender = testing && request.nextUrl.searchParams.get("fake") === "1" ? pretendSender : webPushSender;
  // Tests can limit a run to one Reminder, so runs in parallel don't take each other's Alerts.
  const only = testing ? (request.nextUrl.searchParams.get("only") ?? undefined) : undefined;
  const sent = await sendDueAlerts(now, sender, only);
  return NextResponse.json({ at: now.toISOString(), sent: testing ? sent : sent.length });
}
