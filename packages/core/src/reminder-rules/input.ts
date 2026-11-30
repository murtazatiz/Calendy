// What a person types when adding or editing a Reminder, checked the same way in both apps
// before it goes to the database (which checks it again).

import { category, isCategory, type CategoryId } from "./categories";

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
}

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
  if (!draft.householdId) return { ok: false, field: "householdId", message: "Pick a Household." };
  if (!draft.assigneeId) return { ok: false, field: "assigneeId", message: "Pick who it’s for." };

  return {
    ok: true,
    value: {
      title,
      category: draft.category,
      important: draft.important,
      due_date: dueDate || null,
      due_time: dueTime ? dueTime.slice(0, 5) : null,
      notes: notes || null,
      household_id: draft.householdId,
      assignee_id: draft.assigneeId,
      is_private: draft.isPrivate,
    },
  };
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
