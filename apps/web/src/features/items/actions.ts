"use server";

import { type AiProvider, type CleanItem, checkItem, documentPath, documentProblem, type ItemDraft } from "@calendy/core";
import { refresh } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getAiKeyStatus } from "@/features/ai/queries";
import { type DocumentInfo, getReminderDocuments } from "./queries";

// Items and Documents (issue #18). The database decides who may do what.

export type Outcome = { ok: true; id?: string } | { ok: false; message: string; field?: keyof ItemDraft };

const TRY_AGAIN = { ok: false, message: "Something went wrong. Check your connection and try again." } as const;

export async function saveItem(id: string | null, draft: ItemDraft, remindWarranty = false): Promise<Outcome> {
  const checked = checkItem(draft);
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const value: CleanItem = checked.value;
  const { data, error } = id
    ? await supabase.from("items").update(value).eq("id", id).select("id")
    : await supabase.from("items").insert(value).select("id");
  if (error?.code === "42501") return { ok: false, message: "Only whoever added it can make it Private." };
  if (error || !data.length) return TRY_AGAIN;
  const itemId = data[0].id;

  // A warranty end date can become its own Reminder, linked to the Item (D-011).
  if (!id && remindWarranty && value.warranty_until) {
    await supabase.from("reminders").insert({
      household_id: value.household_id,
      item_id: itemId,
      title: `${value.name} warranty ends`,
      category: "warranty",
      important: true,
      due_date: value.warranty_until,
      is_private: value.is_private,
    });
  }
  refresh();
  return { ok: true, id: itemId };
}

/** Deletes an Item with its Documents (their files too). Its Reminders stay, unlinked. */
export async function deleteItem(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { data: docs } = await supabase.from("documents").select("file_path").eq("item_id", id);
  const { data, error } = await supabase.from("items").delete().eq("id", id).select("id");
  if (error || !data.length) return TRY_AGAIN;
  const paths = (docs ?? []).map((d) => d.file_path);
  if (paths.length) await createAdminClient().storage.from("documents").remove(paths);
  refresh();
  return { ok: true };
}

/**
 * Step one of adding a Document: its record, which says where the file goes. The browser
 * then uploads the file straight to storage (files can be bigger than a server request allows).
 */
export async function startDocument(input: {
  householdId: string;
  itemId?: string | null;
  reminderId?: string | null;
  /** A file for AI to read first: it's filed once its Suggestion is approved (issue #21). */
  forAi?: boolean;
  fileName: string;
  mimeType: string;
  size: number;
}): Promise<{ ok: true; id: string; path: string } | { ok: false; message: string }> {
  const problem = documentProblem({ type: input.mimeType, size: input.size });
  if (problem) return { ok: false, message: problem };
  if (!input.itemId && !input.reminderId && !input.forAi) return { ok: false, message: "Pick what this file belongs to." };
  const id = crypto.randomUUID();
  const path = documentPath(input.householdId, id, input.fileName);
  const supabase = await createClient();
  const { error } = await supabase.from("documents").insert({
    id,
    household_id: input.householdId,
    item_id: input.itemId ?? null,
    reminder_id: input.reminderId ?? null,
    file_path: path,
    file_name: input.fileName.slice(0, 200),
    mime_type: input.mimeType,
    size_bytes: input.size,
  });
  if (error) return { ok: false, message: "You can only add files to things in your own Households." };
  return { ok: true, id, path };
}

/** Step two: the upload worked (show it) or didn't (forget the record). */
export async function finishDocument(id: string, uploaded: boolean): Promise<void> {
  if (!uploaded) {
    const supabase = await createClient();
    await supabase.from("documents").delete().eq("id", id);
  }
  refresh();
}

/** A short-lived link to open (or download) a Document the person can see. */
export async function documentLink(id: string, download = false): Promise<{ ok: true; url: string } | { ok: false; message: string }> {
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("file_path, file_name").eq("id", id).maybeSingle();
  if (!doc) return { ok: false, message: "That file isn’t available to you." };
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(doc.file_path, 300, download ? { download: doc.file_name } : undefined);
  if (error || !data) return { ok: false, message: "Couldn’t open that file. Try again." };
  return { ok: true, url: data.signedUrl };
}

export async function removeDocument(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("file_path").eq("id", id).maybeSingle();
  if (!doc) return TRY_AGAIN;
  const { error: fileError } = await supabase.storage.from("documents").remove([doc.file_path]);
  if (fileError) return { ok: false, message: "Only whoever added a file can remove it." };
  const { error } = await supabase.from("documents").delete().eq("id", id);
  if (error) return { ok: false, message: "Only whoever added a file can remove it." };
  refresh();
  return { ok: true };
}

/** For the upload sheet: what a file could belong to. */
export async function uploadTargets(): Promise<{
  households: { id: string; name: string }[];
  items: { id: string; name: string; householdId: string }[];
  reminders: { id: string; title: string; householdId: string }[];
  /** Which AI can read files for each Household: the person's own key, or one shared with it. */
  ai: Record<string, AiProvider>;
}> {
  const supabase = await createClient();
  const [{ data: households }, { data: items }, { data: reminders }, keys] = await Promise.all([
    supabase.from("households").select("id, name").order("created_at"),
    supabase.from("items").select("id, name, household_id").order("name"),
    supabase.from("reminders").select("id, title, household_id").is("done_at", null).order("title").limit(200),
    getAiKeyStatus(),
  ]);
  const ai: Record<string, AiProvider> = {};
  for (const h of households ?? []) {
    const provider = keys.own?.provider ?? keys.shared.find((k) => k.householdId === h.id)?.provider;
    if (provider) ai[h.id] = provider;
  }
  return {
    ai,
    households: (households ?? []).map((h) => ({ id: h.id, name: h.name })),
    items: (items ?? []).map((i) => ({ id: i.id, name: i.name, householdId: i.household_id })),
    reminders: (reminders ?? []).map((r) => ({ id: r.id, title: r.title, householdId: r.household_id })),
  };
}

export async function reminderDocuments(reminderId: string): Promise<DocumentInfo[]> {
  return getReminderDocuments(reminderId);
}
