import { describe, expect, it } from "vitest";
import { category, type CategoryId } from "./categories";
import type { HistoryEntry, SeriesFacts } from "./repeats";
import { occurrencesToShow } from "./repeats";
import {
  calendarPlacements,
  coloursFor,
  inFilter,
  listGroups,
  monthGrid,
  readFilter,
  shortDay,
  startOfWeek,
  weekDates,
} from "./views";

const INDIA = "Asia/Kolkata";
const NOW = new Date("2026-11-30T06:30:00Z"); // Monday 30 November, noon in India

function r(o: Partial<SeriesFacts> & { category?: CategoryId; householdId?: string } = {}) {
  const cat = o.category ?? "todo";
  return {
    id: o.id ?? "r1",
    title: o.title ?? "Thing",
    category: cat,
    important: o.important ?? category(cat).important,
    dueDate: o.dueDate ?? null,
    dueTime: o.dueTime ?? null,
    doneAt: o.doneAt ?? null,
    repeat: o.repeat ?? null,
    repeatAnchor: o.repeatAnchor ?? o.dueDate ?? null,
    householdId: o.householdId ?? "home",
  };
}

describe("The Household filter", () => {
  const mine = { householdId: "home", createdBy: "asha", assigneeId: "asha" };
  const forAsha = { householdId: "parents", createdBy: "dad", assigneeId: "asha" };
  const dads = { householdId: "parents", createdBy: "dad", assigneeId: "dad" };

  it("All shows everything; one Household shows only its own", () => {
    const all = { household: "all", mine: false };
    expect([mine, forAsha, dads].filter((x) => inFilter(x, all, "asha"))).toHaveLength(3);
    expect([mine, forAsha, dads].filter((x) => inFilter(x, { household: "parents", mine: false }, "asha"))).toEqual([forAsha, dads]);
  });

  it("Just mine keeps what the person created or is assigned", () => {
    expect([mine, forAsha, dads].filter((x) => inFilter(x, { household: "all", mine: true }, "asha"))).toEqual([mine, forAsha]);
  });

  it("is read back safely, forgetting Households the person has left", () => {
    expect(readFilter('{"household":"parents","mine":true}', ["home", "parents"])).toEqual({ household: "parents", mine: true });
    expect(readFilter('{"household":"gone","mine":false}', ["home"])).toEqual({ household: "all", mine: false });
    expect(readFilter("not json", ["home"])).toEqual({ household: "all", mine: false });
    expect(readFilter(null, ["home"])).toEqual({ household: "all", mine: false });
  });
});

describe("Colours on one person's screen (D-049)", () => {
  it("keeps the viewer's colour and moves a clashing person to a free one", () => {
    const colours = coloursFor(
      [
        { id: "b-ravi", colour: "teal" },
        { id: "a-asha", colour: "teal" },
        { id: "c-dad", colour: "violet" },
      ],
      "b-ravi",
    );
    expect(colours.get("b-ravi")).toBe("teal");
    expect(colours.get("c-dad")).toBe("violet");
    expect(colours.get("a-asha")).not.toBe("teal");
    expect(colours.get("a-asha")).not.toBe("violet");
  });

  it("changes nothing when nobody clashes", () => {
    const colours = coloursFor([{ id: "a", colour: "teal" }, { id: "b", colour: "rose" }], "a");
    expect([...colours.values()]).toEqual(["teal", "rose"]);
  });
});

