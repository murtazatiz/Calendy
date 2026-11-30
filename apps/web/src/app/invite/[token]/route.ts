import { isInviteStatus } from "@calendy/core";
import { type NextRequest, NextResponse } from "next/server";
import { INVITE_COOKIE } from "@/features/invites/cookie";
import { createClient } from "@/lib/supabase/server";

/**
 * An invite link (issue #4). A working link is remembered in a cookie while the person
 * signs in; the invite itself is used when they set up their account. A link that doesn't
 * work goes to the sign-in screen, which explains why.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("invite_status", { token });
  const status = isInviteStatus(data) ? data : "unknown";
  if (status !== "valid") return NextResponse.redirect(new URL(`/sign-in?invite=${status}`, request.url));

  const { data: auth } = await supabase.auth.getClaims();
  const next = auth?.claims ? "/welcome" : "/sign-in?invited=1";
  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.set(INVITE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 7 * 86_400,
  });
  return response;
}
