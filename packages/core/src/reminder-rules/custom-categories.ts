// A Household's own Categories (issue #26, D-040), and changing one Reminder's rules (D-028).
// A Reminder in one of them is stored with the built-in To-do underneath, so an app that doesn't
// know about it yet still shows it sensibly; the database works out the rules in force.

import { type AlertOffset, CATEGORIES, category, type CategoryId, type WhenNotDone } from "./categories";

export const CATEGORY_NAME_MAX = 40;
export const ALERTS_MAX = 5;

/** What a Household's own Category, or one Reminder, can choose for "when it isn't done". */
export type ChosenWhenNotDone = Exclude<WhenNotDone, "missed">;

export interface CustomCategory {
  id: string;
  householdId: string;
  name: string;
  important: boolean;
  whenNotDone: ChosenWhenNotDone;
  alerts: AlertOffset[];
}

/** The built-in Category a Household's own Category sits on. */
export const CUSTOM_BASE: CategoryId = "todo";

export const WHEN_NOT_DONE_CHOICES: { id: ChosenWhenNotDone; label: string; hint: string }[] = [
  { id: "carry", label: "Carries over", hint: "Moves to today, counting the days, until it’s done" },
  { id: "overdue", label: "Stays Overdue", hint: "Stays on its date until it’s done" },
  { id: "pass", label: "Passes", hint: "Goes quietly into history once its time has gone" },
];

export function isChosenWhenNotDone(v: unknown): v is ChosenWhenNotDone {
  return v === "carry" || v === "overdue" || v === "pass";
}

/** The Alert times people choose from, earliest first. */
export const ALERT_CHOICES: { key: string; label: string; offset: AlertOffset }[] = [
  { key: "d30", label: "30 days before", offset: { kind: "days", days: 30 } },
  { key: "d14", label: "14 days before", offset: { kind: "days", days: 14 } },
  { key: "d7", label: "7 days before", offset: { kind: "days", days: 7 } },
  { key: "d3", label: "3 days before", offset: { kind: "days", days: 3 } },
  { key: "d1", label: "1 day before", offset: { kind: "days", days: 1 } },
  { key: "h1", label: "1 hour before", offset: { kind: "hours", hours: 1 } },
  { key: "d0", label: "On the day", offset: { kind: "days", days: 0 } },
];

export const offsetKey = (o: AlertOffset) => (o.kind === "days" ? `d${o.days}` : `h${o.hours}`);

/** Alert times, checked and in order (earliest first); null when it isn't a list of them. */
export function cleanAlerts(raw: unknown): AlertOffset[] | null {
  if (!Array.isArray(raw) || raw.length > ALERTS_MAX) return null;
  const keys = new Set<string>();
  for (const o of raw) {
    if (!o || typeof o !== "object") return null;
    const offset = o as AlertOffset;
    const key = offset.kind === "days" || offset.kind === "hours" ? offsetKey(offset) : "";
    if (!ALERT_CHOICES.some((c) => c.key === key)) return null;
    keys.add(key);
  }
  return ALERT_CHOICES.filter((c) => keys.has(c.key)).map((c) => c.offset);
}

/** "3 days before and on the day", or "No Alerts". */
export function describeAlerts(alerts: readonly AlertOffset[]): string {
  if (!alerts.length) return "No Alerts";
  const keys = new Set(alerts.map(offsetKey));
  const labels = ALERT_CHOICES.filter((c) => keys.has(c.key)).map((c, i) => (i === 0 ? c.label : c.label[0].toLowerCase() + c.label.slice(1)));
  return labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

export interface CategoryDraft {
  name: string;
  important: boolean;
  whenNotDone: string;
  alerts: AlertOffset[];
}

export interface CleanCategory {
  name: string;
  important: boolean;
  when_not_done: ChosenWhenNotDone;
  alert_offsets: AlertOffset[];
}

export function newCategoryDraft(): CategoryDraft {
  return { name: "", important: false, whenNotDone: "carry", alerts: [{ kind: "days", days: 0 }] };
}

/**
 * A Household's own Category, checked: a name of its own (not a built-in Category's, nor
 * another of the Household's), what happens when not done, and up to 5 Alert times.
 */
export function checkCustomCategory(
  d: CategoryDraft,
  otherNames: readonly string[],
): { ok: true; value: CleanCategory } | { ok: false; field: keyof CategoryDraft; message: string } {
  const name = d.name.replace(/\s+/g, " ").trim();
  if (!name) return { ok: false, field: "name", message: "Give it a name, like “School” or “Car”." };
  if (name.length > CATEGORY_NAME_MAX) return { ok: false, field: "name", message: `Keep the name under ${CATEGORY_NAME_MAX} characters.` };
  const lower = name.toLowerCase();
  if (CATEGORIES.some((c) => c.label.toLowerCase() === lower || c.id === lower) || otherNames.some((n) => n.toLowerCase() === lower)) {
    return { ok: false, field: "name", message: "There’s already a Category with that name." };
  }
  if (!isChosenWhenNotDone(d.whenNotDone)) return { ok: false, field: "whenNotDone", message: "Pick what happens when it isn’t done." };
  const alerts = cleanAlerts(d.alerts);
  if (!alerts) return { ok: false, field: "alerts", message: `Pick up to ${ALERTS_MAX} Alert times.` };
  return { ok: true, value: { name, important: d.important, when_not_done: d.whenNotDone, alert_offsets: alerts } };
}

/** What a Reminder's Category is called: the Household's own name, or the built-in one. */
export function categoryLabel(r: { category: CategoryId; categoryName?: string | null }): string {
  return r.categoryName || category(r.category).label;
}
