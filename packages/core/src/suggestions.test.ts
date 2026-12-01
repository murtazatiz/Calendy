import { describe, expect, it } from "vitest";
import { AI_SAMPLES } from "./ai-samples";
import {
  approvalPlan,
  cleanLines,
  describeLine,
  firstService,
  type ItemRef,
  lineId,
  linesFromReading,
  matchItem,
  matchPatient,
  nothingFoundMessage,
  parseReading,
  READING_SCHEMA,
  readProblemMessage,
  type Reading,
  type SuggestionLine,
  suggestionState,
  suggestionTitle,
  warrantyEnd,
} from "./suggestions";

// Recorded answers to READING_SCHEMA (ai-samples.ts), as Claude, ChatGPT and Gemini return them.
const read = (name: keyof typeof AI_SAMPLES) => parseReading(JSON.stringify(AI_SAMPLES[name])) as Reading;
const TODAY = "2026-11-30";

/** The AC, already in My Stuff after its bill was approved. */
const AC: ItemRef = { id: "11111111-1111-4111-8111-111111111111", householdId: "home", name: "LG split AC", kind: "appliance", brand: "LG", model: "RS-Q19YNZE", policyNumber: null };
const BIKE: ItemRef = { id: "22222222-2222-4222-8222-222222222222", householdId: "home", name: "Ravi's bike", kind: "vehicle", brand: "Honda", model: "Activa 6G", policyNumber: null };

describe("the reading schema", () => {
  it("asks for every field and allows no others, as strict structured outputs need", () => {
    expect([...READING_SCHEMA.required].sort()).toEqual(Object.keys(READING_SCHEMA.properties).sort());
    expect(READING_SCHEMA.additionalProperties).toBe(false);
  });

  it("has a sample answer for every kind of Document, each a complete answer", () => {
    for (const sample of Object.values(AI_SAMPLES)) expect(Object.keys(sample).sort()).toEqual([...READING_SCHEMA.required].sort());
  });
});

describe("parseReading", () => {
  it("reads a recorded answer", () => {
    expect(read("acBill")).toMatchObject({ documentKind: "purchase_bill", itemName: "LG split AC", itemKind: "appliance", purchaseDate: "2026-03-14", warrantyMonths: 12, warrantyStated: true, serviceEveryMonths: 6 });
    expect(read("acBill").text).toContain("CROMA");
  });

  it("copes with an answer wrapped in a code fence", () => {
    expect(parseReading("```json\n" + JSON.stringify(AI_SAMPLES.acBill) + "\n```")?.itemName).toBe("LG split AC");
  });

  it("returns null for something that isn't a reading", () => {
    expect(parseReading("Sorry, I can't help with that.")).toBeNull();
    expect(parseReading("[1,2]")).toBeNull();
    expect(parseReading(null)).toBeNull();
  });

  it("drops impossible values instead of trusting them", () => {
    const r = parseReading({ item_kind: "spaceship", purchase_date: "2026-02-30", warranty_months: -3, service_every_months: 1.5, document_kind: "letter", amount: "lots" })!;
    expect(r).toMatchObject({ itemKind: "other", purchaseDate: "", warrantyMonths: 0, serviceEveryMonths: 0, documentKind: "other", itemName: "", amount: null });
  });

  it("reads rupee amounts and day-first dates even when copied as printed", () => {
    const r = parseReading({ ...AI_SAMPLES.hindiBill, due_date: "18/12/2026", amount: "₹१,८४५.००" })!;
    expect(r).toMatchObject({ dueDate: "2026-12-18", amount: 1845, currency: "INR" });
  });
});

