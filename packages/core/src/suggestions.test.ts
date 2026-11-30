import { describe, expect, it } from "vitest";
import {
  approvalPlan,
  cleanLines,
  firstService,
  linesFromReading,
  parseReading,
  READING_SCHEMA,
  readProblemMessage,
  type Reading,
  type SuggestionLine,
  suggestionState,
  warrantyEnd,
} from "./suggestions";

// A recorded answer to READING_SCHEMA, as Claude, ChatGPT and Gemini return it (issue #21).
const AC_BILL = JSON.stringify({
  document_kind: "purchase_bill",
  text: "Croma, Andheri West. Tax invoice 14/03/2026. LG 1.5 Ton 5 Star Split AC RS-Q19YNZE ₹46,990. Installation ₹1,500. Warranty: 1 year comprehensive, 10 years compressor.",
  item_name: "LG split AC",
  item_kind: "appliance",
  brand: "LG",
  model: "RS-Q19YNZE",
  seller: "Croma",
  purchase_date: "2026-03-14",
  warranty_months: 12,
  warranty_until: "",
  warranty_stated: true,
  service_every_months: 6,
  service_what: "AC service",
});

const TODAY = "2026-11-30";

describe("the reading schema", () => {
  it("asks for every field and allows no others, as strict structured outputs need", () => {
    expect([...READING_SCHEMA.required].sort()).toEqual(Object.keys(READING_SCHEMA.properties).sort());
    expect(READING_SCHEMA.additionalProperties).toBe(false);
  });
});

describe("parseReading", () => {
  it("reads a recorded answer", () => {
    const r = parseReading(AC_BILL)!;
    expect(r).toMatchObject({ documentKind: "purchase_bill", itemName: "LG split AC", itemKind: "appliance", purchaseDate: "2026-03-14", warrantyMonths: 12, warrantyStated: true, serviceEveryMonths: 6 });
    expect(r.text).toContain("Croma");
  });

  it("copes with an answer wrapped in a code fence", () => {
    expect(parseReading("```json\n" + AC_BILL + "\n```")?.itemName).toBe("LG split AC");
  });

  it("returns null for something that isn't a reading", () => {
    expect(parseReading("Sorry, I can't help with that.")).toBeNull();
    expect(parseReading("[1,2]")).toBeNull();
    expect(parseReading(null)).toBeNull();
  });

  it("drops impossible values instead of trusting them", () => {
    const r = parseReading({ item_kind: "spaceship", purchase_date: "2026-02-30", warranty_months: -3, service_every_months: 1.5, document_kind: "letter" })!;
    expect(r).toMatchObject({ itemKind: "other", purchaseDate: "", warrantyMonths: 0, serviceEveryMonths: 0, documentKind: "other", itemName: "" });
  });
});

describe("linesFromReading", () => {
  it("proposes the Item, its warranty and its servicing, all ticked", () => {
    const lines = linesFromReading(parseReading(AC_BILL)!, TODAY);
    expect(lines).toEqual([
      { key: "item", ticked: true, name: "LG split AC", kind: "appliance", brand: "LG", model: "RS-Q19YNZE", purchaseDate: "2026-03-14", warrantyUntil: "2027-03-13" },
      { key: "warranty", ticked: true, title: "LG split AC warranty ends", dueDate: "2027-03-13", guessed: false },
      { key: "service", ticked: true, title: "AC service", dueDate: "2027-03-14", everyMonths: 6 },
    ]);
  });

  it("marks a warranty that isn't on the bill as the usual one", () => {
    const r = { ...parseReading(AC_BILL)!, warrantyStated: false };
    expect(linesFromReading(r, TODAY)[1]).toMatchObject({ key: "warranty", guessed: true });
  });

  it("leaves a warranty that already ended unticked", () => {
    const r = { ...parseReading(AC_BILL)!, purchaseDate: "2024-01-10" };
    expect(linesFromReading(r, TODAY)[1]).toMatchObject({ key: "warranty", ticked: false, dueDate: "2025-01-09" });
  });

  it("proposes nothing when no product was found", () => {
    const r: Reading = { ...parseReading(AC_BILL)!, itemName: "", purchaseDate: "", warrantyUntil: "" };
    expect(linesFromReading(r, TODAY)).toEqual([]);
  });

  it("ignores a purchase date in the future", () => {
    const r = { ...parseReading(AC_BILL)!, purchaseDate: "2027-01-01" };
    expect(linesFromReading(r, TODAY)[0]).toMatchObject({ key: "item", purchaseDate: "" });
  });
});

