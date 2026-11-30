import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, category, isCategory, type CategoryId } from "./categories";
import { daysBetween, formatTime, reminderStatus, todayBoard, type ReminderFacts } from "./status";

const INDIA = "Asia/Kolkata";
// 30 November 2026, 10:00 am in India.
const NOW = new Date("2026-11-30T04:30:00Z");

function facts(overrides: Partial<ReminderFacts> & { category?: CategoryId } = {}): ReminderFacts {
  const cat = overrides.category ?? "todo";
  return {
    category: cat,
    important: overrides.important ?? category(cat).important,
    dueDate: null,
    dueTime: null,
    doneAt: null,
    ...overrides,
  };
}

const status = (f: Partial<ReminderFacts>, now = NOW, tz = INDIA) => reminderStatus(facts(f), now, tz);

describe("Categories", () => {
  it("has the eight built-ins, Important by default for Medicine, Bill, Renewal and Warranty (D-040, D-047)", () => {
    expect(CATEGORIES.map((c) => c.label)).toEqual([
      "Medicine", "Bill", "Appointment", "Servicing", "Warranty", "Renewal", "Chore", "To-do",
    ]);
    expect(CATEGORIES.filter((c) => c.important).map((c) => c.id).sort()).toEqual(
      ["bill", "medicine", "renewal", "warranty"],
    );
    expect(isCategory("bill")).toBe(true);
    expect(isCategory("Bill")).toBe(false);
  });

  it("matches the list the database accepts", () => {
    const dir = join(__dirname, "../../../../supabase/migrations");
    const sql = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
    const match = sql.match(/category in \(([^)]+)\)/);
    expect(match, "reminders.category check").not.toBeNull();
    const inDb = match![1].split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(inDb).toEqual(CATEGORIES.map((c) => c.id));
  });
});

describe("Today, Upcoming and Done (#6)", () => {
  it("a Reminder due today is blue and sits in Later today", () => {
    expect(status({ dueDate: "2026-11-30" })).toMatchObject({ state: "today", tone: "blue", text: "Today", group: "today" });
    expect(status({ dueDate: "2026-11-30", dueTime: "17:30" })).toMatchObject({ text: "Today, 5:30 pm", group: "today" });
  });

  it("an upcoming Reminder is neutral, in Coming up for the next 7 days and Further ahead after that", () => {
    expect(status({ dueDate: "2026-12-01" })).toMatchObject({ state: "upcoming", tone: "neutral", text: "Tomorrow", group: "coming" });
    expect(status({ dueDate: "2026-12-07" })).toMatchObject({ text: "In 7 days", group: "coming" });
    expect(status({ dueDate: "2026-12-08" })).toMatchObject({ text: "In 8 days", group: "later" });
  });

  it("a to-do with no date waits in Anytime", () => {
    expect(status({})).toMatchObject({ state: "undated", tone: "neutral", group: "anytime" });
  });

  it("Done shows grey, in Done today only on the day it was done", () => {
    const doneThisMorning = status({ dueDate: "2026-11-30", doneAt: "2026-11-30T03:00:00Z" });
    expect(doneThisMorning).toMatchObject({ state: "done", tone: "done", text: "Done", group: "done" });
    // 11 pm on the 29th in India is still yesterday, even though it is the 29th in UTC too.
    expect(status({ dueDate: "2026-11-29", doneAt: "2026-11-29T17:30:00Z" }).group).toBeNull();
    // 1 am on the 30th in India is today, though it was still the 29th in UTC.
    expect(status({ dueDate: "2026-11-29", doneAt: "2026-11-29T19:30:00Z" }).group).toBe("done");
  });

  it("'today' is the viewer's own date: 10 am in India is still the 29th in New York", () => {
    expect(status({ dueDate: "2026-11-30" }, NOW, "America/New_York")).toMatchObject({ text: "Tomorrow" });
  });
});

