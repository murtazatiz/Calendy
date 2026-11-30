// Alerts (issue #13, D-040, D-020, D-056, D-026): which notifications are due, to whom, and when.
// The server runs this every minute; each Alert has a key so it is sent exactly once.

import { category, type CategoryId } from "./categories";
import { addDays, fixedDatesBetween, type HistoryEntry, type SeriesFacts } from "./repeats";
import { daysBetween, formatTime, isoDate } from "./status";
import { localDateIn } from "./today";

/** When a Category's Alerts go off, relative to the due date (D-040). */
type Offset = { kind: "days"; days: number } | { kind: "hours"; hours: number };

const DEFAULT_ALERTS: Record<CategoryId, Offset[]> = {
  medicine: [{ kind: "days", days: 0 }],
  bill: [{ kind: "days", days: 3 }, { kind: "days", days: 0 }],
  appointment: [{ kind: "days", days: 1 }, { kind: "hours", hours: 1 }],
  servicing: [{ kind: "days", days: 7 }, { kind: "days", days: 0 }],
  warranty: [{ kind: "days", days: 30 }, { kind: "days", days: 7 }],
  renewal: [{ kind: "days", days: 30 }, { kind: "days", days: 7 }, { kind: "days", days: 1 }],
  chore: [{ kind: "days", days: 0 }],
  todo: [{ kind: "days", days: 0 }],
};

/** Alerts for Reminders without a time go off at this local time. */
export const DEFAULT_ALERT_TIME = "09:00";

export interface AlertReminder extends SeriesFacts {
  createdBy: string | null;
  assigneeId: string | null;
}

export interface DueAlert {
  /** Unique per Reminder, occurrence, Alert and person: the exactly-once key. */
  key: string;
  reminderId: string;
  occurrence: string;
  personId: string;
  fireAt: Date;
  title: string;
  body: string;
}

/** The moment a wall-clock time on a date happens in a time zone, e.g. 9:00 on 5 Dec in India. */
export function zonedTime(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wanted;
  // Two passes settle the zone's offset, including on days the clocks change.
  for (let i = 0; i < 2; i++) guess = wanted - offsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

function offsetMs(at: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    }).formatToParts(at);
    const get = (t: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
    return asUtc - Math.floor(at.getTime() / 60_000) * 60_000;
  } catch {
    return 0;
  }
}

/** Who gets a Reminder's Alerts: its Assignee and its creator, nobody else (D-056). */
export function alertRecipients(r: { createdBy: string | null; assigneeId: string | null }): string[] {
  return [...new Set([r.assigneeId, r.createdBy].filter((p): p is string => Boolean(p)))];
}

function whenText(occurrence: string, alertDay: string, time: string | null): string {
  const ahead = daysBetween(alertDay, occurrence);
  const at = time ? `, ${formatTime(time)}` : "";
  if (ahead === 0) return time ? `Today at ${formatTime(time)}` : "Due today";
  if (ahead === 1) return `Due tomorrow${at}`;
  return `Due in ${ahead} days${at}`;
}

/** Occurrences still to do whose Alerts could fall between the given dates. */
function openOccurrences(r: AlertReminder, history: readonly HistoryEntry[], fromDate: string, untilDate: string): string[] {
  if (!r.dueDate) return [];
  if (!r.repeat) return r.doneAt ? [] : [r.dueDate];
  if (r.repeat.kind === "rolling") return [r.dueDate];
  const resolved = new Set(history.map((e) => e.dueDate));
  const start = fromDate > r.dueDate ? fromDate : r.dueDate;
  return fixedDatesBetween(r.repeatAnchor ?? r.dueDate, r.repeat, start, untilDate, 400).filter((d) => !resolved.has(d));
}

/**
 * The Alerts due after `from` and up to `until`, for every Reminder given. `zones` holds each
 * person's time zone, so an 8 am Alert is 8 am wherever they are (D-026).
 */
export function alertsBetween(
  reminders: readonly AlertReminder[],
  history: Readonly<Record<string, readonly HistoryEntry[]>>,
  zones: ReadonlyMap<string, string>,
  from: Date,
  until: Date,
  fallbackZone = "Asia/Kolkata",
): DueAlert[] {
  const due: DueAlert[] = [];
  for (const r of reminders) {
    const offsets = DEFAULT_ALERTS[r.category];
    const followUp = category(r.category).whenNotDone === "overdue";
    for (const personId of alertRecipients(r)) {
      const zone = zones.get(personId) ?? fallbackZone;
      // Occurrences up to 31 days ahead (the earliest Alert is 30 days before), and a couple back for follow-ups.
      const fromDate = addDays(isoDate(localDateIn(from, zone)), -2);
      const untilDate = addDays(isoDate(localDateIn(until, zone)), 31);
      for (const occurrence of openOccurrences(r, history[r.id] ?? [], fromDate, untilDate)) {
        const time = r.dueTime ? r.dueTime.slice(0, 5) : null;
        const push = (alert: string, fireAt: Date, body: string) => {
          if (fireAt > from && fireAt <= until) {
            due.push({ key: `${r.id}:${occurrence}:${alert}:${personId}`, reminderId: r.id, occurrence, personId, fireAt, title: r.title, body });
          }
        };
        for (const offset of offsets) {
          if (offset.kind === "hours") {
            if (!time) continue;
            const at = new Date(zonedTime(occurrence, time, zone).getTime() - offset.hours * 3_600_000);
            push(`h${offset.hours}`, at, `In ${offset.hours} hour${offset.hours === 1 ? "" : "s"}, at ${formatTime(time)}`);
          } else {
            const day = addDays(occurrence, -offset.days);
            const at = zonedTime(day, time ?? DEFAULT_ALERT_TIME, zone);
            const body = r.category === "medicine" ? `Time to take it${time ? ` (${formatTime(time)})` : ""}` : whenText(occurrence, day, time);
            push(`d${offset.days}`, at, body);
          }
        }
        // The day after something becomes Overdue, one follow-up (D-020).
        if (followUp) {
          push("followup", zonedTime(addDays(occurrence, 1), DEFAULT_ALERT_TIME, zone), "Overdue since yesterday. Mark it Done once it’s sorted.");
        }
      }
    }
  }
  return due.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

/* ---------- Snooze (D-020) ---------- */

export type SnoozeChoice = "15m" | "1h" | "morning";

export const SNOOZE_CHOICES: readonly { id: SnoozeChoice; label: string }[] = [
  { id: "15m", label: "15 minutes" },
  { id: "1h", label: "1 hour" },
  { id: "morning", label: "Tomorrow morning" },
];

/** When a snoozed Alert comes back. "Tomorrow morning" is 8 am, the Morning summary's time (D-041). */
export function snoozeUntil(choice: SnoozeChoice, now: Date, timeZone: string): Date {
  if (choice === "15m") return new Date(now.getTime() + 15 * 60_000);
  if (choice === "1h") return new Date(now.getTime() + 60 * 60_000);
  return zonedTime(addDays(isoDate(localDateIn(now, timeZone)), 1), "08:00", timeZone);
}
