import { describe, expect, it } from "vitest";
import {
  type AlertReminder,
  type AlertSettings,
  alertRecipients,
  alertsBetween,
  DEFAULT_ALERT_SETTINGS,
  inQuietHours,
  snoozeUntil,
  summaryItemsFor,
  summaryText,
  summaryTime,
  zonedTime,
} from "./alerts";
import { category, type CategoryId } from "./categories";

const zones = new Map([
  ["asha", "Asia/Kolkata"],
  ["ravi", "Asia/Kolkata"],
  ["meera", "Europe/London"],
]);

function reminder(o: Partial<AlertReminder> & { category?: CategoryId } = {}): AlertReminder {
  const cat = o.category ?? "todo";
  return {
    id: "r1",
    title: "Electricity bill",
    category: cat,
    important: category(cat).important,
    dueDate: "2026-12-05",
    dueTime: null,
    doneAt: null,
    repeat: null,
    repeatAnchor: null,
    createdBy: "asha",
    assigneeId: "asha",
    ...o,
  };
}

/** Every Alert in a stretch of time, as "who at what local time: what". */
function run(rs: AlertReminder[], from: string, until: string) {
  return alertsBetween(rs, {}, zones, new Date(from), new Date(until)).map(
    (a) => `${a.personId} ${a.fireAt.toISOString()} ${a.body}`,
  );
}

describe("Local time", () => {
  it("finds the moment a wall-clock time happens in a time zone", () => {
    expect(zonedTime("2026-12-05", "09:00", "Asia/Kolkata").toISOString()).toBe("2026-12-05T03:30:00.000Z");
    expect(zonedTime("2026-07-05", "09:00", "Europe/London").toISOString()).toBe("2026-07-05T08:00:00.000Z");
    expect(zonedTime("2026-12-05", "09:00", "Europe/London").toISOString()).toBe("2026-12-05T09:00:00.000Z");
  });
});

describe("Who gets Alerts (D-056)", () => {
  it("the Assignee and the creator, once each, and nobody else", () => {
    expect(alertRecipients({ createdBy: "asha", assigneeId: "ravi" })).toEqual(["ravi", "asha"]);
    expect(alertRecipients({ createdBy: "asha", assigneeId: "asha" })).toEqual(["asha"]);
  });
});

describe("Default Alerts by Category (D-040)", () => {
  it("a bill: 3 days before and on the day, at 9 am local time, then a follow-up the day after", () => {
    expect(run([reminder({ category: "bill" })], "2026-11-25T00:00:00Z", "2026-12-10T00:00:00Z")).toEqual([
      "asha 2026-12-02T03:30:00.000Z Due in 3 days",
      "asha 2026-12-05T03:30:00.000Z Due today",
      "asha 2026-12-06T03:30:00.000Z Overdue since yesterday. Mark it Done once it’s sorted.",
    ]);
  });

  it("an appointment: the day before and an hour before its time", () => {
    const dentist = reminder({ title: "Dentist", category: "appointment", dueTime: "16:30" });
    expect(run([dentist], "2026-12-01T00:00:00Z", "2026-12-06T00:00:00Z")).toEqual([
      "asha 2026-12-04T11:00:00.000Z Due tomorrow, 4:30 pm",
      "asha 2026-12-05T10:00:00.000Z In 1 hour, at 4:30 pm",
    ]);
  });

  it("a renewal: 30, 7 and 1 day before", () => {
    const puc = reminder({ category: "renewal", dueDate: "2027-01-10" });
    expect(run([puc], "2026-12-01T00:00:00Z", "2027-01-11T00:00:00Z").map((a) => a.split(" ").slice(2).join(" "))).toEqual([
      "Due in 30 days",
      "Due in 7 days",
      "Due tomorrow",
    ]);
  });

  it("a medicine at its time, every day it repeats, with a follow-up and a Missed Alert", () => {
    const pill = reminder({
      title: "BP tablet",
      category: "medicine",
      dueDate: "2026-12-01",
      dueTime: "08:00",
      repeat: { kind: "fixed", every: 1, unit: "day" },
      repeatAnchor: "2026-12-01",
    });
    expect(run([pill], "2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z")).toEqual([
      "asha 2026-12-01T02:30:00.000Z Time to take it (8:00 am)",
      "asha 2026-12-01T03:00:00.000Z Not marked Done yet: the 8:00 am dose",
      "asha 2026-12-01T04:30:00.000Z Missed: the 8:00 am dose wasn’t marked Done",
    ]);
  });

  it("someone abroad gets theirs at their own 9 am (D-026)", () => {
    const shared = reminder({ category: "todo", createdBy: "asha", assigneeId: "meera" });
    expect(run([shared], "2026-12-04T00:00:00Z", "2026-12-06T00:00:00Z")).toEqual([
      "asha 2026-12-05T03:30:00.000Z Due today",
      "meera 2026-12-05T09:00:00.000Z Due today",
    ]);
  });
});

