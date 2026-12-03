// What a person types when adding or editing a Reminder, checked the same way in both apps
// before it goes to the database (which checks it again).

import { amountCurrency, parseAmount } from "../formats";
import { type AlertOffset, category, isCategory, type CategoryId } from "./categories";
import { type ChosenWhenNotDone, cleanAlerts, isChosenWhenNotDone } from "./custom-categories";
import { addDays, defaultRepeatKind, isRepeatKind, isRepeatUnit, REPEAT_EVERY_MAX, type RepeatKind, type RepeatUnit } from "./repeats";

export const TITLE_MAX = 140;
export const NOTES_MAX = 2000;

export interface ReminderDraft {
  title: string;
  category: string;
  important: boolean;
  /** "YYYY-MM-DD" or "" for none. */
  dueDate: string;
  /** "HH:MM" or "" for any time. */
  dueTime: string;
  notes: string;
  householdId: string;
  assigneeId: string;
  isPrivate: boolean;
  /** Repeats (issue #9). */
  repeats: boolean;
  repeatEvery: number;
  repeatUnit: string;
  repeatKind: string;
  /** Medicines (issues #16 and #17). */
  dose: string;
  /** "HH:MM" for each dose of the day. */
  doseTimes: string[];
  /** Doses left, or "" when not tracked. */
  stock: string;
  /** "For N days", or "" for no end. */
  courseDays: string;
  /** For a new medicine starting today: the local time it was added ("HH:MM"), or "". */
  firstDoseAfter?: string;
  /** The Item it belongs to, e.g. the AC for "AC service" (issue #18). */
  itemId?: string | null;
  /** How much a Bill or Renewal costs, as typed ("2340.50"), or "" (issue #22). */
  amount?: string;
  /** Its currency, e.g. "INR" (D-026: rupees unless said otherwise). */
  currency?: string;
  /** One of the Household's own Categories (issue #26); `category` is then To-do underneath. */
  customCategoryId?: string | null;
  /** Changed for just this Reminder (D-028): its Alert times, or null for its Category's. */
  alertsOverride?: AlertOffset[] | null;
  /** Changed for just this Reminder (D-028): what happens when it isn't done, or null. */
  whenNotDoneOverride?: string | null;
}

export interface CleanReminder {
  title: string;
  category: CategoryId;
  important: boolean;
  due_date: string | null;
  due_time: string | null;
  notes: string | null;
  household_id: string;
  assignee_id: string;
  is_private: boolean;
  repeat_kind: RepeatKind | null;
  repeat_every: number | null;
  repeat_unit: RepeatUnit | null;
  dose: string | null;
  dose_times: string[] | null;
  stock: number | null;
  repeat_until: string | null;
  first_dose_after?: string | null;
  item_id?: string | null;
  amount?: number | null;
  currency?: string | null;
  custom_category_id?: string | null;
  alert_offsets?: AlertOffset[] | null;
  when_not_done?: ChosenWhenNotDone | null;
}

export const DOSE_TIMES_MAX = 6;
export const STOCK_MAX = 9999;
export const COURSE_DAYS_MAX = 365;

export type DraftCheck = { ok: true; value: CleanReminder } | { ok: false; field: keyof ReminderDraft; message: string };

/** A fresh form for a new Reminder (D-036: Shared by default; for the person adding it). */
export function newDraft(householdId: string, personId: string, cat: CategoryId = "todo"): ReminderDraft {
  return {
    title: "",
    category: cat,
    important: category(cat).important,
    dueDate: "",
    dueTime: "",
    notes: "",
    householdId,
    assigneeId: personId,
    isPrivate: false,
    repeats: cat === "medicine",
    repeatEvery: 1,
    repeatUnit: cat === "servicing" ? "month" : cat === "medicine" ? "day" : "week",
    repeatKind: defaultRepeatKind(cat),
    dose: "",
    doseTimes: ["09:00"],
    stock: "",
    courseDays: "",
  };
}

