import { describe, expect, it } from "vitest";
import { category, type CategoryId } from "./categories";
import {
  addInterval,
  defaultRepeatKind,
  describeRepeat,
  fixedDatesBetween,
  type HistoryEntry,
  historySummary,
  nextFixedAfter,
  occurrencesToShow,
  type Repeat,
  resolveOccurrence,
  type SeriesFacts,
  unrecordedLapses,
} from "./repeats";
import { reminderStatus } from "./status";

const INDIA = "Asia/Kolkata";
/** Noon in India on a date. */
const on = (date: string) => new Date(`${date}T06:30:00Z`);

const monthly: Repeat = { kind: "fixed", every: 1, unit: "month" };
const daily: Repeat = { kind: "fixed", every: 1, unit: "day" };
const weekly: Repeat = { kind: "fixed", every: 1, unit: "week" };

function series(o: Partial<SeriesFacts> & { category?: CategoryId } = {}): SeriesFacts {
  const cat = o.category ?? "todo";
  return {
    id: "r1",
    title: "Thing",
    category: cat,
    important: category(cat).important,
    dueDate: "2026-12-01",
    dueTime: null,
    doneAt: null,
    repeat: daily,
    repeatAnchor: o.dueDate ?? "2026-12-01",
    ...o,
  };
}

let n = 0;
const entry = (dueDate: string, outcome: HistoryEntry["outcome"], at = `${dueDate}T05:00:00Z`): HistoryEntry => ({
  id: `h${++n}`,
  dueDate,
  dueTime: null,
  outcome,
  at,
  by: "asha",
});

describe("Fixed repeats follow the calendar", () => {
  it("monthly on the 15th", () => {
    expect(fixedDatesBetween("2026-01-15", monthly, "2026-01-01", "2026-04-30")).toEqual([
      "2026-01-15", "2026-02-15", "2026-03-15", "2026-04-15",
    ]);
  });

  it("the 31st falls on the last day of shorter months, then returns to the 31st", () => {
    expect(fixedDatesBetween("2026-01-31", monthly, "2026-01-01", "2026-05-31")).toEqual([
      "2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30", "2026-05-31",
    ]);
    expect(addInterval("2028-01-31", 1, "month")).toBe("2028-02-29");
    expect(addInterval("2028-02-29", 1, "year")).toBe("2029-02-28");
  });

  it("weekly, every 2 weeks, and daily", () => {
    expect(fixedDatesBetween("2026-12-07", weekly, "2026-12-01", "2026-12-31")).toEqual([
      "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28",
    ]);
    expect(nextFixedAfter("2026-12-07", { kind: "fixed", every: 2, unit: "week" }, "2026-12-07")).toBe("2026-12-21");
    expect(nextFixedAfter("2026-12-01", daily, "2027-03-01")).toBe("2027-03-02");
  });

  it("finds far-off occurrences without walking from the start", () => {
    expect(nextFixedAfter("2020-01-31", monthly, "2030-02-10")).toBe("2030-02-28");
  });

  it("reads plainly", () => {
    expect(describeRepeat(monthly)).toBe("Every month");
    expect(describeRepeat({ kind: "rolling", every: 6, unit: "month" })).toBe("Every 6 months");
  });

  it("servicing defaults to Rolling, everything else to Fixed (D-012)", () => {
    expect(defaultRepeatKind("servicing")).toBe("rolling");
    expect(defaultRepeatKind("bill")).toBe("fixed");
  });
});

describe("Rolling repeats count from when it was done", () => {
  const ac = series({
    category: "servicing",
    dueDate: "2026-06-01",
    repeat: { kind: "rolling", every: 6, unit: "month" },
    repeatAnchor: null,
  });

  it("an AC service due 1 June and done 20 June is next due 20 December", () => {
    expect(resolveOccurrence(ac, [], "2026-06-01", "done", on("2026-06-20"), INDIA)).toEqual({
      entries: [{ dueDate: "2026-06-01", dueTime: null, outcome: "done" }],
      newDue: "2026-12-20",
    });
  });

  it("stays Overdue until done, with nothing new piling up", () => {
    const shown = occurrencesToShow(ac, [], on("2026-06-20"), INDIA);
    expect(shown.map((o) => o.dueDate)).toEqual(["2026-06-01"]);
    expect(reminderStatus(shown[0], on("2026-06-20"), INDIA).text).toBe("Overdue 19 days");
  });
});

