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