export function checkDraft(draft: ReminderDraft): DraftCheck {
  const title = draft.title.replace(/\s+/g, " ").trim();
  if (!title) return { ok: false, field: "title", message: "Give it a name, like “Pay electricity bill”." };
  if (title.length > TITLE_MAX) return { ok: false, field: "title", message: `Keep the name under ${TITLE_MAX} characters.` };
  if (!isCategory(draft.category)) return { ok: false, field: "category", message: "Pick a Category." };

  const dueDate = draft.dueDate.trim();
  const dueTime = draft.dueTime.trim();
  if (dueDate && !isRealDate(dueDate)) return { ok: false, field: "dueDate", message: "That date doesn’t look right." };
  if (dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime.slice(0, 5))) {
    return { ok: false, field: "dueTime", message: "That time doesn’t look right." };
  }
  if (dueTime && !dueDate) return { ok: false, field: "dueTime", message: "Pick a date for this time too." };

  const notes = draft.notes.trim();
  if (notes.length > NOTES_MAX) return { ok: false, field: "notes", message: `Keep notes under ${NOTES_MAX} characters.` };
  if (draft.repeats) {
    if (!dueDate) return { ok: false, field: "dueDate", message: "Pick the first date it’s due, so the repeats can follow." };
    if (!Number.isInteger(draft.repeatEvery) || draft.repeatEvery < 1 || draft.repeatEvery > REPEAT_EVERY_MAX) {
      return { ok: false, field: "repeatEvery", message: "Repeat every 1 to 999." };
    }
    if (!isRepeatUnit(draft.repeatUnit) || !isRepeatKind(draft.repeatKind)) {
      return { ok: false, field: "repeatUnit", message: "Pick how often it repeats." };
    }
  }
  const medicine = draft.category === "medicine";
  const doses = medicine && draft.repeats ? [...new Set(draft.doseTimes.map((t) => t.trim().slice(0, 5)))].sort() : [];
  if (medicine && draft.repeats) {
    if (doses.length === 0) return { ok: false, field: "doseTimes", message: "Add at least one time to take it." };
    if (doses.length > DOSE_TIMES_MAX) return { ok: false, field: "doseTimes", message: `Up to ${DOSE_TIMES_MAX} times a day.` };
    if (!doses.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return { ok: false, field: "doseTimes", message: "One of the times doesn’t look right." };
  }
  const stockText = medicine ? draft.stock.trim() : "";
  const stock = stockText ? Number(stockText) : null;
  if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > STOCK_MAX)) {
    return { ok: false, field: "stock", message: `Doses left is a whole number up to ${STOCK_MAX}.` };
  }
  const courseText = medicine && draft.repeats ? draft.courseDays.trim() : "";
  const course = courseText ? Number(courseText) : null;
  if (course !== null && (!Number.isInteger(course) || course < 1 || course > COURSE_DAYS_MAX)) {
    return { ok: false, field: "courseDays", message: `A Course is 1 to ${COURSE_DAYS_MAX} days.` };
  }
  const dose = medicine ? draft.dose.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  const amountTyped = takesAmount(draft.category) ? (draft.amount ?? "").trim() : "";
  const amount = amountTyped ? parseAmount(amountTyped) : null;
  if (amountTyped && amount === null) return { ok: false, field: "amount", message: "That amount doesn’t look right. Type just the number, like 2340.50." };
  // Medicines keep their own rules: an Alert at each dose, and Missed, never carried over (D-031).
  const alertsOverride = medicine || draft.alertsOverride == null ? null : cleanAlerts(draft.alertsOverride);
  if (!medicine && draft.alertsOverride != null && !alertsOverride) return { ok: false, field: "alertsOverride", message: "Pick up to 5 Alert times." };
  const whenNotDone = !medicine && isChosenWhenNotDone(draft.whenNotDoneOverride) ? draft.whenNotDoneOverride : null;
  if (!draft.householdId) return { ok: false, field: "householdId", message: "Pick a Household." };
  if (!draft.assigneeId) return { ok: false, field: "assigneeId", message: "Pick who it’s for." };

  return {
    ok: true,
    value: {
      title,
      category: draft.category,
      important: draft.important,
      due_date: dueDate || null,
      due_time: doses.length ? doses[0] : dueTime ? dueTime.slice(0, 5) : null,
      notes: notes || null,
      household_id: draft.householdId,
      assignee_id: draft.assigneeId,
      is_private: draft.isPrivate,
      repeat_kind: draft.repeats && isRepeatKind(draft.repeatKind) ? draft.repeatKind : null,
      repeat_every: draft.repeats ? draft.repeatEvery : null,
      repeat_unit: draft.repeats && isRepeatUnit(draft.repeatUnit) ? draft.repeatUnit : null,
      dose: dose || null,
      dose_times: doses.length ? doses : null,
      stock,
      repeat_until: course !== null && dueDate ? addDays(dueDate, course - 1) : null,
      ...(doses.length && draft.firstDoseAfter ? { first_dose_after: draft.firstDoseAfter } : {}),
      ...(draft.itemId ? { item_id: draft.itemId } : {}),
      amount,
      currency: amount === null ? null : amountCurrency(amountTyped, draft.currency),
      custom_category_id: !medicine && draft.customCategoryId ? draft.customCategoryId : null,
      alert_offsets: alertsOverride,
      when_not_done: whenNotDone,
    },
  };
}

/** Bills and Renewals can say how much they cost (issue #22). */
export function takesAmount(cat: string): boolean {
  return cat === "bill" || cat === "renewal";
}

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d && y >= 2000 && y <= 2200;
}

/**
 * Who a tile says it's for (D-060): nothing when it's for the person who added it,
 * otherwise e.g. "You → Ravi" or "Asha → You".
 */
export function forWhom(
  createdBy: string | null,
  assigneeId: string | null,
  viewerId: string,
  nameOf: (personId: string) => string | undefined,
): string | null {
  if (!assigneeId || assigneeId === createdBy) return null;
  const label = (id: string | null) => (id === viewerId ? "You" : (id && nameOf(id)) || "Someone");
  return `${label(createdBy)} → ${label(assigneeId)}`;
}
