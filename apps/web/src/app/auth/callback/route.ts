import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Where people land after "Continue with Google", or after the link in a hosted sign-in email:
 * swaps the one-time code for a session, then sends them on (D-091).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const next = safePath(params.get("next"));

  if (params.get("error")) {
    // The person cancelled at Google, or Google refused.
    return NextResponse.redirect(new URL("/sign-in?google=failed", request.url));
  }
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.redirect(new URL("/sign-in?link=expired", request.url));
}

/** Only ever redirect within Calendy. */
function safePath(path: string | null): string {
  return path && path.startsWith("/") && !path.startsWith("//") ? path : "/today";
}
