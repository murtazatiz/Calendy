// Repeats (issue #9, D-012, D-020, D-030): when a repeating Reminder is next due, which of its
// occurrences Today shows, and what is recorded when one is Done, Skipped or Missed.
//
// A repeating Reminder keeps its rule, the date its Fixed repeat counts from (the anchor) and
// its earliest unresolved occurrence (dueDate). Resolved occurrences live in its history.

import { category, type CategoryId } from "./categories";
import { daysBetween, isoDate, type ReminderFacts } from "./status";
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

/** Unresolved occurrences up to `until`, oldest first. */
function unresolvedUntil(r: SeriesFacts, resolved: Set<string>, until: string): string[] {
  if (!r.repeat || !r.dueDate) return [];
  if (r.repeat.kind === "rolling") return r.dueDate <= until && !resolved.has(r.dueDate) ? [r.dueDate] : [];
  return fixedDatesBetween(r.repeatAnchor ?? r.dueDate, r.repeat, r.dueDate, until).filter((d) => !resolved.has(d));
}

function nextUnresolvedAfter(r: SeriesFacts, resolved: Set<string>, after: string): string | null {
  if (!r.repeat || !r.dueDate) return null;
  if (r.repeat.kind === "rolling") return r.dueDate > after ? r.dueDate : null;
  let date = after;
  for (let i = 0; i < 2000; i++) {
    date = nextFixedAfter(r.repeatAnchor ?? r.dueDate, r.repeat, date);
    if (!resolved.has(date)) return date;
  }
  return null;
}

/**
 * Which unresolved occurrences up to today stay on show, and which are past saving:
 * unpaid bills all stay Overdue (D-030); a to-do only carries over until its next occurrence
 * is due; a past dose is Missed (D-031); a past appointment Passes.
 */
function splitPast(cat: CategoryId, past: string[], todayDate: string): { shown: string[]; lapsed: string[] } {
  if (past.length === 0) return { shown: [], lapsed: [] };
  const rule = category(cat).whenNotDone;
  if (rule === "overdue") return { shown: past, lapsed: [] };
  const latest = past[past.length - 1];
  const earlier = past.slice(0, -1);
  if (rule === "carry") return { shown: [latest], lapsed: earlier };
  // Medicines and appointments: only today's can still happen.
  return latest === todayDate ? { shown: [latest], lapsed: earlier } : { shown: [], lapsed: past };
}

const lapseOutcome = (cat: CategoryId): Outcome => (category(cat).whenNotDone === "pass" ? "passed" : "missed");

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
  const items: Occurrence<T>[] = history
    .filter((e) => {
      if (e.outcome !== "done") return false;
      const ago = daysBetween(today(new Date(e.at), timeZone), todayDate);
      return ago >= 0 && ago < doneDays;
    })
    .map((e) => ({ ...base, key: `${r.id}:${e.dueDate}`, dueDate: e.dueDate, dueTime: e.dueTime ?? r.dueTime, doneAt: e.at, historyId: e.id }));

  const resolved = new Set(history.map((e) => e.dueDate));
  const { shown } = splitPast(r.category, unresolvedUntil(r, resolved, todayDate), todayDate);
  const dates = shown.length ? shown : [nextUnresolvedAfter(r, resolved, todayDate)].filter((d): d is string => d !== null);
  for (const dueDate of dates) {
    items.push({ ...base, key: `${r.id}:${dueDate}`, dueDate, dueTime: r.dueTime, doneAt: null, historyId: null });
  }
  return items;
}

/** Occurrences that have lapsed (Missed or Passed) but aren't recorded yet; history shows them too. */
export function unrecordedLapses(r: SeriesFacts, history: readonly HistoryEntry[], now: Date, timeZone: string) {
  const todayDate = today(now, timeZone);
  const resolved = new Set(history.map((e) => e.dueDate));
  const { lapsed } = splitPast(r.category, unresolvedUntil(r, resolved, todayDate), todayDate);
  return lapsed.map((dueDate) => ({ dueDate, dueTime: r.dueTime, outcome: lapseOutcome(r.category) }));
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
 */
export function resolveOccurrence(
  r: SeriesFacts,
  history: readonly HistoryEntry[],
  occurrence: string,
  outcome: "done" | "skipped" | "moved",
  now: Date,
  timeZone: string,
): ResolvePlan {
  if (!r.repeat || !r.dueDate) throw new Error("Only repeating Reminders have occurrences");
  const todayDate = today(now, timeZone);
  const resolved = new Set(history.map((e) => e.dueDate));
  const lapsed = category(r.category).whenNotDone === "overdue"
    ? []
    : unresolvedUntil(r, resolved, todayDate).filter((d) => d < occurrence);
  const entries = [
    ...lapsed.map((dueDate) => ({ dueDate, dueTime: r.dueTime, outcome: lapseOutcome(r.category) })),
    { dueDate: occurrence, dueTime: r.dueTime, outcome },
  ];
  for (const e of entries) resolved.add(e.dueDate);

  let newDue: string;
  if (r.repeat.kind === "rolling") {
    // Counted from the day it was actually done or skipped (D-012).
    const from = outcome === "moved" ? occurrence : todayDate;
    newDue = addInterval(from, r.repeat.every, r.repeat.unit);
  } else {
    newDue = firstUnresolvedFrom(r.repeatAnchor ?? r.dueDate, r.repeat, resolved, r.dueDate);
  }
  return { entries, newDue };
}

/** The earliest occurrence of a Fixed repeat on or after `from` that isn't resolved yet. */
function firstUnresolvedFrom(anchor: string, repeat: Repeat, resolved: Set<string>, from: string): string {
  for (let k = indexNear(anchor, repeat, from); ; k++) {
    const date = fixedOccurrence(anchor, repeat, k);
    if (date >= from && !resolved.has(date)) return date;
  }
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
