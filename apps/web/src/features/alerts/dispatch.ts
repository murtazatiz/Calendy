import "server-only";
import {
  addDays,
  type AlertReminder,
  type AlertSettings,
  alertsBetween,
  type DueAlert,
  type HistoryEntry,
  isoDate,
  localDateIn,
  summaryItemsFor,
  summaryText,
  summaryTime,
} from "@calendy/core";
import webPush from "web-push";
import { REMINDER_COLUMNS, toHistory, toReminder } from "@/features/reminders/queries";
import { createAdminClient } from "@/lib/supabase/admin";

// The Alert sender (issue #13, ADR 0003, D-106). Every minute it works out which Alerts fell
// due in the last half hour, claims each one in the Alert log (so it's sent exactly once,
// even if two runs overlap), and sends it to every browser the person turned Alerts on in.

/** How far back each run looks, so a missed minute or two still gets its Alerts out. */
export const LOOK_BACK_MS = 30 * 60_000;

export interface Sent {
  key: string;
  personId: string;
  username: string;
  title: string;
  body: string;
  browsers: number;
}

export type Sender = (subscription: { endpoint: string; p256dh: string; auth: string }, payload: string) => Promise<"ok" | "gone" | "failed">;

/** Sends one notification through the browser's push service. */
export const webPushSender: Sender = async (subscription, payload) => {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return "failed";
  try {
    await webPush.sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      payload,
      { TTL: 60 * 60, urgency: "high", vapidDetails: { subject: process.env.VAPID_SUBJECT ?? "https://calendy-eight.vercel.app", publicKey, privateKey } },
    );
    return "ok";
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "gone" : "failed";
  }
};

export async function sendDueAlerts(now: Date, sender: Sender, only?: string): Promise<Sent[]> {
  const db = createAdminClient();
  const from = new Date(now.getTime() - LOOK_BACK_MS);
  const day = isoDate(localDateIn(now, "UTC"));

  // Reminders whose Alerts could be due, or that belong in a Morning summary: repeats, and
  // one-offs not done that are due within the next month or are already late.
  let query = db
    .from("reminders")
    .select(REMINDER_COLUMNS)
    .not("due_date", "is", null)
    .or(`repeat_kind.not.is.null,and(done_at.is.null,due_date.lte.${addDays(day, 32)})`);
  if (only) query = query.eq("id", only);
  const { data: rows, error } = await query;
  if (error) throw error;
  const reminders: AlertReminder[] = rows.flatMap((r) => {
    const reminder = toReminder(r);
    return reminder ? [{ ...reminder, createdBy: reminder.createdBy, assigneeId: reminder.assigneeId }] : [];
  });

  const repeatIds = reminders.filter((r) => r.repeat).map((r) => r.id);
  const history: Record<string, HistoryEntry[]> = {};
  if (repeatIds.length) {
    const { data: historyRows, error: historyError } = await db
      .from("reminder_history")
      .select("id, reminder_id, due_date, due_time, outcome, at, by")
      .in("reminder_id", repeatIds)
      .gte("due_date", addDays(day, -3));
    if (historyError) throw historyError;
    for (const row of historyRows) {
      const entry = toHistory(row);
      if (entry) (history[row.reminder_id] ??= []).push(entry);
    }
  }

  // Snoozed Alerts coming back now.
  let snoozeQuery = db
    .from("alert_snoozes")
    .select("id, person_id, reminder_id, occurrence, until, reminders(title)")
    .gt("until", from.toISOString())
    .lte("until", now.toISOString());
  if (only) snoozeQuery = snoozeQuery.eq("reminder_id", only);
  const { data: snoozes, error: snoozeError } = await snoozeQuery;
  if (snoozeError) throw snoozeError;

  const people = new Set<string>([
    ...reminders.flatMap((r) => [r.createdBy, r.assigneeId].filter((p): p is string => Boolean(p))),
    ...snoozes.map((s) => s.person_id),
  ]);
  const { data: profiles, error: profileError } = await db
    .from("profiles")
    .select("id, username, time_zone, summary_on, summary_time, quiet_on, quiet_start, quiet_end")
    .in("id", [...people]);
  if (profileError) throw profileError;
  const settings = new Map<string, AlertSettings>(
    profiles.map((p) => [
      p.id,
      {
        timeZone: p.time_zone,
        summaryOn: p.summary_on,
        summaryTime: p.summary_time.slice(0, 5),
        quietOn: p.quiet_on,
        quietStart: p.quiet_start.slice(0, 5),
        quietEnd: p.quiet_end.slice(0, 5),
      },
    ]),
  );
  const usernames = new Map(profiles.map((p) => [p.id, p.username]));

  // Morning summaries whose time fell in this run (D-041): one per person per local day.
  const summaries: DueAlert[] = [];
  for (const [personId, s] of settings) {
    if (!s.summaryOn) continue;
    const date = isoDate(localDateIn(now, s.timeZone));
    for (const d of [addDays(date, -1), date]) {
      const at = summaryTime(d, s);
      if (at <= from || at > now) continue;
      const text = summaryText(summaryItemsFor(personId, reminders, history, at, s.timeZone));
      if (text) summaries.push({ key: `summary:${personId}:${d}`, reminderId: "", occurrence: "", personId, fireAt: at, ...text });
    }
  }

  const due: DueAlert[] = [
    ...summaries,
    ...alertsBetween(reminders, history, settings, from, now),
    ...snoozes.map((s) => ({
      key: `snooze:${s.id}`,
      reminderId: s.reminder_id,
      occurrence: s.occurrence ?? "",
      personId: s.person_id,
      fireAt: new Date(s.until),
      title: s.reminders?.title ?? "Reminder",
      body: "Snoozed earlier. Still to do.",
    })),
  ];
  if (due.length === 0) return [];

  // Claim each Alert: only the run that writes the log entry sends it.
  const { data: claimed, error: claimError } = await db
    .from("alert_log")
    .upsert(
      due.map((a) => ({ key: a.key, reminder_id: a.reminderId || null, person_id: a.personId, fire_at: a.fireAt.toISOString() })),
      { onConflict: "key", ignoreDuplicates: true },
    )
    .select("key");
  if (claimError) throw claimError;
  const mine = new Set(claimed.map((c) => c.key));
  const toSend = due.filter((a) => mine.has(a.key));
  if (toSend.length === 0) return [];

  const { data: subscriptions, error: subscriptionError } = await db
    .from("push_subscriptions")
    .select("id, person_id, endpoint, p256dh, auth")
    .in("person_id", [...new Set(toSend.map((a) => a.personId))]);
  if (subscriptionError) throw subscriptionError;

  const sent: Sent[] = [];
  for (const alert of toSend) {
    const payload = JSON.stringify({
      title: alert.title,
      body: alert.body,
      tag: alert.key,
      reminderId: alert.reminderId || null,
      occurrence: alert.occurrence || null,
      url: "/today",
    });
    let browsers = 0;
    for (const subscription of subscriptions.filter((s) => s.person_id === alert.personId)) {
      const result = await sender(subscription, payload);
      if (result === "ok") browsers++;
      if (result === "gone") await db.from("push_subscriptions").delete().eq("id", subscription.id);
    }
    if (browsers) await db.from("alert_log").update({ delivered: browsers }).eq("key", alert.key);
    sent.push({ key: alert.key, personId: alert.personId, username: usernames.get(alert.personId) ?? "", title: alert.title, body: alert.body, browsers });
  }
  return sent;
}
