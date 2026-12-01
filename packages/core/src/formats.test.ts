import { describe, expect, it } from "vitest";
import { amountCurrency, amountText, formatAmount, normaliseDigits, parseAmount, readDate } from "./formats";

describe("normaliseDigits", () => {
  it("reads digits in Indian scripts", () => {
    expect(normaliseDigits("१५/१२/२०२६")).toBe("15/12/2026"); // Hindi
    expect(normaliseDigits("১২৩")).toBe("123"); // Bengali
    expect(normaliseDigits("૪૫૬")).toBe("456"); // Gujarati
    expect(normaliseDigits("௭௮௯")).toBe("789"); // Tamil
    expect(normaliseDigits("Due ₹१,८४५")).toBe("Due ₹1,845");
  });
});

describe("parseAmount", () => {
  it("reads rupee amounts as Indian bills print them", () => {
    expect(parseAmount("₹2,340.50")).toBe(2340.5);
    expect(parseAmount("₹1,23,456")).toBe(123456);
    expect(parseAmount("Rs. 18,450.75")).toBe(18450.75);
    expect(parseAmount("Rs 499/-")).toBe(499);
    expect(parseAmount("INR 24,500.00")).toBe(24500);
    expect(parseAmount("₹१,८४५.००")).toBe(1845);
    expect(parseAmount(1999)).toBe(1999);
  });

  it("refuses what isn't one amount", () => {
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("about two thousand")).toBeNull();
    expect(parseAmount("-500")).toBeNull();
    expect(parseAmount("₹100 + ₹50")).toBeNull();
    expect(parseAmount(null)).toBeNull();
  });
});

describe("amountCurrency and formatAmount", () => {
  it("works out the currency, defaulting to rupees (D-026)", () => {
    expect(amountCurrency("₹2,340", "")).toBe("INR");
    expect(amountCurrency("$12.99", "")).toBe("USD");
    expect(amountCurrency("12.99", "eur")).toBe("EUR");
    expect(amountCurrency("1,845", "")).toBe("INR");
  });

  it("shows amounts the Indian way", () => {
    expect(formatAmount(2340)).toBe("₹2,340");
    expect(formatAmount(123456.5)).toBe("₹1,23,456.50");
    expect(formatAmount(12.99, "USD")).toBe("$12.99");
    expect(amountText(2340)).toBe("2340");
    expect(amountText(18450.75)).toBe("18450.75");
    expect(amountText(null)).toBe("");
  });
});

describe("readDate", () => {
  it("reads dates day first, as Indian documents write them", () => {
    expect(readDate("2026-12-15")).toBe("2026-12-15");
    expect(readDate("15/12/2026")).toBe("2026-12-15");
    expect(readDate("03/04/2026")).toBe("2026-04-03"); // 3 April, not 4 March
    expect(readDate("15-12-26")).toBe("2026-12-15");
    expect(readDate("15.12.2026")).toBe("2026-12-15");
    expect(readDate("15 Dec 2026")).toBe("2026-12-15");
    expect(readDate("1st March 2027")).toBe("2027-03-01");
    expect(readDate("December 15, 2026")).toBe("2026-12-15");
    expect(readDate("१५/१२/२०२६")).toBe("2026-12-15");
  });

  it("refuses dates that don't exist", () => {
    expect(readDate("31/02/2026")).toBe("");
    expect(readDate("13/13/2026")).toBe("");
    expect(readDate("next Tuesday")).toBe("");
    expect(readDate("")).toBe("");
    expect(readDate(20261215)).toBe("");
  });
});
