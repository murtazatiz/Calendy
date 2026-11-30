"use server";

import { type AskResult, cleanHouseholdName, cleanLabel, isAskResult } from "@calendy/core";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Household actions (issue #5). The database decides who may do what; these turn its
// answers into plain words.

export type Outcome = { ok: true } | { ok: false; message: string };

const SIGNED_OUT = { ok: false, message: "You’ve been signed out. Sign in again to carry on." } as const;
const TRY_AGAIN = { ok: false, message: "Something went wrong. Check your connection and try again." } as const;

export async function createHousehold(name: string): Promise<Outcome> {
  const clean = cleanHouseholdName(name);
  if (!clean) return { ok: false, message: "Give your Household a name, up to 60 characters." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_household", { household_name: clean });
  if (error?.code === "23505") return { ok: false, message: "You’ve already created a Household. Each person can create one." };
  if (error?.code === "42501") return SIGNED_OUT;
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}

export async function askToJoin(householdId: string, who: string): Promise<{ ok: true; result: AskResult } | { ok: false; message: string }> {
  if (!who.trim()) return { ok: false, message: "Type their Username or email address." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_household_member", { target: householdId, who });
  if (error?.code === "42501") return { ok: false, message: "Only Members of this Household can add people to it." };
  if (error || !isAskResult(data)) return TRY_AGAIN;
  if (data === "asked") refresh();
  return { ok: true, result: data };
}

export async function answerRequest(requestId: string, accept: boolean): Promise<Outcome> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("answer_household_request", { request: requestId, accept });
  if (error?.code === "P0002") {
    refresh();
    return { ok: false, message: "That request isn’t waiting any more." };
  }
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}

/** Sets, changes or (when empty) removes the signed-in person's own Label for a Member (D-058). */
export async function setLabel(personId: string, input: string): Promise<Outcome> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return SIGNED_OUT;
  const label = cleanLabel(input);
  const { error } = label
    ? await supabase
        .from("member_labels")
        .upsert({ owner_id: auth.user.id, person_id: personId, label, updated_at: new Date().toISOString() })
    : await supabase.from("member_labels").delete().eq("owner_id", auth.user.id).eq("person_id", personId);
  if (error) return TRY_AGAIN;
  refresh();
  return { ok: true };
}
