import { describe, expect, it } from "vitest";
import { inviteMessage, inviteProblem, inviteState, isInviteStatus, type InviteRecord } from "./invites";

const NOW = new Date("2026-12-01T10:00:00Z");
const invite = (o: Partial<InviteRecord> = {}): InviteRecord => ({
  createdAt: "2026-12-01T09:00:00Z",
  expiresAt: "2026-12-08T09:00:00Z",
  usedAt: null,
  revokedAt: null,
  usedByName: null,
  usedByUsername: null,
  ...o,
});

describe("Invites", () => {
  it("knows the database's answers", () => {
    for (const s of ["valid", "used", "expired", "revoked", "unknown"]) expect(isInviteStatus(s)).toBe(true);
    expect(isInviteStatus("ok")).toBe(false);
  });

  it("explains every way a link can fail, and having none", () => {
    expect(inviteProblem("used")).toMatch(/already been used/);
    expect(inviteProblem("expired")).toMatch(/7 days/);
    expect(inviteProblem("revoked")).toMatch(/cancelled/);
    expect(inviteProblem("unknown")).toMatch(/isn’t right/);
    expect(inviteProblem("none")).toBe("Calendy is invite-only for now. If someone invited you, open the link they sent you.");
  });

  it("describes each invite for the Admin", () => {
    expect(inviteState(invite(), NOW)).toEqual({ state: "waiting", text: "Waiting · works for 6 days more" });
    expect(inviteState(invite({ expiresAt: "2026-12-01T12:30:00Z" }), NOW).text).toBe("Waiting · works for 3 hours more");
    expect(inviteState(invite({ expiresAt: "2026-12-01T09:59:00Z" }), NOW)).toEqual({ state: "expired", text: "Expired" });
    expect(inviteState(invite({ revokedAt: "2026-12-01T09:30:00Z" }), NOW).text).toBe("Cancelled");
    expect(
      inviteState(invite({ usedAt: "2026-12-01T09:30:00Z", usedByName: "Ravi", usedByUsername: "ravi" }), NOW).text,
    ).toBe("Used by Ravi (@ravi)");
  });

  it("writes the message to send with a link", () => {
    expect(inviteMessage("https://x/invite/abc")).toMatch(/works once, for 7 days: https:\/\/x\/invite\/abc$/);
  });
});