describe("warrantyEnd and firstService", () => {
  const r = parseReading(AC_BILL)!;
  it("uses a stated end date, or counts the months from the purchase", () => {
    expect(warrantyEnd({ ...r, warrantyUntil: "2028-03-13" })).toBe("2028-03-13");
    expect(warrantyEnd(r)).toBe("2027-03-13");
    expect(warrantyEnd({ ...r, purchaseDate: "" })).toBe("");
  });

  it("puts the first service on or after today", () => {
    expect(firstService(r, TODAY)).toBe("2027-03-14");
    expect(firstService({ ...r, purchaseDate: "2026-05-30" }, TODAY)).toBe("2026-11-30");
    expect(firstService({ ...r, purchaseDate: "" }, TODAY)).toBe("2027-05-30");
  });
});

describe("approvalPlan", () => {
  const lines = linesFromReading(parseReading(AC_BILL)!, TODAY);

  it("saves exactly the ticked lines, as edited, in the chosen Household", () => {
    const edited = lines.map((l): SuggestionLine => (l.key === "item" ? { ...l, name: "Bedroom AC" } : l.key === "service" ? { ...l, ticked: false } : l));
    const plan = approvalPlan(edited, "home-2", "asha");
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.item).toMatchObject({ name: "Bedroom AC", household_id: "home-2", warranty_until: "2027-03-13" });
    expect(plan.reminders).toHaveLength(1);
    expect(plan.reminders[0]).toMatchObject({ title: "LG split AC warranty ends", category: "warranty", due_date: "2027-03-13", household_id: "home-2", assignee_id: "asha" });
  });

  it("makes the servicing a repeating Reminder", () => {
    const plan = approvalPlan(lines, "home", "asha");
    expect(plan.ok && plan.reminders.find((r) => r.category === "servicing")).toMatchObject({ title: "AC service", repeat_every: 6, repeat_unit: "month", repeat_kind: "rolling" });
  });

  it("needs at least one ticked line", () => {
    expect(approvalPlan(lines.map((l) => ({ ...l, ticked: false })), "home", "asha")).toEqual({ ok: false, message: "Tick at least one thing to save, or Dismiss." });
  });

  it("checks edits with the same rules as the forms", () => {
    const noName = lines.map((l) => (l.key === "item" ? { ...l, name: " " } : l));
    expect(approvalPlan(noName, "home", "asha")).toMatchObject({ ok: false, line: "item" });
    const noDate = lines.map((l) => (l.key === "warranty" ? { ...l, dueDate: "" } : l));
    expect(approvalPlan(noDate, "home", "asha")).toMatchObject({ ok: false, line: "warranty" });
    const badEvery = lines.map((l) => (l.key === "service" ? { ...l, everyMonths: 0 } : l));
    expect(approvalPlan(badEvery, "home", "asha")).toMatchObject({ ok: false, line: "service" });
  });
});

describe("cleanLines", () => {
  it("accepts the card's lines and rejects anything else", () => {
    const lines = linesFromReading(parseReading(AC_BILL)!, TODAY);
    expect(cleanLines(JSON.parse(JSON.stringify(lines)))).toEqual(lines);
    expect(cleanLines([{ key: "item", ticked: true, kind: "rocket" }])).toBeNull();
    expect(cleanLines([{ key: "delete-everything", ticked: true }])).toBeNull();
    expect(cleanLines([lines[0], lines[0]])).toBeNull();
    expect(cleanLines("lines")).toBeNull();
  });
});

describe("suggestionState and messages", () => {
  const now = new Date("2026-11-30T10:00:00Z");
  it("counts a read that never finished as timed out", () => {
    expect(suggestionState({ status: "reading", problem: null, updatedAt: "2026-11-30T09:58:00Z" }, now)).toEqual({ status: "reading", problem: null });
    expect(suggestionState({ status: "reading", problem: null, updatedAt: "2026-11-30T09:50:00Z" }, now)).toEqual({ status: "failed", problem: "timeout" });
    expect(suggestionState({ status: "failed", problem: "nonsense", updatedAt: "2026-11-30T09:59:00Z" }, now)).toEqual({ status: "failed", problem: "failed" });
  });

  it("names the provider and offers the form (D-014)", () => {
    expect(readProblemMessage("bad_key", "openai")).toContain("ChatGPT didn’t accept the AI key");
    expect(readProblemMessage("no_key", null)).toContain("fill it in by hand");
  });
});
