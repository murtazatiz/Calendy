import { describe, expect, it } from "vitest";
import { type AlertReminder, alertsBetween, dosesPerDay, needsReorder } from "./alerts";
import { type HistoryEntry, medicineDays, occurrencesToShow, resolveOccurrence, unrecordedLapses } from "./repeats";
import { reminderStatus } from "./status";

// Medicines (issues #16 and #17, D-031, D-042, D-069).

const INDIA = "Asia/Kolkata";
const zones = new Map([
  ["asha", INDIA],
  ["dad", INDIA],
]);
/** A time in India on 5 December 2026, as an instant. */
const ist = (hhmm: string, date = "2026-12-05") => new Date(`${date}T${hhmm}:00+05:30`);

function medicine(o: Partial<AlertReminder> = {}): AlertReminder {
  return {
    id: "m1",
    title: "Amlodipine",
    category: "medicine",
    important: true,
    dueDate: "2026-12-05",
    dueTime: "08:00",
    doneAt: null,
    repeat: { kind: "fixed", every: 1, unit: "day" },
    repeatAnchor: "2026-12-05",
    doseTimes: ["08:00", "20:00"],
    createdBy: "asha",
    assigneeId: "dad",
    ...o,
  };
}

const done = (date: string, time: string, at: string): HistoryEntry => ({ id: `h-${date}-${time}`, dueDate: date, dueTime: time, outcome: "done", at, by: "dad" });

function alerts(r: AlertReminder, history: HistoryEntry[], from: Date, until: Date) {
  return alertsBetween([r], { [r.id]: history }, zones, from, until).map((a) => `${a.personId} ${a.body}`);
}

describe("A dose's Alerts", () => {
  it("at the time and 30 minutes later go to whoever takes it; Missed at exactly 2 hours goes to the creator too", () => {
    const m = medicine();
    expect(alerts(m, [], ist("07:59"), ist("08:00"))).toEqual(["dad Time to take it (8:00 am)"]);
    expect(alerts(m, [], ist("08:29"), ist("08:30"))).toEqual(["dad Not marked Done yet: the 8:00 am dose"]);
    expect(alerts(m, [], ist("09:58"), ist("09:59"))).toEqual([]);
    expect(alerts(m, [], ist("09:59"), ist("10:00"))).toEqual([
      "dad Missed: the 8:00 am dose wasn’t marked Done",
      "asha Missed: the 8:00 am dose wasn’t marked Done",
    ]);
  });

  it("Done before 2 hours stops both the follow-up and the Missed Alert", () => {
    const taken = [done("2026-12-05", "08:00", "2026-12-05T02:40:00Z")];
    expect(alerts(medicine(), taken, ist("08:05"), ist("10:30"))).toEqual([]);
  });

  it("each dose of the day has its own Alerts", () => {
    const taken = [done("2026-12-05", "08:00", "2026-12-05T02:40:00Z")];
    expect(alerts(medicine(), taken, ist("19:59"), ist("20:00"))).toEqual(["dad Time to take it (8:00 pm)"]);
  });
});

describe("Doses in Today", () => {
  it("today's doses show one by one; a dose past 2 hours is Missed", () => {
    const items = occurrencesToShow(medicine(), [], ist("10:30"), INDIA);
    expect(items.map((i) => [i.key, reminderStatus(i, ist("10:30"), INDIA).text])).toEqual([
      ["m1:2026-12-05:08:00", "Missed at 8:00 am"],
      ["m1:2026-12-05:20:00", "Today, 8:00 pm"],
    ]);
  });

  it("missed doses never carry over: the next day shows only that day's doses", () => {
    const items = occurrencesToShow(medicine(), [], ist("07:00", "2026-12-06"), INDIA);
    expect(items.map((i) => i.key)).toEqual(["m1:2026-12-06:08:00", "m1:2026-12-06:20:00"]);
    expect(unrecordedLapses(medicine(), [], ist("07:00", "2026-12-06"), INDIA).map((l) => `${l.dueDate} ${l.dueTime}`)).toEqual([
      "2026-12-05 08:00",
      "2026-12-05 20:00",
    ]);
  });

  it("marking one dose Done records that dose only, and keeps the day open for the next", () => {
    const plan = resolveOccurrence(medicine(), [], "2026-12-05", "done", ist("08:10"), INDIA, "08:00");
    expect(plan).toEqual({ entries: [{ dueDate: "2026-12-05", dueTime: "08:00", outcome: "done" }], newDue: "2026-12-05" });
    const both = [done("2026-12-05", "08:00", "x"), done("2026-12-05", "20:00", "y")];
    expect(resolveOccurrence(medicine(), both.slice(0, 1), "2026-12-05", "done", ist("20:05"), INDIA, "20:00").newDue).toBe("2026-12-06");
  });
});