describe("Exactly once", () => {
  it("each Alert falls in exactly one minute of a minute-by-minute run, with a stable key", () => {
    const bill = reminder({ category: "bill" });
    const keys: string[] = [];
    const start = new Date("2026-12-05T03:00:00Z").getTime();
    for (let minute = 0; minute < 60; minute++) {
      const from = new Date(start + minute * 60_000);
      const until = new Date(start + (minute + 1) * 60_000);
      keys.push(...alertsBetween([bill], {}, zones, from, until).map((a) => a.key));
    }
    expect(keys).toEqual(["r1:2026-12-05:d0:asha"]);
  });

  it("nothing for things already Done, or occurrences already resolved", () => {
    expect(run([reminder({ doneAt: "2026-12-04T10:00:00Z" })], "2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z")).toEqual([]);
    const rent = reminder({
      category: "bill",
      dueDate: "2026-12-05",
      repeat: { kind: "fixed", every: 1, unit: "month" },
      repeatAnchor: "2026-11-05",
    });
    const history = { r1: [{ id: "h", dueDate: "2026-12-05", dueTime: null, outcome: "done" as const, at: "2026-12-04T00:00:00Z", by: "asha" }] };
    expect(alertsBetween([rent], history, zones, new Date("2026-12-04T00:00:00Z"), new Date("2026-12-07T00:00:00Z"))).toEqual([]);
  });

  it("nothing for Reminders without a date", () => {
    expect(run([reminder({ dueDate: null })], "2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z")).toEqual([]);
  });
});

describe("Snooze", () => {
  it("15 minutes, an hour, or 8 am tomorrow, local time", () => {
    const now = new Date("2026-12-05T10:00:00Z");
    expect(snoozeUntil("15m", now, "Asia/Kolkata").toISOString()).toBe("2026-12-05T10:15:00.000Z");
    expect(snoozeUntil("1h", now, "Asia/Kolkata").toISOString()).toBe("2026-12-05T11:00:00.000Z");
    expect(snoozeUntil("morning", now, "Asia/Kolkata").toISOString()).toBe("2026-12-06T02:30:00.000Z");
  });
});

describe("Quiet hours (D-041)", () => {
  const india: AlertSettings = { ...DEFAULT_ALERT_SETTINGS, timeZone: "Asia/Kolkata" };
  const settings = new Map<string, AlertSettings>([["asha", india]]);
  const run = (rs: AlertReminder[], from: string, until: string) =>
    alertsBetween(rs, {}, settings, new Date(from), new Date(until)).map((a) => `${a.fireAt.toISOString()} ${a.body}`);

  it("knows when quiet hours are, across midnight", () => {
    expect(inQuietHours("23:30", india)).toBe(true);
    expect(inQuietHours("06:59", india)).toBe(true);
    expect(inQuietHours("07:00", india)).toBe(false);
    expect(inQuietHours("23:30", { ...india, quietOn: false })).toBe(false);
  });

  it("holds an Alert that falls in quiet hours until they end at 7 am", () => {
    const late = reminder({ title: "Pay rent", category: "bill", dueDate: "2026-12-08", dueTime: "05:00" });
    // 3 days before at 5 am waits until 7 am; on the day, the 5 am the person chose goes through.
    expect(run([late], "2026-12-04T00:00:00Z", "2026-12-09T00:00:00Z")).toEqual([
      "2026-12-05T01:30:00.000Z Due in 3 days, 5:00 am",
      "2026-12-07T23:30:00.000Z Today at 5:00 am",
    ]);
  });

  it("lets medicines through at their time", () => {
    const pill = reminder({ title: "Night tablet", category: "medicine", dueDate: "2026-12-05", dueTime: "23:00" });
    expect(run([pill], "2026-12-05T00:00:00Z", "2026-12-06T00:00:00Z")).toEqual([
      "2026-12-05T17:30:00.000Z Time to take it (11:00 pm)",
      "2026-12-05T18:00:00.000Z Not marked Done yet: the 11:00 pm dose",
      "2026-12-05T19:30:00.000Z Missed: the 11:00 pm dose wasn’t marked Done",
    ]);
  });

  it("lets through a time the person chose inside quiet hours, but not the reminders days before it", () => {
    const flight = reminder({ title: "Airport taxi", category: "todo", dueDate: "2026-12-05", dueTime: "05:30" });
    expect(run([flight], "2026-12-04T00:00:00Z", "2026-12-06T00:00:00Z")).toEqual(["2026-12-05T00:00:00.000Z Today at 5:30 am"]);
  });
});

