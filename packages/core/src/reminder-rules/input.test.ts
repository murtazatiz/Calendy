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
        dose: null,
        dose_times: null,
        stock: null,
        repeat_until: null,
        amount: null,
        currency: null,
        custom_category_id: null,
        alert_offsets: null,
        when_not_done: null,
      },
    });
  });

  it("keeps the amount on Bills and Renewals, in rupees unless said otherwise (issue #22)", () => {
    expect(checkDraft(draft({ category: "bill", amount: "₹2,340.50" }))).toMatchObject({ ok: true, value: { amount: 2340.5, currency: "INR" } });
    expect(checkDraft(draft({ category: "renewal", amount: "12.99", currency: "USD" }))).toMatchObject({ ok: true, value: { amount: 12.99, currency: "USD" } });
    expect(checkDraft(draft({ category: "bill", amount: "" }))).toMatchObject({ ok: true, value: { amount: null, currency: null } });
    expect(checkDraft(draft({ category: "chore", amount: "500" }))).toMatchObject({ ok: true, value: { amount: null } });
    expect(checkDraft(draft({ category: "bill", amount: "a lot" }))).toMatchObject({ ok: false, field: "amount" });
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

describe("Medicines in the form (#16, #17)", () => {
  const med = (o: Partial<ReminderDraft> = {}) => draft({ ...newDraft("home", "asha", "medicine"), title: "Amlodipine", dueDate: "2026-12-05", ...o });

  it("start as a daily repeat with one dose time", () => {
    expect(newDraft("home", "asha", "medicine")).toMatchObject({ repeats: true, repeatUnit: "day", repeatEvery: 1, doseTimes: ["09:00"] });
  });

  it("save their doses in order, Stock, and a Course as its last day", () => {
    expect(checkDraft(med({ dose: " 1  tablet ", doseTimes: ["20:00", "08:00"], stock: "30", courseDays: "10" }))).toMatchObject({
      ok: true,
      value: { dose: "1 tablet", dose_times: ["08:00", "20:00"], due_time: "08:00", stock: 30, repeat_until: "2026-12-14" },
    });
  });

  it("explain what's wrong", () => {
    expect(checkDraft(med({ doseTimes: [] }))).toMatchObject({ ok: false, field: "doseTimes" });
    expect(checkDraft(med({ stock: "-2" }))).toMatchObject({ ok: false, field: "stock" });
    expect(checkDraft(med({ courseDays: "0" }))).toMatchObject({ ok: false, field: "courseDays" });
  });

  it("leave other Categories without medicine details", () => {
    expect(checkDraft(draft({ dose: "x", stock: "4" }))).toMatchObject({ ok: true, value: { dose: null, stock: null, dose_times: null } });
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