describe("A medicine added part-way through a day", () => {
  it("starts with the doses still to come, so earlier ones are never Missed", () => {
    const late = medicine({ firstDoseAfter: "15:30" });
    expect(occurrencesToShow(late, [], ist("16:00"), INDIA).map((i) => i.key)).toEqual(["m1:2026-12-05:20:00"]);
    expect(unrecordedLapses(late, [], ist("07:00", "2026-12-06"), INDIA).map((l) => l.dueTime)).toEqual(["20:00"]);
    expect(alerts(late, [], ist("07:00"), ist("11:00"))).toEqual([]);
    expect(Object.fromEntries(medicineDays(late, [], "2026-12-05", "2026-12-06", ist("16:00"), INDIA))).toEqual({
      "2026-12-05": { doses: 1, missed: 0 },
      "2026-12-06": { doses: 2, missed: 0 },
    });
  });
});

describe("Course (D-042)", () => {
  it("a 10-day Course has no doses after day 10", () => {
    const course = medicine({ repeatUntil: "2026-12-14", doseTimes: ["09:00"] });
    expect(occurrencesToShow(course, [], ist("08:00", "2026-12-14"), INDIA).map((i) => i.dueDate)).toEqual(["2026-12-14"]);
    expect(occurrencesToShow(course, [], ist("08:00", "2026-12-15"), INDIA)).toEqual([]);
    expect(alerts(course, [], ist("00:00", "2026-12-15"), ist("23:59", "2026-12-16"))).toEqual([]);
    expect([...medicineDays(course, [], "2026-12-01", "2026-12-31", ist("08:00", "2026-12-10"), INDIA).keys()]).toHaveLength(10);
  });
});

describe("Stock (D-042)", () => {
  it("asks to reorder when about 5 days are left, for once, twice and three times a day", () => {
    const once = medicine({ doseTimes: ["09:00"] });
    const twice = medicine();
    const thrice = medicine({ doseTimes: ["08:00", "14:00", "20:00"] });
    expect([dosesPerDay(once), dosesPerDay(twice), dosesPerDay(thrice)]).toEqual([1, 2, 3]);
    expect([needsReorder(5, 1), needsReorder(6, 1)]).toEqual([true, false]);
    expect([needsReorder(10, 2), needsReorder(11, 2)]).toEqual([true, false]);
    expect([needsReorder(15, 3), needsReorder(16, 3)]).toEqual([true, false]);
    expect(needsReorder(null, 1)).toBe(false);
  });

  it("sends one reorder Alert per refill, to whoever takes it and whoever set it up", () => {
    const low = medicine({ stock: 8, stockSetAt: "2026-12-01T00:00:00Z" });
    const run = (from: string, until: string) =>
      alertsBetween([low], {}, zones, ist(from), ist(until)).filter((a) => a.title.startsWith("Reorder"));
    const first = run("11:00", "11:01");
    expect(first.map((a) => `${a.personId} ${a.body}`)).toEqual(["dad 8 doses left, about 4 days.", "asha 8 doses left, about 4 days."]);
    // Every run proposes it with the same key, so the Alert log lets it out only once.
    expect(run("11:01", "11:02").map((a) => a.key)).toEqual(first.map((a) => a.key));
  });
});

describe("The Calendar's medicine marker (D-069)", () => {
  it("counts each day's doses, and the Missed ones", () => {
    const m = medicine({ dueDate: "2026-12-04", repeatAnchor: "2026-12-03" });
    const history: HistoryEntry[] = [
      done("2026-12-03", "08:00", "a"),
      { id: "x", dueDate: "2026-12-03", dueTime: "20:00", outcome: "missed", at: "b", by: null },
    ];
    const days = medicineDays(m, history, "2026-12-01", "2026-12-07", ist("10:30"), INDIA);
    expect(Object.fromEntries(days)).toEqual({
      "2026-12-03": { doses: 2, missed: 1 },
      "2026-12-04": { doses: 2, missed: 2 },
      "2026-12-05": { doses: 2, missed: 1 },
      "2026-12-06": { doses: 2, missed: 0 },
      "2026-12-07": { doses: 2, missed: 0 },
    });
  });
});
