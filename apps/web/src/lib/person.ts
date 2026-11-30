import "server-only";
import { isPersonColour, type PersonColourId } from "@calendy/core";
import { connection } from "next/server";
import { createClient } from "./supabase/server";

export interface Profile {
  name: string;
  username: string;
  colour: PersonColourId;
  /** 0 = weeks start on Sunday, 1 = Monday (D-072). */
  weekStart: 0 | 1;
  /** Where they are, as their browser last said, so Alerts follow local time (D-026). */
  timeZone: string;
}

export interface Person {
  id: string;
  email: string;
  profile: Profile | null;
  /** Calendy's Admin, who invites new people (issue #4). */
  isAdmin: boolean;
}

/**
 * The signed-in person and their profile, or null when nobody is signed in.
 * Reads the session cookie, so call it inside a <Suspense> boundary (Cache Components).
 */
export async function getCurrentPerson(): Promise<Person | null> {
  // Who's signed in depends on a real visitor, and checking a session reads the clock,
  // so this must never run while Next.js prerenders or prefetches (Cache Components).
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const [{ data: profile }, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("name, username, colour, week_start, time_zone").eq("id", auth.user.id).maybeSingle(),
    supabase.rpc("is_admin"),
  ]);

  return {
    id: auth.user.id,
    email: auth.user.email ?? "",
    profile:
      profile && isPersonColour(profile.colour)
        ? { name: profile.name, username: profile.username, colour: profile.colour, weekStart: profile.week_start === 0 ? 0 : 1, timeZone: profile.time_zone }
        : null,
    isAdmin: isAdmin === true,
  };
}
