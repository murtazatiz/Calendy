// The eight built-in Categories (D-040). Each sets whether a Reminder is Important by default
// (D-047) and what happens when it isn't done (D-028, D-031).
// The database accepts the same ids (supabase/migrations); a test keeps the two in sync.

export type WhenNotDone = "carry" | "overdue" | "pass" | "missed";

export const CATEGORIES = [
  { id: "medicine", label: "Medicine", important: true, whenNotDone: "missed" },
  { id: "bill", label: "Bill", important: true, whenNotDone: "overdue" },
  { id: "appointment", label: "Appointment", important: false, whenNotDone: "pass" },
  { id: "servicing", label: "Servicing", important: false, whenNotDone: "overdue" },
  { id: "warranty", label: "Warranty", important: true, whenNotDone: "overdue" },
  { id: "renewal", label: "Renewal", important: true, whenNotDone: "overdue" },
  { id: "chore", label: "Chore", important: false, whenNotDone: "carry" },
  { id: "todo", label: "To-do", important: false, whenNotDone: "carry" },
] as const satisfies readonly { id: string; label: string; important: boolean; whenNotDone: WhenNotDone }[];

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function isCategory(value: string): value is CategoryId {
  return CATEGORIES.some((c) => c.id === value);
}

export function category(id: CategoryId) {
  const found = CATEGORIES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown Category: ${id}`);
  return found;
}

/** When an Alert goes off, relative to the due date (D-040): a number of days before, or hours before. */
export type AlertOffset = { kind: "days"; days: number } | { kind: "hours"; hours: number };

/** Each built-in Category's Alerts (D-040). */
export const CATEGORY_ALERTS: Record<CategoryId, AlertOffset[]> = {
  medicine: [{ kind: "days", days: 0 }],
  bill: [{ kind: "days", days: 3 }, { kind: "days", days: 0 }],
  appointment: [{ kind: "days", days: 1 }, { kind: "hours", hours: 1 }],
  servicing: [{ kind: "days", days: 7 }, { kind: "days", days: 0 }],
  warranty: [{ kind: "days", days: 30 }, { kind: "days", days: 7 }],
  renewal: [{ kind: "days", days: 30 }, { kind: "days", days: 7 }, { kind: "days", days: 1 }],
  chore: [{ kind: "days", days: 0 }],
  todo: [{ kind: "days", days: 0 }],
};

/**
 * What a Reminder's rules come from (issue #26): its Category, which may be one of the
 * Household's own (with its own Alerts and "when not done"), and anything changed on just this
 * Reminder. `whenNotDone` and `alerts` are the rules in force, already worked out; null means
 * the built-in Category's.
 */
export interface RuleFacts {
  category: CategoryId;
  whenNotDone?: WhenNotDone | null;
  alerts?: AlertOffset[] | null;
}

/** What happens when it isn't done. Medicines are always Missed, never anything else (D-031). */
export function whenNotDoneOf(r: RuleFacts): WhenNotDone {
  if (r.category === "medicine") return "missed";
  return r.whenNotDone && r.whenNotDone !== "missed" ? r.whenNotDone : category(r.category).whenNotDone;
}

/** When its Alerts go off. Medicines keep theirs: at each dose time (D-031). */
export function alertsOf(r: RuleFacts): AlertOffset[] {
  if (r.category === "medicine") return CATEGORY_ALERTS.medicine;
  return r.alerts ?? CATEGORY_ALERTS[r.category];
}