describe("purchase bills (issue #21)", () => {
  it("propose the Item, its warranty and its servicing, all ticked", () => {
    expect(linesFromReading(read("acBill"), TODAY)).toEqual([
      { key: "item", ticked: true, existingId: null, name: "LG split AC", kind: "appliance", brand: "LG", model: "RS-Q19YNZE", purchaseDate: "2026-03-14", warrantyUntil: "2027-03-13", policyNumber: "" },
      { key: "warranty", ticked: true, title: "LG split AC warranty ends", dueDate: "2027-03-13", guessed: false },
      { key: "service", ticked: true, title: "AC service", dueDate: "2027-03-14", everyMonths: 6, servicedOn: "" },
    ]);
  });

  it("mark a warranty that isn't on the bill as the usual one, and leave one that ended unticked", () => {
    expect(linesFromReading({ ...read("acBill"), warrantyStated: false }, TODAY)[1]).toMatchObject({ key: "warranty", guessed: true });
    expect(linesFromReading({ ...read("acBill"), purchaseDate: "2024-01-10" }, TODAY)[1]).toMatchObject({ key: "warranty", ticked: false, dueDate: "2025-01-09" });
  });

  it("ignore a purchase date in the future", () => {
    expect(linesFromReading({ ...read("acBill"), purchaseDate: "2027-01-01" }, TODAY)[0]).toMatchObject({ key: "item", purchaseDate: "" });
  });

  it("land on the Item already in My Stuff when there is one", () => {
    expect(linesFromReading(read("acBill"), TODAY, [BIKE, AC])[0]).toMatchObject({ key: "item", existingId: AC.id });
  });
});

describe("warranty cards (issue #22)", () => {
  it("put the warranty on the right Item", () => {
    expect(linesFromReading(read("warrantyCard"), TODAY, [BIKE, AC])).toEqual([
      { key: "item", ticked: true, existingId: AC.id, name: "LG split AC", kind: "appliance", brand: "LG", model: "RS-Q19YNZE", purchaseDate: "2026-03-14", warrantyUntil: "2028-03-13", policyNumber: "" },
      { key: "warranty", ticked: true, title: "LG split AC warranty ends", dueDate: "2028-03-13", guessed: false },
    ]);
  });

  it("propose a new Item when there's no match", () => {
    expect(linesFromReading(read("warrantyCard"), TODAY, [BIKE])[0]).toMatchObject({ key: "item", existingId: null });
  });
});

describe("service receipts (issue #22)", () => {
  it("record the service and the next date, as a Rolling repeat on the right Item", () => {
    const lines = linesFromReading(read("serviceReceipt"), TODAY, [AC]);
    expect(lines).toEqual([
      { key: "item", ticked: true, existingId: AC.id, name: "LG split AC", kind: "appliance", brand: "LG", model: "RS-Q19YNZE", purchaseDate: "", warrantyUntil: "", policyNumber: "" },
      { key: "service", ticked: true, title: "AC service", dueDate: "2027-05-25", everyMonths: 6, servicedOn: "2026-11-25" },
    ]);
    const plan = approvalPlan(lines, "home", "asha");
    expect(plan.ok && plan.item).toEqual({ existingId: AC.id, warrantyUntil: null, policyNumber: null });
    expect(plan.ok && plan.reminders).toEqual([
      expect.objectContaining({ role: "service", servicedOn: "2026-11-25", value: expect.objectContaining({ category: "servicing", due_date: "2027-05-25", repeat_kind: "rolling", repeat_every: 6, repeat_unit: "month" }) }),
    ]);
  });

  it("count the next service from the service date when the receipt doesn't say", () => {
    const lines = linesFromReading({ ...read("serviceReceipt"), nextServiceDate: "", serviceEveryMonths: 4 }, TODAY, [AC]);
    expect(lines[1]).toMatchObject({ key: "service", dueDate: "2027-03-25", everyMonths: 4 });
  });

  it("work out how often from the two dates when the AI didn't say", () => {
    const lines = linesFromReading({ ...read("serviceReceipt"), serviceEveryMonths: 0, nextServiceDate: "2027-11-25" }, TODAY, [AC]);
    expect(lines[1]).toMatchObject({ key: "service", dueDate: "2027-11-25", everyMonths: 12 });
  });

  it("refuse a next service before this one", () => {
    const lines = linesFromReading(read("serviceReceipt"), TODAY, [AC]).map((l): SuggestionLine => (l.key === "service" ? { ...l, dueDate: "2026-11-01" } : l));
    expect(approvalPlan(lines, "home", "asha")).toMatchObject({ ok: false, line: "service" });
  });
});

