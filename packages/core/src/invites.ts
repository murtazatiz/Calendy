// Calendy invites (issue #4, D-083): words both apps show about invite links.

/** How long an invite link works. The database sets the same (supabase/migrations). */
export const INVITE_DAYS = 7;

/** What the database says about a link (invite_status / redeem_invite). */
export type InviteStatus = "valid" | "used" | "expired" | "revoked" | "unknown";

export function isInviteStatus(value: unknown): value is InviteStatus {
  return value === "valid" || value === "used" || value === "expired" || value === "revoked" || value === "unknown";
}

/** Why someone can't set up an account: a link that doesn't work, or no link at all. */
export function inviteProblem(status: Exclude<InviteStatus, "valid"> | "none"): string {
  switch (status) {
    case "used":
      return "This invite link has already been used. Ask the person who sent it for a new one.";
    case "expired":
      return `This invite link has expired. Links work for ${INVITE_DAYS} days, so ask for a new one.`;
    case "revoked":
      return "This invite link was cancelled. Ask the person who sent it for a new one.";
    case "unknown":
      return "That invite link isn’t right. Check you opened the whole link, or ask for a new one.";
    case "none":
      return "Calendy is invite-only for now. If someone invited you, open the link they sent you.";
  }
}

export interface InviteRecord {
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
  revokedAt: string | null;
  usedByName: string | null;
  usedByUsername: string | null;
}

export type InviteState = "waiting" | "used" | "expired" | "revoked";

/** Where an invite stands for the Admin's list, in words. */
export function inviteState(invite: InviteRecord, now: Date): { state: InviteState; text: string } {
  if (invite.revokedAt) return { state: "revoked", text: "Cancelled" };
  if (invite.usedAt) {
    const who = invite.usedByName ? `${invite.usedByName} (@${invite.usedByUsername})` : "someone";
    return { state: "used", text: `Used by ${who}` };
  }
  const msLeft = new Date(invite.expiresAt).getTime() - now.getTime();
  if (msLeft <= 0) return { state: "expired", text: "Expired" };
  const days = Math.floor(msLeft / 86_400_000);
  const hours = Math.ceil(msLeft / 3_600_000);
  const left = days >= 1 ? `${days} ${days === 1 ? "day" : "days"}` : `${hours} ${hours === 1 ? "hour" : "hours"}`;
  return { state: "waiting", text: `Waiting · works for ${left} more` };
}

/** The message the Admin sends with a link (e.g. on WhatsApp). */
export function inviteMessage(link: string): string {
  return `You’re invited to Calendy, our shared home notebook for bills, medicines and everything else to remember. This link works once, for ${INVITE_DAYS} days: ${link}`;
}
