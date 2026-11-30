"use server";

import { cleanName, inviteProblem, isInviteStatus, isPersonColour, normaliseUsername, usernameProblem } from "@calendy/core";
import { cookies } from "next/headers";
import { INVITE_COOKIE } from "@/features/invites/cookie";
import { createClient } from "@/lib/supabase/server";

export type SetUpOutcome = { ok: true } | { ok: false; message: string; taken?: boolean };

/** Uses the person's invite (issue #4), then saves their name, Username and colour. */
export async function setUpProfile(input: { name: string; username: string; colour: string }): Promise<SetUpOutcome> {
  const name = cleanName(input.name);
  const username = normaliseUsername(input.username);
  if (!name) return { ok: false, message: "Tell us your name." };
  if (usernameProblem(username)) return { ok: false, message: "Choose a Username that’s free." };
  if (!isPersonColour(input.colour)) return { ok: false, message: "Pick a colour." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "You’ve been signed out. Sign in again to carry on." };

  const jar = await cookies();
  const token = jar.get(INVITE_COOKIE)?.value;
  const { data: allowed } = await supabase.rpc("may_join");
  if (!allowed) {
    if (!token) return { ok: false, message: inviteProblem("none") };
    const { data: result } = await supabase.rpc("redeem_invite", { token });
    if (result !== "ok") {
      return { ok: false, message: inviteProblem(isInviteStatus(result) && result !== "valid" ? result : "unknown") };
    }
  }

  const { error } = await supabase.from("profiles").insert({ id: auth.user.id, name, username, colour: input.colour });
  if (error?.code === "23505") return { ok: false, message: "Someone just took that Username. Try another.", taken: true };
  if (error) return { ok: false, message: "Something went wrong saving your details. Try again." };
  if (token) jar.delete(INVITE_COOKIE);
  return { ok: true };
}
