// Repeats (issue #9, D-012, D-020, D-030): when a repeating Reminder is next due, which of its
// occurrences Today shows, and what is recorded when one is Done, Skipped or Missed.
//
// A repeating Reminder keeps its rule, the date its Fixed repeat counts from (the anchor) and
// its earliest unresolved occurrence (dueDate). Resolved occurrences live in its history.

import { category, type CategoryId } from "./categories";
import { daysBetween, isoDate, type ReminderFacts, reminderStatus } from "./status";
import { localDateIn } from "./today";

export type RepeatKind = "fixed" | "rolling";
export type RepeatUnit = "day" | "week" | "month" | "year";

export interface Repeat {
  /** Fixed: the next date comes from the calendar. Rolling: from when it was last done. */
  kind: RepeatKind;
  every: number;
  unit: RepeatUnit;
}

export const REPEAT_UNITS: readonly RepeatUnit[] = ["day", "week", "month", "year"];
export const REPEAT_EVERY_MAX = 999;

export function isRepeatKind(v: unknown): v is RepeatKind {
  return v === "fixed" || v === "rolling";
}
export function isRepeatUnit(v: unknown): v is RepeatUnit {
  return v === "day" || v === "week" || v === "month" || v === "year";
}

/** Servicing counts from when it was last done; everything else follows the calendar (D-012). */
export function defaultRepeatKind(cat: CategoryId): RepeatKind {
  return cat === "servicing" ? "rolling" : "fixed";
}

/** "Every day", "Every 2 weeks", "Every 6 months". */
export function describeRepeat(repeat: Repeat): string {
  return repeat.every === 1 ? `Every ${repeat.unit}` : `Every ${repeat.every} ${repeat.unit}s`;
}

/* ---------- calendar arithmetic on "YYYY-MM-DD" dates ---------- */

function parts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}

