import { describe, expect, it } from "vitest";
import { formatDayHeading, localDateIn } from "./today";

describe("what today is for a person", () => {
  it("uses the person's own time zone, not the server's", () => {
    // 1:30 am on Sunday 29 November in India is still Saturday evening in London and New York.
    const now = new Date("2026-11-28T20:00:00Z");
    expect(localDateIn(now, "Asia/Kolkata")).toEqual({ year: 2026, month: 11, day: 29, weekday: 0 });
    expect(localDateIn(now, "Europe/London")).toEqual({ year: 2026, month: 11, day: 28, weekday: 6 });
    expect(localDateIn(now, "America/New_York")).toEqual({ year: 2026, month: 11, day: 28, weekday: 6 });
  });

  it("follows a traveller across the date line", () => {
    const now = new Date("2026-11-29T11:00:00Z");
    expect(localDateIn(now, "Pacific/Kiritimati").day).toBe(30);
    expect(localDateIn(now, "Pacific/Pago_Pago").day).toBe(29);
  });

  it("writes the heading above Today in plain words", () => {
    expect(formatDayHeading({ year: 2026, month: 11, day: 29, weekday: 0 })).toBe("Sunday, 29 November");
    expect(formatDayHeading(localDateIn(new Date("2027-01-01T06:00:00Z"), "Asia/Kolkata"))).toBe(
      "Friday, 1 January",
    );
  });
});