describe("Late things (#7, D-028)", () => {
  it("to-dos and chores Carry over to today, counting the days", () => {
    expect(status({ category: "todo", dueDate: "2026-11-29" })).toMatchObject({
      state: "carried", text: "Carried over 1 day", group: "needs", daysLate: 1,
    });
    expect(status({ category: "chore", dueDate: "2026-11-27" })).toMatchObject({ text: "Carried over 3 days" });
  });

  it("carrying over counts across a month end and a year end", () => {
    const dec2 = new Date("2026-12-02T06:00:00Z");
    expect(status({ category: "todo", dueDate: "2026-11-29" }, dec2)).toMatchObject({ text: "Carried over 3 days" });
    const jan1 = new Date("2027-01-01T06:00:00Z");
    expect(status({ category: "chore", dueDate: "2026-12-31" }, jan1)).toMatchObject({ text: "Carried over 1 day" });
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2); // leap year
  });

  it("bills, renewals, warranties and servicing stay on their date as Overdue", () => {
    for (const cat of ["bill", "renewal", "warranty", "servicing"] as const) {
      expect(status({ category: cat, dueDate: "2026-11-27" }), cat).toMatchObject({
        state: "overdue", text: "Overdue 3 days", group: "needs", daysLate: 3,
      });
    }
  });

  it("an appointment Passes quietly once its time has gone by", () => {
    expect(status({ category: "appointment", dueDate: "2026-11-30", dueTime: "09:00" })).toMatchObject({
      state: "passed", group: null,
    });
    expect(status({ category: "appointment", dueDate: "2026-11-30", dueTime: "11:00" })).toMatchObject({
      state: "today", group: "today",
    });
    expect(status({ category: "appointment", dueDate: "2026-11-28" })).toMatchObject({ state: "passed", group: null });
  });

  it("a medicine is Missed 2 hours after its time and never carries over (D-031)", () => {
    expect(status({ category: "medicine", dueDate: "2026-11-30", dueTime: "08:30" })).toMatchObject({
      state: "today", text: "Today, 8:30 am",
    });
    expect(status({ category: "medicine", dueDate: "2026-11-30", dueTime: "07:59" })).toMatchObject({
      state: "missed", tone: "red", text: "Missed at 7:59 am", group: "needs",
    });
    expect(status({ category: "medicine", dueDate: "2026-11-29", dueTime: "08:00" })).toMatchObject({
      state: "missed", group: null,
    });
  });

  it("late and Important is red; late otherwise is amber (D-047)", () => {
    expect(status({ category: "bill", dueDate: "2026-11-29" }).tone).toBe("red");
    expect(status({ category: "bill", important: false, dueDate: "2026-11-29" }).tone).toBe("amber");
    expect(status({ category: "todo", dueDate: "2026-11-29" }).tone).toBe("amber");
    expect(status({ category: "todo", important: true, dueDate: "2026-11-29" }).tone).toBe("red");
  });

  it("being Important doesn't change anything until it's late", () => {
    expect(status({ category: "bill", dueDate: "2026-11-30" }).tone).toBe("blue");
    expect(status({ category: "bill", dueDate: "2026-12-03" }).tone).toBe("neutral");
  });
});

describe("Today's groups", () => {
  it("sorts each group: red first then most late, by time, by title, latest Done first", () => {
    const r = (title: string, f: Partial<ReminderFacts>) => ({ ...facts(f), title });
    const board = todayBoard(
      [
        r("Water plants", { category: "chore", dueDate: "2026-11-28" }),
        r("Electricity bill", { category: "bill", dueDate: "2026-11-29" }),
        r("Phone bill", { category: "bill", dueDate: "2026-11-26" }),
        r("Call plumber", { dueDate: "2026-11-30", dueTime: "18:00" }),
        r("Buy milk", { dueDate: "2026-11-30" }),
        r("Gym", { dueDate: "2026-11-30", dueTime: "07:00" }),
        r("Renew PUC", { category: "renewal", dueDate: "2026-12-04" }),
        r("AC service", { category: "servicing", dueDate: "2026-12-02" }),
        r("Passport", { category: "renewal", dueDate: "2027-03-01" }),
        r("Pillow covers", {}),
        r("Fix shelf", {}),
        r("Paid rent", { category: "bill", dueDate: "2026-11-30", doneAt: "2026-11-30T02:00:00Z" }),
        r("Took vitamins", { category: "medicine", dueDate: "2026-11-30", doneAt: "2026-11-30T04:00:00Z" }),
        r("Old appointment", { category: "appointment", dueDate: "2026-11-20" }),
      ],
      NOW,
      INDIA,
    );
    const titles = (g: keyof typeof board) => board[g].map((p) => p.reminder.title);
    expect(titles("needs")).toEqual(["Phone bill", "Electricity bill", "Water plants"]);
    expect(titles("today")).toEqual(["Buy milk", "Gym", "Call plumber"]);
    expect(titles("anytime")).toEqual(["Fix shelf", "Pillow covers"]);
    expect(titles("coming")).toEqual(["AC service", "Renew PUC"]);
    expect(titles("later")).toEqual(["Passport"]);
    expect(titles("done")).toEqual(["Took vitamins", "Paid rent"]);
  });
});

describe("Times", () => {
  it("reads 24-hour times the Indian way", () => {
    expect(formatTime("00:05")).toBe("12:05 am");
    expect(formatTime("09:00:00")).toBe("9:00 am");
    expect(formatTime("12:00")).toBe("12:00 pm");
    expect(formatTime("17:30")).toBe("5:30 pm");
  });
});
