import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cleanName, normaliseUsername, PERSON_COLOURS, usernameProblem } from "./people";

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