describe("utility and credit-card bills (issue #22)", () => {
  it("become a Bill Reminder with the amount in rupees", () => {
    const lines = linesFromReading(read("electricityBill"), TODAY, [AC]);
    expect(lines).toEqual([{ key: "bill", ticked: true, title: "Pay Adani electricity bill", dueDate: "2026-12-15", amount: "2340", currency: "INR", paid: false }]);
    const plan = approvalPlan(lines, "home", "asha");
    expect(plan.ok && plan.item).toBeNull();
    expect(plan.ok && plan.reminders[0]).toMatchObject({ role: "bill", value: { title: "Pay Adani electricity bill", category: "bill", important: true, due_date: "2026-12-15", amount: 2340, currency: "INR" } });
  });

  it("read a Hindi bill into a correct due-date Reminder (D-053)", () => {
    const reading = read("hindiBill");
    expect(reading.language).toBe("Hindi");
    expect(reading.text).toContain("देय तिथि: 18/12/2026");
    const plan = approvalPlan(linesFromReading(reading, TODAY), "home", "asha");
    expect(plan.ok && plan.reminders[0].value).toMatchObject({ title: "Pay DHBVN electricity bill", category: "bill", due_date: "2026-12-18", amount: 1845, currency: "INR" });
  });

  it("use a credit card's total due, not the minimum", () => {
    expect(linesFromReading(read("creditCardBill"), TODAY)[0]).toMatchObject({ key: "bill", title: "Pay HDFC credit card bill", amount: "18450.75", dueDate: "2026-12-12" });
  });

  it("leave a bill that's already paid unticked", () => {
    expect(linesFromReading({ ...read("electricityBill"), alreadyPaid: true }, TODAY)[0]).toMatchObject({ key: "bill", ticked: false, paid: true });
  });

  it("need a due date and a sensible amount", () => {
    const lines = linesFromReading(read("electricityBill"), TODAY);
    expect(approvalPlan([{ ...lines[0], dueDate: "" } as SuggestionLine], "home", "asha")).toMatchObject({ ok: false, line: "bill" });
    expect(approvalPlan([{ ...lines[0], amount: "two thousand" } as SuggestionLine], "home", "asha")).toMatchObject({ ok: false, line: "bill" });
  });
});

describe("insurance policies (issue #22)", () => {
  it("become an Item for the policy and a Renewal Reminder with the premium", () => {
    const lines = linesFromReading(read("insurancePolicy"), TODAY, [AC]);
    expect(lines).toEqual([
      { key: "item", ticked: true, existingId: null, name: "Star Health family policy", kind: "insurance", brand: "Star Health", model: "", purchaseDate: "", warrantyUntil: "2027-03-31", policyNumber: "P/111111/01/2026/012345" },
      { key: "renewal", ticked: true, title: "Renew Star Health policy", dueDate: "2027-03-31", amount: "24500", currency: "INR" },
    ]);
    const plan = approvalPlan(lines, "home", "asha");
    expect(plan.ok && plan.item).toMatchObject({ existingId: null, value: { kind: "insurance", warranty_until: "2027-03-31", policy_number: "P/111111/01/2026/012345" } });
    expect(plan.ok && plan.reminders[0]).toMatchObject({ role: "renewal", value: { category: "renewal", amount: 24500 } });
  });

  it("find last year's policy by its number", () => {
    const old: ItemRef = { id: "33333333-3333-4333-8333-333333333333", householdId: "home", name: "Health insurance", kind: "insurance", brand: null, model: null, policyNumber: "P/111111/01/2026/012345" };
    expect(matchItem(read("insurancePolicy"), [AC, old])?.id).toBe(old.id);
  });
});

