// The views (issues #10, #11, #12): the Household filter, colours on one person's screen,
// where each Reminder sits on the Calendar, and the List's groups.

import { PERSON_COLOURS, type PersonColourId } from "../people";
import {
  addDays,
  fixedDatesBetween,
  type HistoryEntry,
  type Occurrence,
  occurrencesToShow,
  type SeriesFacts,
} from "./repeats";
import { daysBetween, isoDate, reminderStatus } from "./status";
import { localDateIn } from "./today";

/* ---------- the Household filter (D-063, D-065, D-067) ---------- */

export interface HouseholdFilter {
  /** "all", or one Household's id. */
  household: string;
  /** Only what the person created or is assigned. */
  mine: boolean;
}

export const ALL_HOUSEHOLDS: HouseholdFilter = { household: "all", mine: false };

/** A filter read back from storage, checked against the Households the person is in now. */
export function readFilter(raw: string | null, householdIds: readonly string[]): HouseholdFilter {
  try {
    const parsed = JSON.parse(raw ?? "null") as Partial<HouseholdFilter> | null;
    const household = parsed?.household && householdIds.includes(parsed.household) ? parsed.household : "all";
    return { household, mine: parsed?.mine === true };
  } catch {
    return ALL_HOUSEHOLDS;
  }
}

export function inFilter(
  r: { householdId: string; createdBy: string | null; assigneeId: string | null },
  filter: HouseholdFilter,
  personId: string,
): boolean {
  if (filter.household !== "all" && r.householdId !== filter.household) return false;
  if (filter.mine && r.createdBy !== personId && r.assigneeId !== personId) return false;
  return true;
}

/* ---------- colours on one person's screen (D-049) ---------- */

/**
 * Each person's colour as this viewer sees it. When two people chose the same colour, the
 * viewer keeps theirs and the others (in a fixed order) move to colours nobody in view uses.
 */
export function coloursFor(
  people: readonly { id: string; colour: PersonColourId }[],
  viewerId: string,
): Map<string, PersonColourId> {
  const ordered = [...people].sort((a, b) => (a.id === viewerId ? -1 : b.id === viewerId ? 1 : a.id.localeCompare(b.id)));
  const chosen = new Set(people.map((p) => p.colour));
  const taken = new Set<PersonColourId>();
  const result = new Map<string, PersonColourId>();
  for (const person of ordered) {
    if (result.has(person.id)) continue;
    let colour = person.colour;
    if (taken.has(colour)) {
      const spare =
        PERSON_COLOURS.find((c) => !taken.has(c.id) && !chosen.has(c.id)) ?? PERSON_COLOURS.find((c) => !taken.has(c.id));
      if (spare) colour = spare.id;
    }
    taken.add(colour);
    result.set(person.id, colour);
  }
  return result;
}

/* ---------- the Calendar (D-019, D-064, D-072) ---------- */

/** 0 = weeks start on Sunday, 1 = Monday (the default). */
export type WeekStart = 0 | 1;

function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function startOfWeek(date: string, weekStart: WeekStart): string {
  return addDays(date, -((weekdayOf(date) - weekStart + 7) % 7));
}

