// Search (issue #25, D-086): what's typed, turned into words for the database to match from
// their start ("daik" finds "Daikin"), and the marked-up snippets it sends back.

import { normaliseDigits } from "./formats";

export const SEARCH_MIN_LENGTH = 2;
const MAX_TERMS = 8;
const MAX_TERM_LENGTH = 40;

/**
 * The words in a search, lower-cased, in any language: letters, their accents and vowel
 * signs, and digits (Indian-script digits become 0 to 9). Empty when there's too little to search.
 */
export function searchTerms(query: string): string[] {
  const words = normaliseDigits(query)
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => w.slice(0, MAX_TERM_LENGTH));
  const unique = [...new Set(words)].slice(0, MAX_TERMS);
  return unique.join("").length >= SEARCH_MIN_LENGTH ? unique : [];
}

/** A snippet's pieces, with the words that matched marked (the database wraps them in ⟦ ⟧). */
export function snippetParts(snippet: string): { text: string; hit: boolean }[] {
  return snippet
    .split(/(⟦[^⟧]*⟧)/)
    .filter(Boolean)
    .map((part) => (part.startsWith("⟦") && part.endsWith("⟧") ? { text: part.slice(1, -1), hit: true } : { text: part, hit: false }));
}

export type SearchKind = "reminder" | "item" | "document";

export const SEARCH_GROUPS: { kind: SearchKind; label: string }[] = [
  { kind: "reminder", label: "Reminders" },
  { kind: "item", label: "Items" },
  { kind: "document", label: "Documents" },
];