describe("prescriptions (issue #23)", () => {
  it("turn three medicines, at different times and with Courses, into three correct lines", () => {
    const reading = read("prescription");
    expect(reading.patientName).toBe("Mr. Ramesh Sharma");
    expect(linesFromReading(reading, TODAY)).toEqual([
      {
        key: "medicine",
        index: 0,
        ticked: true,
        name: "Augmentin 625 mg",
        dose: "1 tablet",
        doseTimes: ["09:00", "21:00"],
        everyDays: 1,
        startDate: TODAY,
        courseDays: "5",
        notes: "After food. The prescription says “1-0-1 after food x 5 days”.",
        confidence: "high",
        asNeeded: false,
      },
      {
        key: "medicine",
        index: 1,
        ticked: true,
        name: "Pantocid 40 mg",
        dose: "1 tablet",
        doseTimes: ["09:00"],
        everyDays: 1,
        startDate: TODAY,
        courseDays: "10",
        notes: "Before food. The prescription says “1-0-0 before breakfast x 10 days”.",
        confidence: "high",
        asNeeded: false,
      },
      {
        key: "medicine",
        index: 2,
        ticked: true,
        name: "Montair LC",
        dose: "1 tablet",
        doseTimes: ["21:00"],
        everyDays: 1,
        startDate: TODAY,
        courseDays: "14",
        notes: "The prescription says “0-0-1 x 14 days”.",
        confidence: "low",
        asNeeded: false,
      },
    ]);
  });

  it("become daily medicine Reminders for the chosen Assignee, with their times and Course", () => {
    const plan = approvalPlan(linesFromReading(read("prescription"), TODAY), "home", "asha", { assigneeId: "dad", today: TODAY, nowTime: "10:15" });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.item).toBeNull();
    expect(plan.reminders.map((r) => r.role)).toEqual(["medicine", "medicine", "medicine"]);
    expect(plan.reminders[0].value).toMatchObject({
      title: "Augmentin 625 mg",
      category: "medicine",
      important: true,
      assignee_id: "dad",
      household_id: "home",
      dose: "1 tablet",
      dose_times: ["09:00", "21:00"],
      due_date: TODAY,
      due_time: "09:00",
      repeat_kind: "fixed",
      repeat_every: 1,
      repeat_unit: "day",
      repeat_until: "2026-12-04", // 5 days: 30 Nov to 4 Dec
      first_dose_after: "10:15", // started mid-morning: the 9 am dose isn't owed today
    });
    expect(plan.reminders[2].value).toMatchObject({ title: "Montair LC", dose_times: ["21:00"], repeat_until: "2026-12-13" });
  });

  it("flag what needs checking against the photo, and leave SOS medicines unticked", () => {
    const [first, , third] = linesFromReading(read("prescription"), TODAY);
    expect(describeLine(first, TODAY)).toEqual({
      label: "Medicine",
      headline: "Augmentin 625 mg",
      detail: "1 tablet · 9:00 am and 9:00 pm · for 5 days. After food. The prescription says “1-0-1 after food x 5 days”.",
      note: null,
    });
    expect(describeLine(third, TODAY).note).toBe("Hard to read: check the name, dose and times against the photo.");
    const sos = linesFromReading({ ...read("prescription"), medicines: [{ ...read("prescription").medicines[0], asNeeded: true }] }, TODAY)[0];
    expect(sos).toMatchObject({ ticked: false, asNeeded: true });
    expect(describeLine(sos, TODAY).note).toContain("Only when needed");
  });

  it("make a weekly dose repeat every week", () => {
    const weekly = { ...read("prescription").medicines[0], name: "Vitamin D3 60000 IU", timesOfDay: ["morning" as const], everyDays: 7, days: 56 };
    const [line] = linesFromReading({ ...read("prescription"), medicines: [weekly] }, TODAY);
    expect(describeLine(line, TODAY).detail).toContain("once a week, 9:00 am · for 56 days");
    const plan = approvalPlan([line], "home", "asha");
    expect(plan.ok && plan.reminders[0].value).toMatchObject({ repeat_every: 1, repeat_unit: "week" });
  });

  it("check edits like the medicine form does", () => {
    const [line] = linesFromReading(read("prescription"), TODAY);
    expect(approvalPlan([{ ...line, doseTimes: [] } as SuggestionLine], "home", "asha")).toMatchObject({ ok: false, line: "medicine-0" });
    expect(approvalPlan([{ ...line, courseDays: "400" } as SuggestionLine], "home", "asha")).toMatchObject({ ok: false, line: "medicine-0" });
    expect(approvalPlan([{ ...line, name: "" } as SuggestionLine], "home", "asha")).toMatchObject({ ok: false, line: "medicine-0" });
  });

  it("know whose prescription it is from the patient's name", () => {
    const members = [
      { id: "asha", name: "Asha Sharma", label: null },
      { id: "dad", name: "Ramesh", label: "Dad" },
    ];
    expect(matchPatient("Mr. Ramesh Sharma", members)).toBe("dad");
    expect(matchPatient("Smt. Asha", members)).toBe("asha");
    expect(matchPatient("Baby Diya", members)).toBeNull();
    expect(matchPatient("", members)).toBeNull();
  });

  it("each have their own name on the card", () => {
    const lines = linesFromReading(read("prescription"), TODAY);
    expect(lines.map(lineId)).toEqual(["medicine-0", "medicine-1", "medicine-2"]);
    expect(cleanLines(JSON.parse(JSON.stringify(lines)))).toEqual(lines);
    expect(cleanLines([lines[0], lines[0]])).toBeNull();
  });
});

