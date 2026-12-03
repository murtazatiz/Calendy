import "server-only";
import { type AlertOffset, type CategoryId, type ChosenWhenNotDone, cleanAlerts, type HistoryEntry, isCategory, isChosenWhenNotDone, isOutcome, isRepeatKind, isRepeatUnit, type Repeat } from "@calendy/core";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export interface Reminder {
  id: string;
  householdId: string;
  createdBy: string | null;
  assigneeId: string | null;
  isPrivate: boolean;
  title: string;
  notes: string | null;
  category: CategoryId;
  important: boolean;
  /** For a repeating Reminder, its earliest occurrence not yet Done, Skipped or Missed. */
  dueDate: string | null;
  dueTime: string | null;
  doneAt: string | null;
  doneBy: string | null;
  repeat: Repeat | null;
  repeatAnchor: string | null;
  /** Medicines (issues #16 and #17). */
  dose: string | null;
  doseTimes: string[] | null;
  stock: number | null;
  stockSetAt: string | null;
  repeatUntil: string | null;
  firstDoseAfter: string | null;
  /** What a Bill or Renewal costs (issue #22). */
  amount: number | null;
  currency: string | null;
  /** One of the Household's own Categories (issue #26), and its name. */
  customCategoryId: string | null;
  categoryName: string | null;
  /** The rules in force when they aren't the built-in Category's: its own change, else its Category's. */
  whenNotDone: ChosenWhenNotDone | null;
  alerts: AlertOffset[] | null;
  /** What was changed on just this Reminder (D-028), for its form. */
  whenNotDoneOverride: ChosenWhenNotDone | null;
  alertsOverride: AlertOffset[] | null;
}

export const REMINDER_COLUMNS =
  "id, household_id, created_by, assignee_id, is_private, title, notes, category, important, due_date, due_time, done_at, done_by, repeat_kind, repeat_every, repeat_unit, repeat_anchor, dose, dose_times, stock, stock_set_at, repeat_until, first_dose_after, amount, currency, custom_category_id, alert_offsets, when_not_done, rule_when_not_done, rule_alerts, category_name";

/** Reminders with the rules in force worked out (supabase/migrations: reminders_with_rules). */
export const REMINDERS = "reminders_with_rules";

type Row = {
  id: string;
  household_id: string;
  created_by: string | null;
  assignee_id: string | null;
  is_private: boolean;
  title: string;
  notes: string | null;
  category: string;
  important: boolean;
  due_date: string | null;
  due_time: string | null;
  done_at: string | null;
  done_by: string | null;
  repeat_kind: string | null;
  repeat_every: number | null;
  repeat_unit: string | null;
  repeat_anchor: string | null;
  dose: string | null;
  dose_times: string[] | null;
  stock: number | null;
  stock_set_at: string | null;
  repeat_until: string | null;
  first_dose_after: string | null;
  amount: number | null;
  currency: string | null;
  custom_category_id: string | null;
  alert_offsets: unknown;
  when_not_done: string | null;
  rule_when_not_done: string | null;
  rule_alerts: unknown;
  category_name: string | null;
};

export function toReminder(r: Row): Reminder | null {
  if (!isCategory(r.category)) return null;
  const repeat =
    isRepeatKind(r.repeat_kind) && isRepeatUnit(r.repeat_unit) && r.repeat_every
      ? { kind: r.repeat_kind, every: r.repeat_every, unit: r.repeat_unit }
      : null;
  return {
    id: r.id,
    householdId: r.household_id,
    createdBy: r.created_by,
    assigneeId: r.assignee_id,
    isPrivate: r.is_private,
    title: r.title,
    notes: r.notes,
    category: r.category,
    important: r.important,
    dueDate: r.due_date,
    dueTime: r.due_time,
    doneAt: r.done_at,
    doneBy: r.done_by,
    repeat,
    repeatAnchor: r.repeat_anchor,
    dose: r.dose,
    doseTimes: r.dose_times?.map((t) => t.slice(0, 5)) ?? null,
    stock: r.stock,
    stockSetAt: r.stock_set_at,
    repeatUntil: r.repeat_until,
    firstDoseAfter: r.first_dose_after,
    amount: r.amount === null ? null : Number(r.amount),
    currency: r.currency,
    customCategoryId: r.custom_category_id,
    categoryName: r.category_name,
    whenNotDone: isChosenWhenNotDone(r.rule_when_not_done) ? r.rule_when_not_done : null,
    alerts: r.rule_alerts == null ? null : cleanAlerts(r.rule_alerts),
    whenNotDoneOverride: isChosenWhenNotDone(r.when_not_done) ? r.when_not_done : null,
    alertsOverride: r.alert_offsets == null ? null : cleanAlerts(r.alert_offsets),
  };
}

export function toHistory(h: {
  id: string | null;
  due_date: string | null;
  due_time: string | null;
  outcome: string | null;
  at: string | null;
  by: string | null;
}): HistoryEntry | null {
  if (!h.id || !h.due_date || !h.at || !isOutcome(h.outcome)) return null;
  return { id: h.id, dueDate: h.due_date, dueTime: h.due_time, outcome: h.outcome, at: h.at, by: h.by };
}

export interface TodayData {
  reminders: Reminder[];
  /** Recent and out-of-order history of repeating Reminders, by Reminder. */
  history: Record<string, HistoryEntry[]>;
}

/**
 * The Reminders the signed-in person can see (the database applies the visibility rule),
 * leaving out one-offs done more than 8 days ago, plus the history the views need.
 */
export async function getToday(): Promise<TodayData> {
  await connection();
  // Today needs today's Done things; the List shows the last 7 days (with a day's margin for time zones).
  const since = new Date(Date.now() - 8 * 86_400_000).toISOString();
  const supabase = await createClient();
  const [{ data, error }, { data: historyRows, error: historyError }] = await Promise.all([
    supabase.from(REMINDERS).select(REMINDER_COLUMNS).or(`done_at.is.null,done_at.gte."${since}"`).order("created_at"),
    supabase.from("current_history").select("id, reminder_id, due_date, due_time, outcome, at, by"),
  ]);
  if (error) throw error;
  if (historyError) throw historyError;
  const history: Record<string, HistoryEntry[]> = {};
  for (const row of historyRows) {
    const entry = toHistory(row);
    if (entry && row.reminder_id) (history[row.reminder_id] ??= []).push(entry);
  }
  return { reminders: data.flatMap((r) => toReminder(r) ?? []), history };
}

/** One Reminder the signed-in person can see, with its recent history (for links to it, issue #25). */
export async function getReminder(id: string): Promise<{ reminder: Reminder; history: HistoryEntry[] } | null> {
  await connection();
  const supabase = await createClient();
  const [{ data: row }, { data: historyRows }] = await Promise.all([
    supabase.from(REMINDERS).select(REMINDER_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("current_history").select("id, reminder_id, due_date, due_time, outcome, at, by").eq("reminder_id", id),
  ]);
  const reminder = row ? toReminder(row) : null;
  if (!reminder) return null;
  return { reminder, history: (historyRows ?? []).flatMap((h) => toHistory(h) ?? []) };
}
