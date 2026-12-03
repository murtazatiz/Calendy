import { describe, expect, it } from "vitest";
import { type AlertReminder, alertsBetween } from "./alerts";
import { alertsOf, category, type CategoryId, whenNotDoneOf } from "./categories";
import { categoryLabel, checkCustomCategory, cleanAlerts, describeAlerts, newCategoryDraft } from "./custom-categories";
import { checkDraft, newDraft } from "./input";
import { occurrencesToShow, resolveOccurrence } from "./repeats";
import { reminderStatus } from "./status";

const INDIA = "Asia/Kolkata";
const zones = new Map([["asha", INDIA]]);

function reminder(o: Partial<AlertReminder> & { category?: CategoryId } = {}): AlertReminder {
  const cat = o.category ?? "todo";
  return {
    id: "r1",
    title: "School fees",
    category: cat,
    important: category(cat).important,
    dueDate: "2026-12-10",
    dueTime: null,
    doneAt: null,
    repeat: null,
    repeatAnchor: null,
    createdBy: "asha",
    assigneeId: "asha",
    ...o,
  };
}

const alertTimes = (rs: AlertReminder[], from: string, until: string) =>
  alertsBetween(rs, {}, zones, new Date(from), new Date(until)).map((a) => `${a.reminderId} ${a.fireAt.toISOString()}`);

describe("a Household's own Category (issue #26)", () => {
  const draft = { ...newCategoryDraft(), name: "  School  ", whenNotDone: "overdue", important: true, alerts: [{ kind: "days" as const, days: 0 }, { kind: "days" as const, days: 7 }] };

  it("is checked like the forms: a name of its own, a rule, up to 5 Alert times, in order", () => {
    expect(checkCustomCategory(draft, ["Car"])).toEqual({
      ok: true,
      value: { name: "School", important: true, when_not_done: "overdue", alert_offsets: [{ kind: "days", days: 7 }, { kind: "days", days: 0 }] },
    });
    expect(checkCustomCategory({ ...draft, name: " " }, [])).toMatchObject({ ok: false, field: "name" });
    expect(checkCustomCategory({ ...draft, name: "bill" }, [])).toMatchObject({ ok: false, field: "name", message: "There’s already a Category with that name." });
    expect(checkCustomCategory({ ...draft, name: "car" }, ["Car"])).toMatchObject({ ok: false, field: "name" });
    expect(checkCustomCategory({ ...draft, whenNotDone: "missed" }, [])).toMatchObject({ ok: false, field: "whenNotDone" });
    expect(checkCustomCategory({ ...draft, alerts: [{ kind: "days", days: 2 }] }, [])).toMatchObject({ ok: false, field: "alerts" });
  });

  it("describes Alert times in words", () => {
    expect(describeAlerts([{ kind: "days", days: 0 }, { kind: "days", days: 3 }])).toBe("3 days before and on the day");
    expect(describeAlerts([{ kind: "hours", hours: 1 }, { kind: "days", days: 1 }, { kind: "days", days: 30 }])).toBe("30 days before, 1 day before and 1 hour before");
    expect(describeAlerts([])).toBe("No Alerts");
    expect(cleanAlerts([{ kind: "days", days: 0 }, { kind: "days", days: 0 }])).toEqual([{ kind: "days", days: 0 }]);
    expect(cleanAlerts("soon")).toBeNull();
  });

  it("sets what happens when its Reminders aren't done", () => {
    const now = new Date("2026-12-13T06:00:00Z");
    // Sitting on To-do underneath, which would carry over...
    expect(reminderStatus(reminder(), now, INDIA)).toMatchObject({ text: "Carried over 3 days" });
    // ...but the Household's "School" Category says Overdue.
    expect(reminderStatus(reminder({ whenNotDone: "overdue" }), now, INDIA)).toMatchObject({ state: "overdue", text: "Overdue 3 days" });
    expect(reminderStatus(reminder({ whenNotDone: "pass", dueTime: "10:00" }), now, INDIA)).toMatchObject({ state: "passed" });
  });

  it("keeps its rule on every screen, repeats included", () => {
    const now = new Date("2026-12-13T06:00:00Z");
    const [item] = occurrencesToShow(reminder({ whenNotDone: "overdue" }), [], now, INDIA);
    expect(reminderStatus(item, now, INDIA)).toMatchObject({ state: "overdue", text: "Overdue 3 days" });
    const weekly = { ...reminder({ whenNotDone: "overdue", dueDate: "2026-12-01" }), repeat: { kind: "fixed" as const, every: 1, unit: "week" as const }, repeatAnchor: "2026-12-01" };
    const shown = occurrencesToShow(weekly, [], now, INDIA);
    expect(shown.map((o) => [o.dueDate, reminderStatus(o, now, INDIA).state])).toEqual([
      ["2026-12-01", "overdue"],
      ["2026-12-08", "overdue"],
    ]);
  });

  it("sets when its Reminders' Alerts go off", () => {
    const school = reminder({ alerts: [{ kind: "days", days: 7 }] });
    expect(alertTimes([school], "2026-12-01T00:00:00Z", "2026-12-11T00:00:00Z")).toEqual(["r1 2026-12-03T03:30:00.000Z"]);
  });

  it("is shown by its own name", () => {
    expect(categoryLabel({ category: "todo", categoryName: "School" })).toBe("School");
    expect(categoryLabel({ category: "bill" })).toBe("Bill");
  });
});

