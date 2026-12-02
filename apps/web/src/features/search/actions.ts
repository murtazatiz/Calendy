"use server";

import { type SearchKind, searchTerms } from "@calendy/core";
import { createClient } from "@/lib/supabase/server";

// Search (issue #25, D-086). The database runs it as the signed-in person, so its visibility
// rules decide what can be found: never another Member's Private things, nor anything from a
// Household the person isn't in.

export interface SearchResult {
  kind: SearchKind;
  id: string;
  householdId: string;
  title: string;
  /** A Reminder's Category; an Item's brand and model; a Document's Item or Reminder. */
  detail: string | null;
  /** The matching part of a Reminder's notes or a Document's AI-read words, marked with ⟦ ⟧. */
  snippet: string | null;
  dueDate: string | null;
  /** Where tapping it goes: the Reminder, the Item, or what the Document is filed with. */
  href: string;
}

export async function search(query: string, householdId: string | null, mine: boolean): Promise<SearchResult[]> {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_everything", { p_terms: terms, p_household: householdId ?? undefined, p_mine: mine });
  if (error || !data) return [];
  return data.flatMap((r): SearchResult[] => {
    if (!r.id || !r.title || (r.kind !== "reminder" && r.kind !== "item" && r.kind !== "document")) return [];
    const href =
      r.kind === "reminder" ? `/reminders/${r.id}` : r.kind === "item" ? `/stuff/${r.id}` : r.item_id ? `/stuff/${r.item_id}` : `/reminders/${r.reminder_id}`;
    return [{ kind: r.kind, id: r.id, householdId: r.household_id, title: r.title, detail: r.detail, snippet: r.snippet, dueDate: r.due_date, href }];
  });
}

/** The person's Households, for the search's filter. */
export async function searchHouseholds(): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("households").select("id, name").order("created_at");
  return (data ?? []).map((h) => ({ id: h.id, name: h.name }));
}