describe("Travelling (D-026)", () => {
  it("after a time-zone change, a 9 am Alert is at 9 am local time", () => {
    const home = new Map<string, AlertSettings>([["asha", { ...DEFAULT_ALERT_SETTINGS, timeZone: "Asia/Kolkata" }]]);
    const away = new Map<string, AlertSettings>([["asha", { ...DEFAULT_ALERT_SETTINGS, timeZone: "America/New_York" }]]);
    const r = reminder({ category: "todo" });
    const at = (people: Map<string, AlertSettings>) =>
      alertsBetween([r], {}, people, new Date("2026-12-04T00:00:00Z"), new Date("2026-12-06T00:00:00Z"))[0].fireAt.toISOString();
    expect(at(home)).toBe("2026-12-05T03:30:00.000Z");
    expect(at(away)).toBe("2026-12-05T14:00:00.000Z");
  });
});

describe("The Morning summary (D-041, D-056)", () => {
  const now = new Date("2026-12-05T02:30:00Z"); // 8 am in India
  const rs = [
    reminder({ id: "a", title: "Mine today", createdBy: "asha", assigneeId: "asha", dueDate: "2026-12-05" }),
    reminder({ id: "b", title: "Given to me", createdBy: "ravi", assigneeId: "asha", dueDate: "2026-12-05" }),
    reminder({ id: "c", title: "I gave Ravi", createdBy: "asha", assigneeId: "ravi", category: "bill", dueDate: "2026-12-03" }),
    reminder({ id: "d", title: "Ravi's own", createdBy: "ravi", assigneeId: "ravi", dueDate: "2026-12-05" }),
    reminder({ id: "e", title: "Next week", createdBy: "asha", assigneeId: "asha", dueDate: "2026-12-12" }),
    reminder({ id: "f", title: "Already done", createdBy: "asha", assigneeId: "asha", dueDate: "2026-12-05", doneAt: "2026-12-05T01:00:00Z" }),
  ];

  it("lists exactly what the person created or is assigned, due today or late", () => {
    expect(summaryItemsFor("asha", rs, {}, now, "Asia/Kolkata")).toEqual([
      { title: "Mine today", late: false },
      { title: "Given to me", late: false },
      { title: "I gave Ravi", late: true },
    ]);
  });

  it("reads in a line, and skips empty days", () => {
    expect(summaryText(summaryItemsFor("asha", rs, {}, now, "Asia/Kolkata"))).toEqual({
      title: "Good morning",
      body: "2 for today, 1 needs attention: I gave Ravi, Mine today, Given to me",
    });
    expect(summaryText([])).toBeNull();
  });

  it("goes off at the person's chosen time, local", () => {
    expect(summaryTime("2026-12-05", { ...DEFAULT_ALERT_SETTINGS, timeZone: "Asia/Kolkata" }).toISOString()).toBe("2026-12-05T02:30:00.000Z");
    expect(summaryTime("2026-12-05", { ...DEFAULT_ALERT_SETTINGS, summaryTime: "07:15", timeZone: "Europe/London" }).toISOString()).toBe(
      "2026-12-05T07:15:00.000Z",
    );
  });
});