describe("changing one Reminder's rules (D-028)", () => {
  it("changes only that Reminder", () => {
    const now = new Date("2026-12-12T06:00:00Z");
    const bills = [reminder({ id: "a", category: "bill" }), reminder({ id: "b", category: "bill", whenNotDone: "pass", alerts: [] })];
    expect(bills.map((r) => reminderStatus(r, now, INDIA).state)).toEqual(["overdue", "passed"]);
    expect(alertTimes(bills, "2026-12-01T00:00:00Z", "2026-12-11T00:00:00Z")).toEqual([
      "a 2026-12-07T03:30:00.000Z",
      "a 2026-12-10T03:30:00.000Z",
    ]);
  });

  it("never changes a medicine's safety rules (D-031)", () => {
    const med = reminder({ category: "medicine", whenNotDone: "carry", alerts: [] });
    expect(whenNotDoneOf(med)).toBe("missed");
    expect(alertsOf(med)).toEqual([{ kind: "days", days: 0 }]);
  });

  it("decides what happens to missed repeats too", () => {
    const weekly = { ...reminder({ id: "w", category: "chore", dueDate: "2026-12-01" }), repeat: { kind: "fixed" as const, every: 1, unit: "week" as const }, repeatAnchor: "2026-12-01" };
    const now = new Date("2026-12-15T06:00:00Z");
    // A chore carries over, so done today, the missed week before is recorded Missed...
    expect(resolveOccurrence(weekly, [], "2026-12-15", "done", now, INDIA).entries.map((e) => e.outcome)).toEqual(["missed", "missed", "done"]);
    // ...but changed to stay Overdue, nothing is written off.
    expect(resolveOccurrence({ ...weekly, whenNotDone: "overdue" }, [], "2026-12-01", "done", now, INDIA).entries.map((e) => e.outcome)).toEqual(["done"]);
  });

  it("is saved from the form, except on medicines", () => {
    const base = { ...newDraft("home", "asha", "bill"), title: "Rent", dueDate: "2026-12-05" };
    expect(checkDraft({ ...base, alertsOverride: [{ kind: "days", days: 0 }, { kind: "days", days: 7 }], whenNotDoneOverride: "pass" })).toMatchObject({
      ok: true,
      value: { alert_offsets: [{ kind: "days", days: 7 }, { kind: "days", days: 0 }], when_not_done: "pass", custom_category_id: null },
    });
    expect(checkDraft({ ...base, alertsOverride: [{ kind: "days", days: 2 }] })).toMatchObject({ ok: false, field: "alertsOverride" });
    const med = { ...newDraft("home", "asha", "medicine"), title: "BP tablet", dueDate: "2026-12-05", alertsOverride: [], whenNotDoneOverride: "carry", customCategoryId: "x" };
    expect(checkDraft(med)).toMatchObject({ ok: true, value: { alert_offsets: null, when_not_done: null, custom_category_id: null } });
    expect(checkDraft({ ...base, category: "todo", customCategoryId: "cat-school" })).toMatchObject({ ok: true, value: { category: "todo", custom_category_id: "cat-school" } });
  });
});
