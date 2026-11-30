import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  cleanName,
  normaliseUsername,
  PERSON_COLOURS,
  usernameCheck,
  usernameHint,
  usernameProblem,
} from "./people";

describe("Usernames", () => {
  it("accepts simple names", () => {
    for (const ok of ["asha", "ravi_k", "mum2", "a12", "abcdefghijklmnopqrst"]) {
      expect(usernameProblem(ok), ok).toBeNull();
    }
  });

  it("explains what's wrong in plain words", () => {
    expect(usernameProblem("ab")).toBe("Use at least 3 characters.");
    expect(usernameProblem("abcdefghijklmnopqrstu")).toBe("Use 20 characters or fewer.");
    expect(usernameProblem("9lives")).toBe("Start with a letter.");
    expect(usernameProblem("asha.k")).toBe("Use only letters, numbers and underscores.");
  });

  it("tidies what people type the way the database stores it", () => {
    expect(normaliseUsername("  @Asha_K ")).toBe("asha_k");
    expect(usernameProblem("@Asha")).toBeNull();
  });
});

describe("checking a Username as it's typed", () => {
  it("judges the format straight away, before asking the database", () => {
    expect(usernameCheck("", null)).toEqual({ kind: "empty" });
    expect(usernameCheck("9x", null)).toEqual({ kind: "problem", message: "Use at least 3 characters." });
    expect(usernameCheck("asha", null)).toEqual({ kind: "checking" });
  });

  it("only trusts an answer about exactly what's typed now", () => {
    expect(usernameCheck("asha_k", { candidate: "asha", free: true })).toEqual({ kind: "checking" });
    expect(usernameCheck("@Asha", { candidate: "asha", free: true })).toEqual({ kind: "free", username: "asha" });
    expect(usernameCheck("asha", { candidate: "asha", free: false })).toEqual({ kind: "taken" });
    expect(usernameCheck("asha", { candidate: "asha", free: null }).kind).toBe("problem");
  });

  it("words the hint under the field", () => {
    expect(usernameHint({ kind: "free", username: "asha" })).toEqual({ text: "@asha is free.", tone: "ok" });
    expect(usernameHint({ kind: "taken" })).toEqual({ text: "That Username is taken. Try another.", tone: "error" });
  });
});

describe("names", () => {
  it("trims and collapses spaces, and refuses empty or very long names", () => {
    expect(cleanName("  Asha   Rao ")).toBe("Asha Rao");
    expect(cleanName("   ")).toBeNull();
    expect(cleanName("x".repeat(61))).toBeNull();
  });
});

describe("person colours", () => {
  it("match the colours the database accepts", () => {
    const migrations = join(import.meta.dirname, "../../../supabase/migrations");
    const sql = readdirSync(migrations)
      .map((file) => readFileSync(join(migrations, file), "utf8"))
      .join("\n");
    const match = sql.match(/colour text not null check \(colour in \(([^)]*)\)\)/);
    expect(match, "colour check in the profiles migration").not.toBeNull();
    const inDatabase = match![1].split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(inDatabase).toEqual(PERSON_COLOURS.map((c) => c.id));
  });

  it("each have a light and a dark shade", () => {
    for (const colour of PERSON_COLOURS) {
      expect(colour.light).toMatch(/^#[0-9A-F]{6}$/);
      expect(colour.dark).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe("Labels", () => {
  it("shows the viewer's own Label, or the name when there isn't one", async () => {
    const { shownName } = await import("./people");
    expect(shownName({ name: "Ravi", label: "Dad" })).toBe("Dad");
    expect(shownName({ name: "Ravi", label: null })).toBe("Ravi");
    expect(shownName({ name: "Ravi", label: "  " })).toBe("Ravi");
  });

  it("tidies a Label, and treats an empty one as removing it", async () => {
    const { cleanLabel } = await import("./people");
    expect(cleanLabel("  Big   Didi ")).toBe("Big Didi");
    expect(cleanLabel("   ")).toBeNull();
    expect(cleanLabel("x".repeat(40))).toHaveLength(30);
  });
});