describe("other files", () => {
  it("say a prescription with no readable medicines gave nothing", () => {
    expect(linesFromReading({ ...read("prescription"), medicines: [] }, TODAY)).toEqual([]);
    expect(nothingFoundMessage("prescription")).toContain("couldn’t make out the medicines");
  });

  it("propose nothing when nothing was found", () => {
    expect(linesFromReading(read("nothing"), TODAY)).toEqual([]);
    expect(nothingFoundMessage("other")).toContain("didn’t find anything");
  });
});

describe("matchItem", () => {
  it("needs more than a shared word", () => {
    const fan: ItemRef = { id: "44444444-4444-4444-8444-444444444444", householdId: "home", name: "Bedroom fan", kind: "appliance", brand: "Havells", model: null, policyNumber: null };
    expect(matchItem(read("acBill"), [fan])).toBeNull();
    const renamed: ItemRef = { ...AC, name: "Bedroom AC", model: null };
    expect(matchItem(read("acBill"), [renamed])?.id).toBe(AC.id); // brand LG + "AC"
  });
});

describe("warrantyEnd and firstService", () => {
  const r = read("acBill");
  it("use a stated end date, or count the months from the purchase", () => {
    expect(warrantyEnd({ ...r, warrantyUntil: "2028-03-13" })).toBe("2028-03-13");
    expect(warrantyEnd(r)).toBe("2027-03-13");
    expect(warrantyEnd({ ...r, purchaseDate: "" })).toBe("");
  });

  it("put the first service on or after today", () => {
    expect(firstService(r, TODAY)).toBe("2027-03-14");
    expect(firstService({ ...r, purchaseDate: "2026-05-30" }, TODAY)).toBe("2026-11-30");
    expect(firstService({ ...r, purchaseDate: "" }, TODAY)).toBe("2027-05-30");
  });
});

describe("approvalPlan", () => {
  const lines = linesFromReading(read("acBill"), TODAY);

  it("saves exactly the ticked lines, as edited, in the chosen Household", () => {
    const edited = lines.map((l): SuggestionLine => (l.key === "item" ? { ...l, name: "Bedroom AC" } : l.key === "service" ? { ...l, ticked: false } : l));
    const plan = approvalPlan(edited, "home-2", "asha");
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.item).toMatchObject({ existingId: null, value: { name: "Bedroom AC", household_id: "home-2", warranty_until: "2027-03-13" } });
    expect(plan.reminders).toHaveLength(1);
    expect(plan.reminders[0]).toMatchObject({ role: "warranty", value: { title: "LG split AC warranty ends", category: "warranty", due_date: "2027-03-13", household_id: "home-2", assignee_id: "asha" } });
  });

  it("adds details to an Item already in My Stuff instead of making another", () => {
    const plan = approvalPlan(linesFromReading(read("warrantyCard"), TODAY, [AC]), "home", "asha");
    expect(plan.ok && plan.item).toEqual({ existingId: AC.id, warrantyUntil: "2028-03-13", policyNumber: null });
  });

  it("needs at least one ticked line", () => {
    expect(approvalPlan(lines.map((l) => ({ ...l, ticked: false })), "home", "asha")).toEqual({ ok: false, message: "Tick at least one thing to save, or Dismiss." });
  });

  it("checks edits with the same rules as the forms", () => {
    expect(approvalPlan(lines.map((l) => (l.key === "item" ? { ...l, name: " " } : l)), "home", "asha")).toMatchObject({ ok: false, line: "item" });
    expect(approvalPlan(lines.map((l) => (l.key === "warranty" ? { ...l, dueDate: "" } : l)), "home", "asha")).toMatchObject({ ok: false, line: "warranty" });
    expect(approvalPlan(lines.map((l) => (l.key === "service" ? { ...l, everyMonths: 0 } : l)), "home", "asha")).toMatchObject({ ok: false, line: "service" });
  });
});

describe("cleanLines", () => {
  it("accepts every kind of line and rejects anything else", () => {
    for (const sample of ["acBill", "serviceReceipt", "electricityBill", "insurancePolicy"] as const) {
      const lines = linesFromReading(read(sample), TODAY, [AC]);
      expect(cleanLines(JSON.parse(JSON.stringify(lines)))).toEqual(lines);
    }
    const lines = linesFromReading(read("acBill"), TODAY);
    expect(cleanLines([{ key: "item", ticked: true, kind: "rocket" }])).toBeNull();
    expect(cleanLines([{ key: "delete-everything", ticked: true }])).toBeNull();
    expect(cleanLines([lines[0], lines[0]])).toBeNull();
    expect(cleanLines([{ ...lines[0], existingId: "'; drop table items" }])?.[0]).toMatchObject({ existingId: null });
    expect(cleanLines("lines")).toBeNull();
  });
});

