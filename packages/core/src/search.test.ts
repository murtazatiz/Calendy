import { describe, expect, it } from "vitest";
import { searchTerms, snippetParts } from "./search";

describe("searchTerms", () => {
  it("splits a search into words to match from their start", () => {
    expect(searchTerms("Daik")).toEqual(["daik"]);
    expect(searchTerms("  Vijay   Sales ")).toEqual(["vijay", "sales"]);
    expect(searchTerms("RS-Q19")).toEqual(["rs", "q19"]);
    expect(searchTerms("croma-bill.png")).toEqual(["croma", "bill", "png"]);
  });

  it("keeps Hindi words whole, vowel signs and all", () => {
    expect(searchTerms("बिजली बिल")).toEqual(["बिजली", "बिल"]);
    expect(searchTerms("१८४५")).toEqual(["1845"]);
  });

  it("drops anything the database could read as instructions, and too-short searches", () => {
    expect(searchTerms("a")).toEqual([]);
    expect(searchTerms("':* & | ! ( )")).toEqual([]);
    expect(searchTerms("ac:* | !gas")).toEqual(["ac", "gas"]);
    expect(searchTerms("a a a a a a a a a a b c d e f g h i")).toHaveLength(8);
  });
});

describe("snippetParts", () => {
  it("marks the matching words", () => {
    expect(snippetParts("VIJAY SALES, ⟦Thane⟧. Tax invoice")).toEqual([
      { text: "VIJAY SALES, ", hit: false },
      { text: "Thane", hit: true },
      { text: ". Tax invoice", hit: false },
    ]);
  });
});
