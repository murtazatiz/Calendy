import "server-only";
import { cookies } from "next/headers";

/** Holds the invite link someone opened, until they've signed in and set up their account. */
export const INVITE_COOKIE = "calendy_invite";

export async function inviteTokenFromCookie(): Promise<string | null> {
  return (await cookies()).get(INVITE_COOKIE)?.value ?? null;
}