describe("words on the card", () => {
  it("titles each kind of Document", () => {
    expect(suggestionTitle("purchase_bill", "Croma", "bill.jpg")).toBe("Bill from Croma");
    expect(suggestionTitle("service_receipt", "Urban Company", "x.jpg")).toBe("Service receipt from Urban Company");
    expect(suggestionTitle("insurance_policy", "", "x.pdf")).toBe("Insurance policy");
    expect(suggestionTitle("other", "", "card.jpg")).toBe("card.jpg");
  });

  it("describes each line", () => {
    const [bill] = linesFromReading(read("electricityBill"), TODAY);
    expect(describeLine(bill, TODAY)).toEqual({ label: "Bill Reminder", headline: "Pay Adani electricity bill", detail: "₹2,340 · due 15 Dec 2026", note: null });
    const [item, service] = linesFromReading(read("serviceReceipt"), TODAY, [AC]);
    expect(describeLine(item, TODAY, "LG split AC")).toMatchObject({ label: "My Stuff · already there", headline: "LG split AC" });
    expect(describeLine(service, TODAY).detail).toBe("Serviced 25 Nov 2026. Next on 25 May 2027, then every 6 months.");
    const [, renewal] = linesFromReading(read("insurancePolicy"), TODAY);
    expect(describeLine(renewal, TODAY).detail).toBe("₹24,500 · renews 31 Mar 2027. Reminds you 30, 7 and 1 day before.");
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

describe("web pages (issue #24)", () => {
  it("turn an event into an Appointment Reminder with its date, time and place", () => {
    const lines = linesFromReading(read("eventPage"), TODAY);
    expect(lines).toEqual([
      { key: "reminder", ticked: true, title: "Sunburn Arena ft. Alan Walker", category: "appointment", dueDate: "2026-12-20", dueTime: "18:00", notes: "Jio World Garden, BKC, Mumbai" },
    ]);
    expect(describeLine(lines[0], TODAY)).toMatchObject({ label: "Appointment Reminder", detail: "20 Dec 2026, 6:00 pm · Jio World Garden, BKC, Mumbai" });
    const plan = approvalPlan(lines, "home", "asha");
    expect(plan.ok && plan.reminders[0]).toMatchObject({ role: "reminder", value: { category: "appointment", due_date: "2026-12-20", due_time: "18:00", notes: "Jio World Garden, BKC, Mumbai" } });
    expect(suggestionTitle("event", "BookMyShow", "x")).toBe("Event from BookMyShow");
  });

  it("turn a public notice into a To-do on its date", () => {
    const [line] = linesFromReading(read("noticePage"), TODAY);
    expect(line).toMatchObject({ key: "reminder", category: "todo", title: "Store water: no water supply 10 am to 10 pm", dueDate: "2026-12-09", dueTime: "10:00" });
  });

  it("leave an event that's already over unticked", () => {
    const [line] = linesFromReading({ ...read("eventPage"), dueDate: "2026-11-01" }, TODAY);
    expect(line).toMatchObject({ ticked: false });
    expect(describeLine(line, TODAY).note).toContain("already passed");
  });

  it("turn a product page into the Item with its usual warranty, counted from today", () => {
    const lines = linesFromReading({ ...read("acBill"), documentKind: "product_page", purchaseDate: "", warrantyStated: true }, TODAY);
    expect(lines[0]).toMatchObject({ key: "item", purchaseDate: TODAY });
    expect(lines[1]).toMatchObject({ key: "warranty", dueDate: "2027-11-29", guessed: true });
  });

  it("know a sign-in page when AI sees one, and say when a page has nothing to set up", () => {
    expect(read("signInPage").needsLogin).toBe(true);
    expect(linesFromReading(read("nothing"), TODAY)).toEqual([]);
    expect(nothingFoundMessage("other", true)).toContain("Nothing to set up on this page");
  });

  it("need a date for an appointment", () => {
    const [line] = linesFromReading({ ...read("eventPage"), dueDate: "" }, TODAY);
    expect(approvalPlan([line], "home", "asha")).toMatchObject({ ok: false, line: "reminder" });
  });
});
