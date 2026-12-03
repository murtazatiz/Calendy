// Reminder rules: where a Reminder stands right now, for one person in their own time zone.
// Decisions: D-028 (carry over / Overdue / Passed), D-031 (medicines), D-047 (colours),
// D-060 and D-072 (Today's groups). Dates are calendar dates ("2026-12-07") and times are
// wall-clock times ("17:30"), read in the viewer's time zone (D-026).

import { type AlertOffset, type CategoryId, type WhenNotDone, whenNotDoneOf } from "./categories";
import { localDateIn } from "./today";

export interface ReminderFacts {
  category: CategoryId;
  /** The rules in force when they aren't the built-in Category's (issue #26): see RuleFacts. */
  whenNotDone?: WhenNotDone | null;
  alerts?: AlertOffset[] | null;
  important: boolean;
  /** "YYYY-MM-DD", or null for a to-do with no date. */
  dueDate: string | null;
  /** "HH:MM" (seconds are ignored), or null for any time that day. */
  dueTime: string | null;
  /** When it was marked Done (an ISO timestamp), or null. */
  doneAt: string | null;
}

export type Tone = "red" | "amber" | "blue" | "neutral" | "done";
/** Today's groups, in the order they appear (D-060, D-072, D-098). */
export const TODAY_GROUPS = ["needs", "today", "anytime", "coming", "later", "done"] as const;
export type TodayGroup = (typeof TODAY_GROUPS)[number];

export const TODAY_GROUP_LABELS: Record<TodayGroup, string> = {
  needs: "Needs attention",
  today: "Later today",
  anytime: "Anytime",
  coming: "Coming up · next 7 days",
  later: "Further ahead",
  done: "Done today",
};
export type State = "upcoming" | "today" | "undated" | "overdue" | "carried" | "missed" | "passed" | "done";

export interface ReminderStatus {
  state: State;
  tone: Tone;
  /** The words in the status pill, e.g. "Overdue 3 days". Colour never stands alone (D-047). */
  text: string;
  /** Where it sits in Today, or null when Today doesn't show it (Passed, Missed earlier, done earlier). */
  group: TodayGroup | null;
  /** Whole days late; 0 unless it's late. */
  daysLate: number;
}

/** Medicines count as Missed this long after their time (D-031). */
export const MISSED_AFTER_MINUTES = 120;
/** Today's "Coming up" covers the next 7 days (D-072). */
export const COMING_UP_DAYS = 7;

export function reminderStatus(r: ReminderFacts, now: Date, timeZone: string): ReminderStatus {
  const today = isoDate(localDateIn(now, timeZone));

  if (r.doneAt) {
    const doneDay = isoDate(localDateIn(new Date(r.doneAt), timeZone));
    return { state: "done", tone: "done", text: "Done", group: doneDay === today ? "done" : null, daysLate: 0 };
  }
  if (!r.dueDate) {
    return { state: "undated", tone: "neutral", text: "No date", group: "anytime", daysLate: 0 };
  }

  const whenNotDone = whenNotDoneOf(r);
  const late: Tone = r.important ? "red" : "amber";
  const diff = daysBetween(r.dueDate, today);

  if (diff < 0) {
    const ahead = -diff;
    return {
      state: "upcoming",
      tone: "neutral",
      text: ahead === 1 ? "Tomorrow" : `In ${ahead} days`,
      group: ahead <= COMING_UP_DAYS ? "coming" : "later",
      daysLate: 0,
    };
  }

  if (diff === 0) {
    const time = r.dueTime ? minutesOf(r.dueTime) : null;
    const nowMinutes = minutesIn(now, timeZone);
    if (whenNotDone === "pass" && time !== null && nowMinutes > time) {
      return { state: "passed", tone: "done", text: "Passed", group: null, daysLate: 0 };
    }
    if (whenNotDone === "missed" && time !== null && nowMinutes > time + MISSED_AFTER_MINUTES) {
      return { state: "missed", tone: late, text: `Missed at ${formatTime(r.dueTime!)}`, group: "needs", daysLate: 0 };
    }
    return {
      state: "today",
      tone: "blue",
      text: r.dueTime ? `Today, ${formatTime(r.dueTime)}` : "Today",
      group: "today",
      daysLate: 0,
    };
  }

  // Late: what happens depends on the Category.
  switch (whenNotDone) {
    case "carry":
      return { state: "carried", tone: late, text: `Carried over ${days(diff)}`, group: "needs", daysLate: diff };
    case "overdue":
      return { state: "overdue", tone: late, text: `Overdue ${days(diff)}`, group: "needs", daysLate: diff };
    case "pass":
      return { state: "passed", tone: "done", text: "Passed", group: null, daysLate: diff };
    case "missed":
      // A past dose stays Missed in its history; it never carries over (D-031).
      return { state: "missed", tone: late, text: "Missed", group: null, daysLate: diff };
  }
}

export interface Placed<T> {
  reminder: T;
  status: ReminderStatus;
}

export type TodayBoard<T> = Record<TodayGroup, Placed<T>[]>;

/** Sorts Reminders into Today's groups, each in a sensible order. */
export function todayBoard<T extends ReminderFacts & { title: string }>(
  reminders: readonly T[],
  now: Date,
  timeZone: string,
): TodayBoard<T> {
  const board: TodayBoard<T> = { needs: [], today: [], anytime: [], coming: [], later: [], done: [] };
  for (const reminder of reminders) {
    const status = reminderStatus(reminder, now, timeZone);
    if (status.group) board[status.group].push({ reminder, status });
  }
  const byTitle = (a: Placed<T>, b: Placed<T>) => a.reminder.title.localeCompare(b.reminder.title);
  const byWhen = (a: Placed<T>, b: Placed<T>) =>
    (a.reminder.dueDate ?? "").localeCompare(b.reminder.dueDate ?? "") ||
    (a.reminder.dueTime ?? "").localeCompare(b.reminder.dueTime ?? "") ||
    byTitle(a, b);
  board.needs.sort(
    (a, b) =>
      Number(a.status.tone !== "red") - Number(b.status.tone !== "red") ||
      b.status.daysLate - a.status.daysLate ||
      byWhen(a, b),
  );
  board.today.sort(byWhen);
  board.coming.sort(byWhen);
  board.later.sort(byWhen);
  board.anytime.sort(byTitle);
  board.done.sort((a, b) => (b.reminder.doneAt ?? "").localeCompare(a.reminder.doneAt ?? ""));
  return board;
}

/* ---------- small date and time helpers ---------- */

export function isoDate(d: { year: number; month: number; day: number }): string {
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

/** Days from `from` to `to` (both "YYYY-MM-DD"): positive when `to` is later. */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesIn(now: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(now);
    const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
    return get("hour") * 60 + get("minute");
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

/** "17:30" → "5:30 pm" (Indian convention, D-026). */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function days(n: number): string {
  return `${n} ${n === 1 ? "day" : "days"}`;
}
