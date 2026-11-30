import { describe, expect, it } from "vitest";
import { checkItem, documentPath, documentProblem, newItemDraft, storageFileName, warrantyStatus } from "./items";

const NOW = new Date("2026-12-01T06:30:00Z");

describe("Items", () => {
  it("tidies and accepts a good one", () => {
    const result = checkItem({ ...newItemDraft("home"), name: "  Bedroom   AC ", brand: " Daikin ", purchaseDate: "2026-03-10", warrantyUntil: "2027-03-10" });
    expect(result).toMatchObject({ ok: true, value: { name: "Bedroom AC", brand: "Daikin", model: null, kind: "appliance", warranty_until: "2027-03-10" } });
  });

  it("explains what's wrong", () => {
    expect(checkItem({ ...newItemDraft("home"), name: " " })).toMatchObject({ ok: false, field: "name" });
    expect(checkItem({ ...newItemDraft("home"), name: "x", kind: "boat" })).toMatchObject({ ok: false, field: "kind" });
    expect(checkItem({ ...newItemDraft("home"), name: "x", purchaseDate: "2027-01-01", warrantyUntil: "2026-01-01" })).toMatchObject({
      ok: false,
      field: "warrantyUntil",
    });
  });

  it("says where a warranty stands, in words", () => {
    expect(warrantyStatus("2027-03-10", NOW, "Asia/Kolkata")).toEqual({ text: "Warranty till 10 Mar 2027", tone: "neutral" });
    expect(warrantyStatus("2026-12-20", NOW, "Asia/Kolkata")).toEqual({ text: "Warranty ends in 19 days", tone: "amber" });
    expect(warrantyStatus("2026-11-01", NOW, "Asia/Kolkata")).toEqual({ text: "Warranty ended 1 Nov 2026", tone: "done" });
    expect(warrantyStatus(null, NOW, "Asia/Kolkata")).toBeNull();
  });
});

describe("Documents", () => {
  it("takes photos and PDFs up to 20 MB", () => {
    expect(documentProblem({ type: "image/jpeg", size: 2_000_000 })).toBeNull();
    expect(documentProblem({ type: "application/pdf", size: 25 * 1024 * 1024 })).toMatch(/over 20 MB/);
    expect(documentProblem({ type: "application/zip", size: 10 })).toMatch(/photos/);
  });

  it("files them under their Household and id, with a safe name", () => {
    expect(storageFileName("AC bill (Croma) #2.jpg")).toBe("AC-bill-Croma-2.jpg");
    expect(storageFileName("../../etc/passwd")).toBe("etcpasswd");
    expect(documentPath("home", "doc1", "bill.pdf")).toBe("home/doc1/bill.pdf");
  });
});
