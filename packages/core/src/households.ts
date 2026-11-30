// Households (issue #5): words both apps show, so they always say the same thing.

export const HOUSEHOLD_NAME_MAX = 60;
export const DEFAULT_HOUSEHOLD_NAME = "Home";

/** What the database answers when a Member asks someone to join (request_household_member). */
export type AskResult = "asked" | "not_found" | "self" | "already_member" | "already_asked";

export function isAskResult(value: unknown): value is AskResult {
  return value === "asked" || value === "not_found" || value === "self" || value === "already_member" || value === "already_asked";
}

/** A Household name, tidied, or null when it's empty or too long. */
export function cleanHouseholdName(input: string): string | null {
  const name = input.replace(/\s+/g, " ").trim();
  return name && name.length <= HOUSEHOLD_NAME_MAX ? name : null;
}

/** Plain words for what happened after "Ask to join", and whether it went well. */
export function askResultText(result: AskResult, who: string, householdName: string): { text: string; ok: boolean } {
  const them = who.trim();
  switch (result) {
    case "asked":
      return { text: `Asked ${them} to join ${householdName}. They’ll see it next time they open Calendy.`, ok: true };
    case "already_asked":
      return { text: `You’ve already asked ${them}. It’s waiting for them to accept.`, ok: true };
    case "already_member":
      return { text: `${them} is already in ${householdName}.`, ok: true };
    case "self":
      return { text: "That’s you!", ok: false };
    case "not_found":
      return {
        text: "Nobody on Calendy has that Username or email. Check the spelling, or ask them to sign in to Calendy first.",
        ok: false,
      };
  }
}
