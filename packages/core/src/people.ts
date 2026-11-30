// People: Usernames and person colours (GLOSSARY.md: Username; decisions D-045, D-049).
// The database enforces the same rules in supabase/migrations; a test keeps the two in sync.

/** Lowercase letters, digits and underscores; starts with a letter; 3 to 20 characters. */
export const USERNAME_PATTERN = /^[a-z][a-z0-9_]{2,19}$/;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** What a person types, tidied the way the database stores it: no "@", no spaces, lowercase. */
export function normaliseUsername(input: string): string {
  return input.trim().replace(/^@+/, "").toLowerCase();
}

/**
 * Why a Username can't be used, in plain words, or null when its format is fine.
 * (Whether someone else already has it is checked against the database separately.)
 */
export function usernameProblem(input: string): string | null {
  const username = normaliseUsername(input);
  if (username.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters.`;
  if (username.length > USERNAME_MAX) return `Use ${USERNAME_MAX} characters or fewer.`;
  if (!/^[a-z]/.test(username)) return "Start with a letter.";
  if (!USERNAME_PATTERN.test(username)) return "Use only letters, numbers and underscores.";
  return null;
}

/** Each person picks one; it marks everything they add (D-037, D-060). Muted to sit with the brand (D-088). */
export const PERSON_COLOURS = [
  { id: "teal", label: "Teal", light: "#308477", dark: "#5FB8A9" },
  { id: "violet", label: "Violet", light: "#8062AB", dark: "#B49BDB" },
  { id: "rose", label: "Rose", light: "#B45B84", dark: "#E08FB3" },
  { id: "leaf", label: "Leaf", light: "#5E8C3A", dark: "#9BC77A" },
  { id: "cocoa", label: "Cocoa", light: "#9A6A45", dark: "#D3A27C" },
  { id: "plum", label: "Plum", light: "#8E4A8A", dark: "#CC8BC8" },
  { id: "lagoon", label: "Lagoon", light: "#2E7FA0", dark: "#72BCD9" },
  { id: "olive", label: "Olive", light: "#7E8A2E", dark: "#BAC56A" },
] as const;

export type PersonColourId = (typeof PERSON_COLOURS)[number]["id"];

export function isPersonColour(value: string): value is PersonColourId {
  return PERSON_COLOURS.some((colour) => colour.id === value);
}

export function personColour(id: PersonColourId, scheme: "light" | "dark"): string {
  const colour = PERSON_COLOURS.find((c) => c.id === id);
  if (!colour) throw new Error(`Unknown person colour: ${id}`);
  return colour[scheme];
}

/** A person's name, tidied; null when it's empty or too long. */
export function cleanName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, " ");
  return name.length >= 1 && name.length <= 60 ? name : null;
}

/** Where a Username stands while someone types it. */
export type UsernameCheck =
  | { kind: "empty" }
  | { kind: "problem"; message: string }
  | { kind: "checking" }
  | { kind: "free"; username: string }
  | { kind: "taken" };

/** The answer from the database for one candidate; `free: null` means the check failed. */
export interface UsernameLookup {
  candidate: string;
  free: boolean | null;
}

/**
 * Combines what was typed with the latest database answer. The format is judged straight away;
 * an answer only counts if it's for exactly what's typed now.
 */
export function usernameCheck(input: string, lookup: UsernameLookup | null): UsernameCheck {
  const candidate = normaliseUsername(input);
  if (!candidate) return { kind: "empty" };
  const problem = usernameProblem(candidate);
  if (problem) return { kind: "problem", message: problem };
  if (lookup?.candidate !== candidate) return { kind: "checking" };
  if (lookup.free === null) return { kind: "problem", message: "Couldn’t check right now. Try again." };
  return lookup.free ? { kind: "free", username: candidate } : { kind: "taken" };
}

/** The line shown under the Username field. */
export function usernameHint(check: UsernameCheck): { text: string; tone: "muted" | "ok" | "error" } {
  switch (check.kind) {
    case "empty":
      return { text: "Family members find you by this. Letters, numbers and _ only.", tone: "muted" };
    case "problem":
      return { text: check.message, tone: "error" };
    case "checking":
      return { text: "Checking…", tone: "muted" };
    case "free":
      return { text: `@${check.username} is free.`, tone: "ok" };
    case "taken":
      return { text: "That Username is taken. Try another.", tone: "error" };
  }
}

/* ---------- Labels (D-058) ---------- */

export const LABEL_MAX = 30;

/** A Label as it will be saved, or null to remove it (empty input). Too long is cut short. */
export function cleanLabel(input: string): string | null {
  const label = input.replace(/\s+/g, " ").trim();
  return label ? label.slice(0, LABEL_MAX) : null;
}

/** What the viewer calls someone: their own Label for them, or else the person's name. */
export function shownName(person: { name: string; label?: string | null }): string {
  return person.label?.trim() || person.name;
}
