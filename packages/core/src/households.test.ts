import { describe, expect, it } from "vitest";
import { askResultText, cleanHouseholdName, isAskResult } from "./households";

describe("Households", () => {
  it("tidies a Household name and refuses empty or long ones", () => {
    expect(cleanHouseholdName("  Our   flat ")).toBe("Our flat");
    expect(cleanHouseholdName("   ")).toBeNull();
    expect(cleanHouseholdName("x".repeat(61))).toBeNull();
  });

  it("explains every answer to Ask to join in plain words", () => {
    expect(askResultText("asked", "@ravi", "Home")).toEqual({
      text: "Asked @ravi to join Home. They’ll see it next time they open Calendy.",
      ok: true,
    });
    expect(askResultText("not_found", "nobody", "Home").ok).toBe(false);
    expect(askResultText("self", "asha", "Home").text).toBe("That’s you!");
    for (const r of ["asked", "not_found", "self", "already_member", "already_asked"]) expect(isAskResult(r)).toBe(true);
    expect(isAskResult("weird")).toBe(false);
  });
});
