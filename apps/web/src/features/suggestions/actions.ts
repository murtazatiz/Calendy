"use server";

import { approvalPlan, checkLink, cleanLines, isoDate, localDateIn, READING_GIVE_UP_MINUTES } from "@calendy/core";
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

/** Asks AI to read a pasted link (issue #24). Unsafe or malformed links are refused at once. */
export async function startLinkReading(link: string, householdId: string): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const checked = checkLink(link);
  if (!checked.ok) return checked;
  const supabase = await createClient();
  const { data, error } = await supabase.from("suggestions").insert({ household_id: householdId, source_url: checked.url }).select("id").single();
  if (error || !data) return { ok: false, message: "You can only add things to your own Households." };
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
 * Approve (D-050): saves exactly the ticked lines, as edited, in the chosen Household, on the
 * right Item, then files the bill with what was saved. If any part fails, nothing is kept.
 */
export async function approveSuggestion(id: string, householdId: string, rawLines: unknown, assigneeId: string | null = null): Promise<Outcome> {
  const lines = cleanLines(rawLines);
  if (!lines) return TRY_AGAIN;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return TRY_AGAIN;
  const { data: s } = await supabase.from("suggestions").select("status").eq("id", id).maybeSingle();
  if (!s || s.status !== "ready") return GONE;

  // "Today" and the time where the person is, so a medicine starting now owes only the doses to come.
  const { data: profile } = await supabase.from("profiles").select("time_zone").eq("id", auth.user.id).maybeSingle();
  const zone = profile?.time_zone || "Asia/Kolkata";
  const now = new Date();
  const nowTime = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(now);
  const plan = approvalPlan(lines, householdId, auth.user.id, { assigneeId: assigneeId ?? undefined, today: isoDate(localDateIn(now, zone)), nowTime });
  if (!plan.ok) return plan;

  // Everything in one step in the database (save_suggestion): a part that fails keeps nothing.
  const planned = plan.item;
  const item = !planned ? null : planned.existingId === null ? planned.value : { id: planned.existingId, warranty_until: planned.warrantyUntil, policy_number: planned.policyNumber };
  const { data: itemId, error } = await supabase.rpc("save_suggestion", {
    p_suggestion: id,
    p_household: householdId,
    p_item: item ? (item as unknown as Record<string, string | boolean | null>) : null,
    p_reminders: plan.reminders.map((r) => ({ role: r.role, serviced_on: r.servicedOn, value: { ...r.value } })),
  });
  if (error) {
    if (error.code === "42501" && plan.reminders.some((r) => r.role === "medicine")) {
      return { ok: false, message: "Medicines can only be for someone in this Household. Pick who takes them." };
    }
    return error.code === "42501" ? { ok: false, message: "Something here changed meanwhile, or isn’t yours to save. Have another look." } : TRY_AGAIN;
  }
  refresh();

  const count = plan.reminders.length;
  const reminders = count === 1 ? plan.reminders[0].value.title : `${count} Reminders`;
  const medicinesOnly = count > 0 && plan.reminders.every((r) => r.role === "medicine");
  let message = medicinesOnly ? `Added ${count} medicine${count === 1 ? "" : "s"}` : `Added: ${reminders}`;
  if (planned && planned.existingId !== null) {
    const { data: existing } = await supabase.from("items").select("name").eq("id", planned.existingId).maybeSingle();
    message = `Saved to ${existing?.name ?? "your Item"}${count ? `: ${reminders}` : ""}`;
  } else if (planned) {
    message = `Added to My Stuff: ${planned.value.name}${count ? `, with ${count} Reminder${count === 1 ? "" : "s"}` : ""}`;
  }
  return { ok: true, message, itemId: itemId ?? null };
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

