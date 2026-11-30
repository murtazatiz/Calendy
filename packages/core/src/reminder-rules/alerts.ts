// Alerts (issue #13, D-040, D-020, D-056, D-026): which notifications are due, to whom, and when.
// The server runs this every minute; each Alert has a key so it is sent exactly once.

import { category, type CategoryId } from "./categories";
import { addDays, doseTimesOf, doseTimesOn, fixedDatesBetween, type HistoryEntry, occurrencesToShow, type SeriesFacts } from "./repeats";
import { daysBetween, formatTime, isoDate, MISSED_AFTER_MINUTES, reminderStatus } from "./status";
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

/** A dose not marked Done gets a follow-up Alert this long after its time (D-031). */
export const MEDICINE_FOLLOW_UP_MINUTES = 30;

/** Alerts for Reminders without a time go off at this local time. */
export const DEFAULT_ALERT_TIME = "09:00";

export interface AlertReminder extends SeriesFacts {
  createdBy: string | null;
  assigneeId: string | null;
  /** Doses left, for medicines that track Stock (D-042). */
  stock?: number | null;
  /** When the Stock was last set by hand, so each refill gets its own reorder Alert. */
  stockSetAt?: string | null;
  /** e.g. "1 tablet, 5 mg", shown in the dose Alert. */
  dose?: string | null;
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
  /** Which dose, for a medicine taken several times a day. */
  time?: string | null;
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
  const last = r.repeatUntil && r.repeatUntil < untilDate ? r.repeatUntil : untilDate;
  if (r.repeat.kind === "rolling") return r.dueDate <= last ? [r.dueDate] : [];
  const start = fromDate > r.dueDate ? fromDate : r.dueDate;
  const dates = fixedDatesBetween(r.repeatAnchor ?? r.dueDate, r.repeat, start, last, 400);
  // A medicine with several doses a day is resolved dose by dose, further down.
  if (doseTimesOf(r)) return dates;
  const resolved = new Set(history.map((e) => e.dueDate));
  return dates.filter((d) => !resolved.has(d));
}

/** Doses per day, for working out when Stock runs low (D-042). */
export function dosesPerDay(r: SeriesFacts): number {
  const perDate = doseTimesOf(r)?.length ?? 1;
  if (!r.repeat) return perDate;
  const days = { day: 1, week: 7, month: 30.44, year: 365.25 }[r.repeat.unit] * r.repeat.every;
  return perDate / days;
}

/** A reorder Alert goes off when about 5 days' supply is left (D-042). */
export const REORDER_DAYS = 5;

export function needsReorder(stock: number | null | undefined, perDay: number): boolean {
  return stock !== null && stock !== undefined && perDay > 0 && stock <= Math.ceil(REORDER_DAYS * perDay);
}

/** A person's Alert settings (issue #15, D-041). Times are "HH:MM", local. */
export interface AlertSettings {
  timeZone: string;
  summaryOn: boolean;
  summaryTime: string;
  quietOn: boolean;
  quietStart: string;
  quietEnd: string;
}

export const DEFAULT_ALERT_SETTINGS: Omit<AlertSettings, "timeZone"> = {
  summaryOn: true,
  summaryTime: "08:00",
  quietOn: true,
  quietStart: "22:00",
  quietEnd: "07:00",
};

function minutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Whether a local time of day falls inside quiet hours (which may run past midnight). */
export function inQuietHours(time: string, s: Pick<AlertSettings, "quietOn" | "quietStart" | "quietEnd">): boolean {
  if (!s.quietOn) return false;
  const t = minutes(time);
  const start = minutes(s.quietStart);
  const end = minutes(s.quietEnd);
  return start <= end ? t >= start && t < end : t >= start || t < end;
}

/**
 * When an Alert actually goes off: during quiet hours it waits until they end, except
 * medicines and Alerts at a time the person chose inside quiet hours (D-041).
 */