function fromUtc(t: Date): string {
  return isoDate({ year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() });
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addDays(date: string, n: number): string {
  const { y, m, d } = parts(date);
  return fromUtc(new Date(Date.UTC(y, m - 1, d + n)));
}

/**
 * `date` moved on by `n` units. Months and years keep the day of the month, or use the
 * month's last day when it's shorter (31 January + 1 month = 28 or 29 February).
 */
export function addInterval(date: string, n: number, unit: RepeatUnit): string {
  if (unit === "day") return addDays(date, n);
  if (unit === "week") return addDays(date, 7 * n);
  const { y, m, d } = parts(date);
  const months = unit === "month" ? n : 12 * n;
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return isoDate({ year: ny, month: nm, day: Math.min(d, daysInMonth(ny, nm)) });
}

/** The k-th occurrence of a Fixed repeat, counted from its anchor (k = 0 is the anchor). */
export function fixedOccurrence(anchor: string, repeat: Repeat, k: number): string {
  return addInterval(anchor, k * repeat.every, repeat.unit);
}

/** Roughly which occurrence falls on `date`, so long ranges needn't be walked from the anchor. */
function indexNear(anchor: string, repeat: Repeat, date: string): number {
  const days = daysBetween(anchor, date);
  const perStep = { day: 1, week: 7, month: 30.44, year: 365.25 }[repeat.unit] * repeat.every;
  return Math.max(0, Math.floor(days / perStep) - 1);
}

/** Occurrences of a Fixed repeat from `from` to `until`, inclusive (at most `limit`). */
export function fixedDatesBetween(anchor: string, repeat: Repeat, from: string, until: string, limit = 1000): string[] {
  const out: string[] = [];
  for (let k = indexNear(anchor, repeat, from); out.length < limit; k++) {
    const date = fixedOccurrence(anchor, repeat, k);
    if (date > until) break;
    if (date >= from) out.push(date);
  }
  return out;
}

/** The first occurrence of a Fixed repeat after `date`. */
export function nextFixedAfter(anchor: string, repeat: Repeat, date: string): string {
  for (let k = indexNear(anchor, repeat, date); ; k++) {
    const next = fixedOccurrence(anchor, repeat, k);
    if (next > date) return next;
  }
}

/* ---------- a repeating Reminder's occurrences ---------- */

export type Outcome = "done" | "skipped" | "missed" | "passed" | "moved";

export function isOutcome(v: unknown): v is Outcome {
  return v === "done" || v === "skipped" || v === "missed" || v === "passed" || v === "moved";
}

export interface HistoryEntry {
  id: string;
  dueDate: string;
  dueTime: string | null;
  outcome: Outcome;
  /** When it was recorded (an ISO timestamp). */
  at: string;
  by: string | null;
}

export interface SeriesFacts extends ReminderFacts {
  id: string;
  title: string;
  repeat: Repeat | null;
  /** The date a Fixed repeat counts from. */
  repeatAnchor: string | null;
  /** A medicine taken several times a day: each dose time, "HH:MM" (issue #16). */
  doseTimes?: readonly string[] | null;
  /** The last day a repeat happens, e.g. the end of a medicine's Course (D-042). */
  repeatUntil?: string | null;
  /** A medicine added part-way through its first day starts with the doses after this time. */
  firstDoseAfter?: string | null;
}

/** One thing Today shows: a Reminder, or one occurrence of a repeating one. */
export interface Occurrence<T> extends ReminderFacts {
  key: string;
  title: string;
  reminder: T;
  /** The history entry behind a Done occurrence, so it can be undone. */
  historyId: string | null;
}

function today(now: Date, timeZone: string): string {
  return isoDate(localDateIn(now, timeZone));
}

const hhmm = (time: string | null | undefined) => (time ? time.slice(0, 5) : null);

/** A repeating medicine's dose times, earliest first; null for everything else (one slot a day). */
export function doseTimesOf(r: SeriesFacts): string[] | null {
  if (r.category !== "medicine" || !r.repeat || !r.doseTimes?.length) return null;
  return [...new Set(r.doseTimes.map((t) => t.slice(0, 5)))].sort();
}

/**
 * One occurrence: a date, plus a time when a medicine has several doses that day. Everything
 * else is one occurrence per date, whatever its time.
 */
interface Slot {
  date: string;
  time: string | null;
}

const slotKey = (date: string, time: string | null) => (time ? `${date}|${time}` : date);

/** A medicine's dose times on a date: all of them, except before it was added on its first day. */
export function doseTimesOn(r: SeriesFacts, date: string): string[] | null {
  const doses = doseTimesOf(r);
  if (!doses) return null;
  const first = r.repeatAnchor ?? r.dueDate;
  const after = r.firstDoseAfter?.slice(0, 5);
  return after && date === first ? doses.filter((t) => t >= after) : doses;
}

function slotsOn(r: SeriesFacts, date: string): Slot[] {
  const doses = doseTimesOn(r, date);
  return doses ? doses.map((time) => ({ date, time })) : [{ date, time: null }];
}

function resolvedSlots(r: SeriesFacts, history: readonly HistoryEntry[]): Set<string> {
  const doses = doseTimesOf(r) !== null;
  return new Set(history.map((e) => (doses ? slotKey(e.dueDate, hhmm(e.dueTime)) : e.dueDate)));
}

/** The last date a repeat can happen on, given its Course (if any). */
function capped(r: SeriesFacts, until: string): string {
  return r.repeatUntil && r.repeatUntil < until ? r.repeatUntil : until;
}

/** Unresolved occurrences up to `until`, oldest first. */
function unresolvedUntil(r: SeriesFacts, resolved: Set<string>, until: string): Slot[] {
  if (!r.repeat || !r.dueDate) return [];
  const last = capped(r, until);
  const dates =
    r.repeat.kind === "rolling"
      ? r.dueDate <= last
        ? [r.dueDate]
        : []
      : fixedDatesBetween(r.repeatAnchor ?? r.dueDate, r.repeat, r.dueDate, last);
  return dates.flatMap((d) => slotsOn(r, d)).filter((s) => !resolved.has(slotKey(s.date, s.time)));
}

/** The unresolved occurrences of the first date after `after` that has any. */
function nextUnresolvedAfter(r: SeriesFacts, resolved: Set<string>, after: string): Slot[] {
  if (!r.repeat || !r.dueDate) return [];
  if (r.repeat.kind === "rolling") {
    return r.dueDate > after && (!r.repeatUntil || r.dueDate <= r.repeatUntil) ? slotsOn(r, r.dueDate) : [];
  }
  let date = after;
  for (let i = 0; i < 2000; i++) {
    date = nextFixedAfter(r.repeatAnchor ?? r.dueDate, r.repeat, date);
    if (r.repeatUntil && date > r.repeatUntil) return [];
    const open = slotsOn(r, date).filter((s) => !resolved.has(slotKey(s.date, s.time)));
    if (open.length) return open;
  }
  return [];
}

/**
 * Which unresolved occurrences up to today stay on show, and which are past saving:
 * unpaid bills all stay Overdue (D-030); a to-do only carries over until its next occurrence
 * is due; a past dose is Missed and never carries over (D-031); a past appointment Passes.
 */
function splitPast(cat: CategoryId, past: Slot[], todayDate: string): { shown: Slot[]; lapsed: Slot[] } {
  if (past.length === 0) return { shown: [], lapsed: [] };
  const rule = category(cat).whenNotDone;
  if (rule === "overdue") return { shown: past, lapsed: [] };
  if (rule === "carry") return { shown: past.slice(-1), lapsed: past.slice(0, -1) };
  // Medicines and appointments: only today's can still happen.
  return { shown: past.filter((s) => s.date === todayDate), lapsed: past.filter((s) => s.date !== todayDate) };
}

const lapseOutcome = (cat: CategoryId): Outcome => (category(cat).whenNotDone === "pass" ? "passed" : "missed");

function itemKey(r: SeriesFacts, date: string, time: string | null): string {
  return doseTimesOf(r) && time ? `${r.id}:${date}:${time}` : `${r.id}:${date}`;
}

/**
 * What Today shows for one Reminder: one item, or for a repeat its current occurrences and the
 * ones Done today (or in the last `doneDays` days, for the List's "Done recently").
 */
export function occurrencesToShow<T extends SeriesFacts>(
  r: T,
  history: readonly HistoryEntry[],
  now: Date,
  timeZone: string,
  doneDays = 1,
): Occurrence<T>[] {
  const base = { category: r.category, important: r.important, title: r.title, reminder: r };
  if (!r.repeat || !r.dueDate) {
    return [{ ...base, key: r.id, dueDate: r.dueDate, dueTime: r.dueTime, doneAt: r.doneAt, historyId: null }];
  }
  const todayDate = today(now, timeZone);
  const doses = doseTimesOf(r) !== null;
  const items: Occurrence<T>[] = history
    .filter((e) => {
      if (e.outcome !== "done") return false;
      const ago = daysBetween(today(new Date(e.at), timeZone), todayDate);
      return ago >= 0 && ago < doneDays;
    })
    .map((e) => ({
      ...base,
      key: itemKey(r, e.dueDate, doses ? hhmm(e.dueTime) : null),
      dueDate: e.dueDate,
      dueTime: e.dueTime ?? r.dueTime,
      doneAt: e.at,
      historyId: e.id,
    }));

  const resolved = resolvedSlots(r, history);
  const { shown } = splitPast(r.category, unresolvedUntil(r, resolved, todayDate), todayDate);
  const slots = shown.length ? shown : nextUnresolvedAfter(r, resolved, todayDate);
  for (const s of slots) {
    items.push({ ...base, key: itemKey(r, s.date, s.time), dueDate: s.date, dueTime: s.time ?? r.dueTime, doneAt: null, historyId: null });
  }
  return items;
}

/** Occurrences that have lapsed (Missed or Passed) but aren't recorded yet; history shows them too. */
export function unrecordedLapses(r: SeriesFacts, history: readonly HistoryEntry[], now: Date, timeZone: string) {
  const todayDate = today(now, timeZone);
  const { lapsed } = splitPast(r.category, unresolvedUntil(r, resolvedSlots(r, history), todayDate), todayDate);
  return lapsed.map((s) => ({ dueDate: s.date, dueTime: s.time ?? r.dueTime, outcome: lapseOutcome(r.category) }));
}

export interface ResolvePlan {
  /** History entries to record. */
  entries: { dueDate: string; dueTime: string | null; outcome: Outcome }[];
  /** The Reminder's new earliest unresolved occurrence. */
  newDue: string;
}

/**
 * What happens when one occurrence is Done, Skipped, or replaced by a one-off change ("moved").
 * Earlier occurrences that had lapsed are recorded with it, so nothing piles up (D-030).
 * For a medicine with several doses a day, `time` says which dose.
 */
export function resolveOccurrence(
  r: SeriesFacts,
  history: readonly HistoryEntry[],
  occurrence: string,
  outcome: "done" | "skipped" | "moved",
  now: Date,
  timeZone: string,
  time: string | null = null,
): ResolvePlan {
  if (!r.repeat || !r.dueDate) throw new Error("Only repeating Reminders have occurrences");
  const todayDate = today(now, timeZone);
  const doses = doseTimesOf(r);
  const dose = doses ? (hhmm(time) ?? doses[0]) : null;
  const resolved = resolvedSlots(r, history);
  const lapsed =
    category(r.category).whenNotDone === "overdue" ? [] : unresolvedUntil(r, resolved, todayDate).filter((s) => s.date < occurrence);
  const entries = [
    ...lapsed.map((s) => ({ dueDate: s.date, dueTime: s.time ?? r.dueTime, outcome: lapseOutcome(r.category) })),
    { dueDate: occurrence, dueTime: dose ?? r.dueTime, outcome },
  ];
  for (const e of entries) resolved.add(doses ? slotKey(e.dueDate, hhmm(e.dueTime)) : e.dueDate);

  let newDue: string;
  if (r.repeat.kind === "rolling") {
    // Counted from the day it was actually done or skipped (D-012).
    const from = outcome === "moved" ? occurrence : todayDate;
    newDue = addInterval(from, r.repeat.every, r.repeat.unit);
  } else {
    newDue = firstUnresolvedFrom(r, resolved);
  }
  return { entries, newDue };
}

/** The earliest date of a Fixed repeat, from its current due date, with anything not resolved yet. */
function firstUnresolvedFrom(r: SeriesFacts, resolved: Set<string>): string {
  const anchor = r.repeatAnchor ?? r.dueDate ?? "";
  const repeat = r.repeat as Repeat;
  const from = r.dueDate ?? anchor;
  for (let k = indexNear(anchor, repeat, from); ; k++) {
    const date = fixedOccurrence(anchor, repeat, k);
    if (date < from) continue;
    if (r.repeatUntil && date > r.repeatUntil) return date;
    if (slotsOn(r, date).some((s) => !resolved.has(slotKey(s.date, s.time)))) return date;
  }
}

/* ---------- medicines on the Calendar (D-069) ---------- */

export interface MedicineDay {
  doses: number;
  missed: number;
}

/**
 * A medicine's doses per day between two dates, for the Calendar's one marker a day: how many,
 * and how many were Missed (D-069).
 */
export function medicineDays(
  r: SeriesFacts,
  history: readonly HistoryEntry[],
  from: string,
  until: string,
  now: Date,
  timeZone: string,
): Map<string, MedicineDay> {
  const days = new Map<string, MedicineDay>();
  if (r.category !== "medicine" || !r.dueDate) return days;
  const todayDate = today(now, timeZone);
  const start = r.repeatAnchor ?? r.dueDate;
  const dates = !r.repeat
    ? r.dueDate >= from && r.dueDate <= until
      ? [r.dueDate]
      : []
    : r.repeat.kind === "rolling"
      ? [r.dueDate].filter((d) => d >= from && d <= until)
      : fixedDatesBetween(start, r.repeat, from > start ? from : start, capped(r, until));
  const resolved = resolvedSlots(r, history);
  const missedRecorded = new Set(
    history.filter((e) => e.outcome === "missed").map((e) => (doseTimesOf(r) ? slotKey(e.dueDate, hhmm(e.dueTime)) : e.dueDate)),
  );
  for (const date of dates) {
    const slots = r.repeat ? slotsOn(r, date) : [{ date, time: null }];
    let missed = 0;
    for (const s of slots) {
      const key = slotKey(s.date, s.time);
      if (missedRecorded.has(key)) missed++;
      else if (!resolved.has(key) && !(r.repeat === null && r.doneAt) && date >= r.dueDate) {
        if (date < todayDate) missed++;
        else if (date === todayDate) {
          const status = reminderStatus({ ...r, dueDate: date, dueTime: s.time ?? r.dueTime, doneAt: null }, now, timeZone);
          if (status.state === "missed") missed++;
        }
      }
    }
    days.set(date, { doses: slots.length, missed });
  }
  return days;
}

/** A one-line summary for a repeating Reminder's history, e.g. "Done 27 of 30 in the last 30 days". */
export function historySummary(
  entries: readonly { dueDate: string; outcome: Outcome }[],
  now: Date,
  timeZone: string,
): string | null {
  const todayDate = today(now, timeZone);
  const recent = entries.filter((e) => e.outcome !== "moved" && daysBetween(e.dueDate, todayDate) < 30 && e.dueDate <= todayDate);
  if (recent.length === 0) return null;
  const done = recent.filter((e) => e.outcome === "done").length;
  return `Done ${done} of ${recent.length} in the last 30 days`;
}

export const OUTCOME_WORDS: Record<Outcome, string> = {
  done: "Done",
  skipped: "Skipped",
  missed: "Missed",
  passed: "Passed",
  moved: "Changed to a one-off",
};