describe("The Calendar's grid", () => {
  it("weeks start on Monday by default, or Sunday", () => {
    expect(startOfWeek("2026-12-03", 1)).toBe("2026-11-30");
    expect(startOfWeek("2026-12-03", 0)).toBe("2026-11-29");
    expect(weekDates("2026-12-06", 1)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
  });

  it("a month grid covers whole weeks", () => {
    const december = monthGrid(2026, 12, 1);
    expect(december[0]).toBe("2026-11-30");
    expect(december.at(-1)).toBe("2027-01-03");
    expect(december).toHaveLength(35);
    expect(monthGrid(2026, 12, 0)[0]).toBe("2026-11-29");
  });

  it("names days briefly", () => {
    expect(shortDay("2026-12-07")).toBe("Mon 7 Dec");
  });
});

describe("Where things sit on the Calendar (#11)", () => {
  const place = (x: ReturnType<typeof r>, history: HistoryEntry[] = []) =>
    calendarPlacements(x, history, "2026-11-01", "2027-01-03", NOW, INDIA).map((p) => p.shownOn);

  it("an Overdue bill stays on its own date", () => {
    expect(place(r({ category: "bill", dueDate: "2026-11-26" }))).toEqual(["2026-11-26"]);
  });

  it("a carried-over to-do shows on today", () => {
    expect(place(r({ category: "todo", dueDate: "2026-11-27" }))).toEqual(["2026-11-30"]);
  });

  it("a monthly repeat shows each coming occurrence; done ones stay on their dates", () => {
    const rent = r({ category: "bill", dueDate: "2026-12-15", repeatAnchor: "2026-10-15", repeat: { kind: "fixed", every: 1, unit: "month" } });
    const history: HistoryEntry[] = [{ id: "h1", dueDate: "2026-11-15", dueTime: null, outcome: "done", at: "2026-11-14T05:00:00Z", by: "a" }];
    expect(place(rent, history)).toEqual(["2026-11-15", "2026-12-15"]);
    expect(calendarPlacements(rent, history, "2026-11-01", "2027-02-28", NOW, INDIA).map((p) => p.shownOn)).toEqual([
      "2026-11-15", "2026-12-15", "2027-01-15", "2027-02-15",
    ]);
  });

  it("things with no date aren't on the Calendar", () => {
    expect(place(r({ dueDate: null }))).toEqual([]);
  });
});

describe("The List (#12)", () => {
  it("orders Needs attention, today, anytime, each coming day, then Done recently; no medicines", () => {
    const items = [
      r({ id: "a", title: "Late bill", category: "bill", dueDate: "2026-11-28" }),
      r({ id: "b", title: "Today thing", dueDate: "2026-11-30" }),
      r({ id: "c", title: "Someday", dueDate: null }),
      r({ id: "d", title: "Friday thing", dueDate: "2026-12-04" }),
      r({ id: "e", title: "Tomorrow thing", dueDate: "2026-12-01" }),
      r({ id: "f", title: "Pill", category: "medicine", dueDate: "2026-12-01", dueTime: "09:00" }),
      r({ id: "g", title: "Done Tuesday", dueDate: "2026-11-24", doneAt: "2026-11-24T06:00:00Z" }),
      r({ id: "h", title: "Done ages ago", dueDate: "2026-11-01", doneAt: "2026-11-20T06:00:00Z" }),
      r({ id: "i", title: "Old appointment", category: "appointment", dueDate: "2026-11-20" }),
    ].flatMap((x) => occurrencesToShow(x, [], NOW, INDIA, 7));
    const groups = listGroups(items, NOW, INDIA);
    expect(groups.map((g) => [g.label, g.items.map((i) => i.title)])).toEqual([
      ["Needs attention", ["Late bill"]],
      ["Today", ["Today thing"]],
      ["Anytime", ["Someday"]],
      ["Tomorrow · Tue 1 Dec", ["Tomorrow thing"]],
      ["Fri 4 Dec", ["Friday thing"]],
      ["Done recently", ["Done Tuesday"]],
    ]);
  });

  it("Done recently covers exactly the last 7 days", () => {
    const at = (date: string) => r({ id: date, title: date, dueDate: date, doneAt: `${date}T06:00:00Z` });
    const items = [at("2026-11-24"), at("2026-11-23")].flatMap((x) => occurrencesToShow(x, [], NOW, INDIA, 7));
    expect(listGroups(items, NOW, INDIA).map((g) => g.items.map((i) => i.title))).toEqual([["2026-11-24"]]);
  });
});