export function afterQuietHours(fireAt: Date, settings: AlertSettings, exempt: boolean): Date {
  if (exempt || !settings.quietOn) return fireAt;
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: settings.timeZone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(fireAt);
  if (!inQuietHours(local, settings)) return fireAt;
  const day = isoDate(localDateIn(fireAt, settings.timeZone));
  // Quiet hours end today if we're in the small hours, otherwise tomorrow morning.
  const endsToday = minutes(local) < minutes(settings.quietEnd);
  return zonedTime(endsToday ? day : addDays(day, 1), settings.quietEnd, settings.timeZone);
}

/**
 * The Alerts due after `from` and up to `until`, for every Reminder given. `people` holds each
 * person's settings, so an 8 am Alert is 8 am wherever they are (D-026) and quiet hours hold
 * Alerts until morning (D-041).
 */
export function alertsBetween(
  reminders: readonly AlertReminder[],
  history: Readonly<Record<string, readonly HistoryEntry[]>>,
  people: ReadonlyMap<string, string | AlertSettings>,
  from: Date,
  until: Date,
  fallbackZone = "Asia/Kolkata",
): DueAlert[] {
  const due: DueAlert[] = [];
  for (const r of reminders) {
    const offsets = DEFAULT_ALERTS[r.category];
    const followUp = category(r.category).whenNotDone === "overdue";
    const isMedicine = r.category === "medicine";
    const taker = r.assigneeId ?? r.createdBy;
    const doses = doseTimesOf(r);
    const resolvedDoses = new Set((history[r.id] ?? []).map((e) => (doses ? `${e.dueDate}|${e.dueTime?.slice(0, 5)}` : e.dueDate)));
    for (const personId of alertRecipients(r)) {
      const known = people.get(personId);
      const settings: AlertSettings =
        typeof known === "object" ? known : { ...DEFAULT_ALERT_SETTINGS, quietOn: false, timeZone: known ?? fallbackZone };
      const zone = settings.timeZone;
      // Occurrences up to 31 days ahead (the earliest Alert is 30 days before), and a couple back for follow-ups.
      const fromDate = addDays(isoDate(localDateIn(from, zone)), -2);
      const untilDate = addDays(isoDate(localDateIn(until, zone)), 31);
      for (const occurrence of openOccurrences(r, history[r.id] ?? [], fromDate, untilDate)) {
        const time = r.dueTime ? r.dueTime.slice(0, 5) : null;
        // A time the person chose inside quiet hours goes through at that time (D-041).
        const chosenQuietTime = time !== null && inQuietHours(time, settings);
        const push = (alert: string, planned: Date, body: string, atChosenTime = false, doseTime: string | null = null) => {
          const fireAt = afterQuietHours(planned, settings, r.category === "medicine" || (atChosenTime && chosenQuietTime));
          if (fireAt > from && fireAt <= until) {
            due.push({ key: `${r.id}:${occurrence}:${alert}:${personId}`, reminderId: r.id, occurrence, personId, fireAt, title: r.title, body, time: doseTime });
          }
        };
        if (isMedicine) {
          // Each dose: at its time and 30 minutes later for whoever takes it; at 2 hours it's
          // Missed, and the person who set it up hears too (D-031, D-056).
          for (const dose of doseTimesOn(r, occurrence) ?? [time ?? DEFAULT_ALERT_TIME]) {
            if (doses && resolvedDoses.has(`${occurrence}|${dose}`)) continue;
            const at = zonedTime(occurrence, dose, zone).getTime();
            const which = doses ? `${dose}:` : "";
            if (personId === taker) {
              const doseText = r.dose ? `${r.dose}, ${formatTime(dose)}` : formatTime(dose);
              push(`${which}dose`, new Date(at), `Time to take it (${doseText})`, false, doses ? dose : null);
              push(`${which}follow`, new Date(at + MEDICINE_FOLLOW_UP_MINUTES * 60_000), `Not marked Done yet: the ${formatTime(dose)} dose`, false, doses ? dose : null);
            }
            push(`${which}missed`, new Date(at + MISSED_AFTER_MINUTES * 60_000), `Missed: the ${formatTime(dose)} dose wasn’t marked Done`, false, doses ? dose : null);
          }
          continue;
        }
        for (const offset of offsets) {
          if (offset.kind === "hours") {
            if (!time) continue;
            const at = new Date(zonedTime(occurrence, time, zone).getTime() - offset.hours * 3_600_000);
            push(`h${offset.hours}`, at, `In ${offset.hours} hour${offset.hours === 1 ? "" : "s"}, at ${formatTime(time)}`);
          } else {
            const day = addDays(occurrence, -offset.days);
            const at = zonedTime(day, time ?? DEFAULT_ALERT_TIME, zone);
            const body = r.category === "medicine" ? `Time to take it${time ? ` (${formatTime(time)})` : ""}` : whenText(occurrence, day, time);
            push(`d${offset.days}`, at, body, offset.days === 0 && time !== null);
          }
        }
        // The day after something becomes Overdue, one follow-up (D-020).
        if (followUp) {
          push("followup", zonedTime(addDays(occurrence, 1), DEFAULT_ALERT_TIME, zone), "Overdue since yesterday. Mark it Done once it’s sorted.");
        }
      }
      // Running low: one reorder Alert per refill, as soon as it's allowed to go off (D-042).
      if (isMedicine && needsReorder(r.stock, dosesPerDay(r))) {
        const fireAt = afterQuietHours(until, settings, false);
        if (fireAt > from && fireAt <= until) {
          const left = Math.max(0, Math.floor((r.stock ?? 0) / dosesPerDay(r)));
          due.push({
            key: `reorder:${r.id}:${r.stockSetAt ?? ""}:${personId}`,
            reminderId: r.id,
            occurrence: "",
            personId,
            fireAt,
            title: `Reorder ${r.title}`,
            body: `${r.stock} ${r.stock === 1 ? "dose" : "doses"} left, about ${left} ${left === 1 ? "day" : "days"}.`,
          });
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

/* ---------- the Morning summary (D-041, D-056) ---------- */

export interface SummaryItem {
  title: string;
  /** Late (Overdue, Carried over or Missed) rather than simply due today. */
  late: boolean;
}

/** The summary's words: e.g. "4 for today, 1 needs attention: Electricity bill, …". Null on an empty day. */
export function summaryText(items: readonly SummaryItem[]): { title: string; body: string } | null {
  if (items.length === 0) return null;
  const late = items.filter((i) => i.late).length;
  const today = items.length - late;
  const parts = [
    today ? `${today} for today` : null,
    late ? `${late} ${late === 1 ? "needs" : "need"} attention` : null,
  ].filter(Boolean);
  const names = [...items].sort((a, b) => Number(b.late) - Number(a.late)).map((i) => i.title);
  const shown = names.slice(0, 4).join(", ") + (names.length > 4 ? `, and ${names.length - 4} more` : "");
  return { title: "Good morning", body: `${parts.join(", ")}: ${shown}` };
}

/** When a person's Morning summary goes off on their local `date`. */
export function summaryTime(date: string, settings: AlertSettings): Date {
  return zonedTime(date, settings.summaryTime, settings.timeZone);
}

/**
 * What goes in a person's Morning summary: the Reminders they created or are assigned (D-056)
 * that are due today or late, and not done.
 */
export function summaryItemsFor(
  personId: string,
  reminders: readonly AlertReminder[],
  history: Readonly<Record<string, readonly HistoryEntry[]>>,
  now: Date,
  timeZone: string,
): SummaryItem[] {
  return reminders
    .filter((r) => r.createdBy === personId || r.assigneeId === personId)
    .flatMap((r) => occurrencesToShow(r, history[r.id] ?? [], now, timeZone))
    .flatMap((o): SummaryItem[] => {
      if (o.doneAt) return [];
      const status = reminderStatus(o, now, timeZone);
      if (status.group === "needs") return [{ title: o.title, late: true }];
      if (status.state === "today") return [{ title: o.title, late: false }];
      return [];
    });
}
