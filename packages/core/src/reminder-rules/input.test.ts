import { describe, expect, it } from "vitest";
import { checkDraft, forWhom, newDraft, type ReminderDraft } from "./input";

const draft = (overrides: Partial<ReminderDraft> = {}): ReminderDraft => ({
  ...newDraft("home", "asha"),
  title: "Pay electricity bill",
  ...overrides,
});

describe("A new Reminder's form", () => {
  it("starts Shared, for the person adding it, with the Category's Important default", () => {
    expect(newDraft("home", "asha")).toMatchObject({ category: "todo", important: false, isPrivate: false, assigneeId: "asha" });
    expect(newDraft("home", "asha", "bill").important).toBe(true);
  });
});

describe("Checking a Reminder before saving", () => {
  it("tidies and accepts a good one", () => {
    const result = checkDraft(draft({ title: "  Pay   electricity bill ", dueDate: "2026-12-05", dueTime: "09:30", notes: "  " }));
    expect(result).toEqual({
      ok: true,
      value: {
        title: "Pay electricity bill",
        category: "todo",
        important: false,
        due_date: "2026-12-05",
        due_time: "09:30",
        notes: null,
        household_id: "home",
        assignee_id: "asha",
        is_private: false,
        repeat_kind: null,
        repeat_every: null,
        repeat_unit: null,
      },
    });
  });

  it("allows a plain to-do with no date (D-010)", () => {
    expect(checkDraft(draft())).toMatchObject({ ok: true, value: { due_date: null, due_time: null } });
  });

  it("explains what's missing or wrong", () => {
    expect(checkDraft(draft({ title: "   " }))).toMatchObject({ ok: false, field: "title" });
    expect(checkDraft(draft({ title: "x".repeat(141) }))).toMatchObject({ ok: false, field: "title" });
    expect(checkDraft(draft({ category: "party" }))).toMatchObject({ ok: false, field: "category" });
    expect(checkDraft(draft({ dueDate: "2026-02-30" }))).toMatchObject({ ok: false, field: "dueDate" });
    expect(checkDraft(draft({ dueDate: "05/12/2026" }))).toMatchObject({ ok: false, field: "dueDate" });
    expect(checkDraft(draft({ dueDate: "2026-12-05", dueTime: "25:00" }))).toMatchObject({ ok: false, field: "dueTime" });
    expect(checkDraft(draft({ dueTime: "09:00" }))).toMatchObject({
      ok: false, field: "dueTime", message: "Pick a date for this time too.",
    });
  });

  it("accepts times with seconds, as the database sends them back", () => {
    expect(checkDraft(draft({ dueDate: "2026-12-05", dueTime: "09:30:00" }))).toMatchObject({ ok: true, value: { due_time: "09:30" } });
  });
});

describe("Repeats in the form", () => {
  it("start off, with Rolling for servicing and Fixed otherwise (D-012)", () => {
    expect(newDraft("home", "asha", "servicing")).toMatchObject({ repeats: false, repeatKind: "rolling", repeatUnit: "month" });
    expect(newDraft("home", "asha", "bill")).toMatchObject({ repeatKind: "fixed" });
  });

  it("need a first date and a sensible interval", () => {
    expect(checkDraft(draft({ repeats: true }))).toMatchObject({ ok: false, field: "dueDate" });
    expect(checkDraft(draft({ repeats: true, dueDate: "2026-12-15", repeatEvery: 0 }))).toMatchObject({ ok: false, field: "repeatEvery" });
    expect(checkDraft(draft({ repeats: true, dueDate: "2026-12-15", repeatEvery: 1, repeatUnit: "month", repeatKind: "fixed" }))).toMatchObject({
      ok: true,
      value: { repeat_kind: "fixed", repeat_every: 1, repeat_unit: "month" },
    });
  });
});

describe("Who a tile says it's for", () => {
  const names: Record<string, string> = { asha: "Asha", ravi: "Ravi" };
  const nameOf = (id: string) => names[id];

  it("says nothing when it's for the person who added it", () => {
    expect(forWhom("asha", "asha", "ravi", nameOf)).toBeNull();
  });

  it("shows who it's from and to, from the viewer's side", () => {
    expect(forWhom("asha", "ravi", "asha", nameOf)).toBe("You → Ravi");
    expect(forWhom("asha", "ravi", "ravi", nameOf)).toBe("Asha → You");
    expect(forWhom("asha", "ravi", "meera", nameOf)).toBe("Asha → Ravi");
    expect(forWhom(null, "ravi", "ravi", nameOf)).toBe("Someone → You");
  });
});