describe("Today shows each repeat's current occurrence", () => {
  it("a daily to-do missed on Monday shows once on Tuesday, and Monday is Missed (D-030)", () => {
    const water = series({ dueDate: "2026-11-30", repeatAnchor: "2026-11-30" }); // Monday
    const tuesday = on("2026-12-01");
    expect(occurrencesToShow(water, [], tuesday, INDIA).map((o) => o.dueDate)).toEqual(["2026-12-01"]);
    expect(unrecordedLapses(water, [], tuesday, INDIA)).toEqual([{ dueDate: "2026-11-30", dueTime: null, outcome: "missed" }]);
    // Doing Tuesday's records Monday as Missed, and moves on to Wednesday.
    expect(resolveOccurrence(water, [], "2026-12-01", "done", tuesday, INDIA)).toEqual({
      entries: [
        { dueDate: "2026-11-30", dueTime: null, outcome: "missed" },
        { dueDate: "2026-12-01", dueTime: null, outcome: "done" },
      ],
      newDue: "2026-12-02",
    });
  });

  it("a weekly chore carries over until next week's is due", () => {
    const sweep = series({ category: "chore", repeat: weekly, dueDate: "2026-11-30", repeatAnchor: "2026-11-30" });
    const shown = occurrencesToShow(sweep, [], on("2026-12-02"), INDIA);
    expect(shown.map((o) => o.dueDate)).toEqual(["2026-11-30"]);
    expect(reminderStatus(shown[0], on("2026-12-02"), INDIA).text).toBe("Carried over 2 days");
  });

  it("two unpaid monthly bills both stay visible as Overdue", () => {
    const rent = series({ category: "bill", repeat: monthly, dueDate: "2026-10-15", repeatAnchor: "2026-10-15" });
    const now = on("2026-11-20");
    const shown = occurrencesToShow(rent, [], now, INDIA);
    expect(shown.map((o) => [o.dueDate, reminderStatus(o, now, INDIA).text])).toEqual([
      ["2026-10-15", "Overdue 36 days"],
      ["2026-11-15", "Overdue 5 days"],
    ]);
    // Paying November first leaves October Overdue.
    const plan = resolveOccurrence(rent, [], "2026-11-15", "done", now, INDIA);
    expect(plan).toEqual({ entries: [{ dueDate: "2026-11-15", dueTime: null, outcome: "done" }], newDue: "2026-10-15" });
    const after = occurrencesToShow(rent, [entry("2026-11-15", "done", "2026-11-20T06:00:00Z")], now, INDIA);
    expect(after.map((o) => [o.dueDate, o.doneAt ? "done" : "open"])).toEqual([
      ["2026-11-15", "done"],
      ["2026-10-15", "open"],
    ]);
  });

  it("when nothing is due yet, the next occurrence shows", () => {
    const rent = series({ category: "bill", repeat: monthly, dueDate: "2026-12-15", repeatAnchor: "2026-12-15" });
    expect(occurrencesToShow(rent, [], on("2026-12-10"), INDIA).map((o) => o.dueDate)).toEqual(["2026-12-15"]);
  });

  it("after today's is done, it shows in Done today and tomorrow's comes up", () => {
    const gym = series({ dueDate: "2026-12-02", repeatAnchor: "2026-12-01" });
    const history = [entry("2026-12-01", "done", "2026-12-01T03:00:00Z")];
    const shown = occurrencesToShow(gym, history, on("2026-12-01"), INDIA);
    expect(shown.map((o) => [o.key, o.doneAt ? "done" : "open"])).toEqual([
      ["r1:2026-12-01", "done"],
      ["r1:2026-12-02", "open"],
    ]);
  });

  it("a past dose is Missed and only today's dose shows (D-031)", () => {
    const pill = series({ category: "medicine", dueDate: "2026-11-29", dueTime: "08:00", repeatAnchor: "2026-11-29" });
    const shown = occurrencesToShow(pill, [], on("2026-12-01"), INDIA);
    expect(shown.map((o) => o.dueDate)).toEqual(["2026-12-01"]);
    expect(unrecordedLapses(pill, [], on("2026-12-01"), INDIA).map((l) => l.dueDate)).toEqual(["2026-11-29", "2026-11-30"]);
  });

  it("a past appointment Passes; the next one shows", () => {
    const physio = series({ category: "appointment", repeat: weekly, dueDate: "2026-11-25", repeatAnchor: "2026-11-25" });
    expect(occurrencesToShow(physio, [], on("2026-11-27"), INDIA).map((o) => o.dueDate)).toEqual(["2026-12-02"]);
    expect(unrecordedLapses(physio, [], on("2026-11-27"), INDIA)).toEqual([{ dueDate: "2026-11-25", dueTime: null, outcome: "passed" }]);
  });

  it("a Reminder that doesn't repeat is shown as it is", () => {
    const once = series({ repeat: null, repeatAnchor: null, dueDate: "2026-12-05" });
    expect(occurrencesToShow(once, [], on("2026-12-01"), INDIA)).toHaveLength(1);
    expect(occurrencesToShow(once, [], on("2026-12-01"), INDIA)[0].key).toBe("r1");
  });
});

describe("Skip and one-off changes", () => {
  it("Skip records the occurrence and moves on to the next", () => {
    const rent = series({ category: "bill", repeat: monthly, dueDate: "2026-12-15", repeatAnchor: "2026-12-15" });
    expect(resolveOccurrence(rent, [], "2026-12-15", "skipped", on("2026-12-10"), INDIA)).toEqual({
      entries: [{ dueDate: "2026-12-15", dueTime: null, outcome: "skipped" }],
      newDue: "2027-01-15",
    });
  });

  it("changing just this one moves the series on, and keeps the rest of the schedule", () => {
    const gym = series({ repeat: weekly, dueDate: "2026-12-07", repeatAnchor: "2026-11-30" });
    expect(resolveOccurrence(gym, [], "2026-12-07", "moved", on("2026-12-03"), INDIA).newDue).toBe("2026-12-14");
  });
});

describe("History summary", () => {
  it("counts what was done in the last 30 days", () => {
    const entries = [entry("2026-11-28", "done"), entry("2026-11-29", "missed"), entry("2026-11-30", "done"), entry("2026-10-01", "done")];
    expect(historySummary(entries, on("2026-12-01"), INDIA)).toBe("Done 2 of 3 in the last 30 days");
    expect(historySummary([], on("2026-12-01"), INDIA)).toBeNull();
  });
});