/** The seven dates of the week containing `date`. */
export function weekDates(date: string, weekStart: WeekStart): string[] {
  const first = startOfWeek(date, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/** The dates of a month's grid: whole weeks, starting on the chosen weekday. */
export function monthGrid(year: number, month: number, weekStart: WeekStart): string[] {
  const first = isoDate({ year, month, day: 1 });
  const last = isoDate({ year, month, day: new Date(Date.UTC(year, month, 0)).getUTCDate() });
  const start = startOfWeek(first, weekStart);
  const end = addDays(startOfWeek(last, weekStart), 6);
  return Array.from({ length: daysBetween(start, end) + 1 }, (_, i) => addDays(start, i));
}

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon 7 Dec". */
export function shortDay(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${WEEKDAY_SHORT[weekdayOf(date)]} ${d} ${MONTH_SHORT[m - 1]}`;
}

export interface Placement<T> extends Occurrence<T> {
  /** The day it appears on: its own date, or today when it has carried over (D-064). */
  shownOn: string;
}

/**
 * Where a Reminder appears on the Calendar between two dates: unpaid things stay on their own
 * date, carried-over to-dos move to today, and a Fixed repeat shows its future occurrences too.
 */
export function calendarPlacements<T extends SeriesFacts>(
  r: T,
  history: readonly HistoryEntry[],
  from: string,
  until: string,
  now: Date,
  timeZone: string,
): Placement<T>[] {
  const todayDate = isoDate(localDateIn(now, timeZone));
  const place = (o: Occurrence<T>): Placement<T> | null => {
    if (!o.dueDate) return null;
    const carried = reminderStatus(o, now, timeZone).state === "carried";
    return { ...o, shownOn: carried ? todayDate : o.dueDate };
  };
  const placed: Placement<T>[] = [];
  const keys = new Set<string>();
  const add = (o: Occurrence<T>) => {
    const p = place(o);
    if (p && !keys.has(p.key) && p.shownOn >= from && p.shownOn <= until) {
      keys.add(p.key);
      placed.push(p);
    }
  };

  if (!r.repeat || !r.dueDate) {
    for (const o of occurrencesToShow(r, history, now, timeZone)) add(o);
    return placed;
  }
  // Done occurrences on their own dates.
  const base = { category: r.category, important: r.important, whenNotDone: r.whenNotDone, alerts: r.alerts, title: r.title, reminder: r };
  for (const e of history) {
    if (e.outcome === "done") {
      add({ ...base, key: `${r.id}:${e.dueDate}`, dueDate: e.dueDate, dueTime: e.dueTime ?? r.dueTime, doneAt: e.at, historyId: e.id });
    }
  }
  const current = occurrencesToShow(r, history, now, timeZone).filter((o) => !o.doneAt);
  for (const o of current) add(o);
  // Future occurrences of a Fixed repeat, after the current ones.
  if (r.repeat.kind === "fixed") {
    const resolved = new Set(history.map((e) => e.dueDate));
    const after = current.reduce((latest, o) => (o.dueDate && o.dueDate > latest ? o.dueDate : latest), todayDate);
    const last = r.repeatUntil && r.repeatUntil < until ? r.repeatUntil : until;
    for (const date of fixedDatesBetween(r.repeatAnchor ?? r.dueDate, r.repeat, addDays(after, 1), last, 400)) {
      if (!resolved.has(date)) add({ ...base, key: `${r.id}:${date}`, dueDate: date, dueTime: r.dueTime, doneAt: null, historyId: null });
    }
  }
  return placed;
}

/* ---------- the List (D-072) ---------- */

export interface ListGroup<T> {
  key: string;
  label: string;
  items: T[];
}

/**
 * The List: Needs attention, today, things with no date, one group per coming day, then
 * what was Done in the last 7 days. Medicines stay out (D-069).
 */
export function listGroups<T extends Occurrence<SeriesFacts>>(items: readonly T[], now: Date, timeZone: string): ListGroup<T>[] {
  const todayDate = isoDate(localDateIn(now, timeZone));
  const needs: T[] = [];
  const today: T[] = [];
  const anytime: T[] = [];
  const done: T[] = [];
  const days = new Map<string, T[]>();
  for (const item of items) {
    if (item.category === "medicine") continue;
    if (item.doneAt) {
      const ago = daysBetween(isoDate(localDateIn(new Date(item.doneAt), timeZone)), todayDate);
      if (ago >= 0 && ago < 7) done.push(item);
      continue;
    }
    const status = reminderStatus(item, now, timeZone);
    if (status.state === "passed" || (status.state === "missed" && status.group === null)) continue;
    if (status.group === "needs") needs.push(item);
    else if (status.state === "today") today.push(item);
    else if (status.state === "undated") anytime.push(item);
    else if (item.dueDate) days.set(item.dueDate, [...(days.get(item.dueDate) ?? []), item]);
  }
  const byTime = (a: T, b: T) => (a.dueTime ?? "").localeCompare(b.dueTime ?? "") || a.title.localeCompare(b.title);
  const groups: ListGroup<T>[] = [
    { key: "needs", label: "Needs attention", items: needs.sort((a, b) => Number(!a.important) - Number(!b.important) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || byTime(a, b)) },
    { key: "today", label: "Today", items: today.sort(byTime) },
    { key: "anytime", label: "Anytime", items: anytime.sort((a, b) => a.title.localeCompare(b.title)) },
    ...[...days.keys()].sort().map((date) => ({
      key: date,
      label: date === addDays(todayDate, 1) ? `Tomorrow · ${shortDay(date)}` : shortDay(date),
      items: (days.get(date) ?? []).sort(byTime),
    })),
    { key: "done", label: "Done recently", items: done.sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")) },
  ];
  return groups.filter((g) => g.items.length > 0);
}
