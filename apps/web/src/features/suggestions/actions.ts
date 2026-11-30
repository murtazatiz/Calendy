"use server";

import { approvalPlan, cleanLines, READING_GIVE_UP_MINUTES } from "@calendy/core";
import { refresh } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { runReading } from "./reading";

// Suggestions (issue #21, D-013, D-050). The database decides who may do what; reading the
// file happens on the server after each request is answered (see reading.ts).

export type Outcome = { ok: true; message?: string; itemId?: string | null } | { ok: false; message: string; line?: string };

const TRY_AGAIN = { ok: false, message: "Something went wrong. Check your connection and try again." } as const;
const GONE = { ok: false, message: "This Suggestion was already approved or dismissed." } as const;

/** Asks AI to read a file the person just uploaded. Returns at once; To review shows progress. */
export async function startReading(documentId: string): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("household_id, item_id, reminder_id").eq("id", documentId).maybeSingle();
  if (!doc || doc.item_id || doc.reminder_id) return TRY_AGAIN;
  const { data, error } = await supabase.from("suggestions").insert({ household_id: doc.household_id, document_id: documentId }).select("id").single();
  if (error || !data) return TRY_AGAIN;
  after(() => runReading(data.id));
  refresh();
  return { ok: true, id: data.id };
}

/** Another go after a busy provider, a timeout or a hiccup. */
export async function retryReading(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { data: s } = await supabase.from("suggestions").select("status, updated_at").eq("id", id).maybeSingle();
  if (!s || s.status === "approved") return GONE;
  const stuck = s.status === "reading" && Date.now() - Date.parse(s.updated_at) > READING_GIVE_UP_MINUTES * 60_000;
  if (s.status !== "failed" && !stuck) return { ok: true };
  // People can't change a Suggestion themselves (only the server writes what AI found).
  const { error } = await createAdminClient()
    .from("suggestions")
    .update({ status: "reading", problem: null, proposal: null })
    .eq("id", id)
    .eq("status", s.status);
  if (error) return TRY_AGAIN;
  after(() => runReading(id));
  refresh();
  return { ok: true };
}

/**
 * Approve (D-050): saves exactly the ticked lines, as edited, in the chosen Household, then
 * files the bill with what was saved. If any part fails, nothing is kept.
 */
export async function approveSuggestion(id: string, householdId: string, rawLines: unknown): Promise<Outcome> {
  const lines = cleanLines(rawLines);
  if (!lines) return TRY_AGAIN;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return TRY_AGAIN;
  const { data: s } = await supabase.from("suggestions").select("status").eq("id", id).maybeSingle();
  if (!s || s.status !== "ready") return GONE;

  const plan = approvalPlan(lines, householdId, auth.user.id);
  if (!plan.ok) return plan;

  let itemId: string | null = null;
  const reminderIds: string[] = [];
  const undo = async () => {
    if (reminderIds.length) await supabase.from("reminders").delete().in("id", reminderIds);
    if (itemId) await supabase.from("items").delete().eq("id", itemId);
  };

  if (plan.item) {
    const { data, error } = await supabase.from("items").insert(plan.item).select("id").single();
    if (error || !data) return { ok: false, message: "You can only add things to your own Households." };
    itemId = data.id;
  }
  for (const reminder of plan.reminders) {
    const { data, error } = await supabase
      .from("reminders")
      .insert({ ...reminder, item_id: itemId })
      .select("id")
      .single();
    if (error || !data) {
      await undo();
      return TRY_AGAIN;
    }
    reminderIds.push(data.id);
  }
  const { error } = await supabase.rpc("approve_suggestion", { p_suggestion: id, p_item: itemId ?? undefined, p_reminder: itemId ? undefined : reminderIds[0] });
  if (error) {
    await undo();
    return GONE;
  }
  refresh();

  const count = plan.reminders.length;
  const reminders = count ? `${count} Reminder${count === 1 ? "" : "s"}` : "";
  const message = plan.item
    ? `Added to My Stuff: ${plan.item.name}${reminders ? `, with ${reminders}` : ""}`
    : `Added ${reminders}`;
  return { ok: true, message, itemId };
}

/** After a failed or empty read, the person filled in the form by hand: file the bill with it. */
export async function fileByHand(id: string, itemId: string): Promise<Outcome> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_suggestion", { p_suggestion: id, p_item: itemId });
  if (error) return GONE;
  refresh();
  return { ok: true };
}

/** Dismiss (D-050): the Suggestion goes, and so does its file, which was never filed anywhere. */
export async function dismissSuggestion(id: string): Promise<Outcome> {
  const supabase = await createClient();
  const { data: s } = await supabase.from("suggestions").select("status, documents (id, file_path, item_id, reminder_id)").eq("id", id).maybeSingle();
  if (!s || s.status === "approved") return GONE;
  const doc = s.documents;
  if (doc && !doc.item_id && !doc.reminder_id) {
    await supabase.storage.from("documents").remove([doc.file_path]);
    await supabase.from("documents").delete().eq("id", doc.id);
  }
  const { error } = await supabase.from("suggestions").delete().eq("id", id);
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}

