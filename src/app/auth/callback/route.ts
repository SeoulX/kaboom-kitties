import { NextResponse } from "next/server";
import { getRouteClient } from "@/lib/supabase/server";

// OAuth redirect target. Google sends the user here with a `code`; we exchange it
// for a session (the PKCE verifier lives in the caller's cookies) and bounce back
// to wherever they started. Nothing to render: it's a pure redirect handler.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") ? next : "/";

  // Behind Vercel's proxy the request origin is internal; prefer the public host.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocal = process.env.NODE_ENV === "development";
  const base = isLocal ? origin : forwardedHost ? `https://${forwardedHost}` : origin;

  if (code) {
    const supabase = await getRouteClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${base}${safeNext}`);
  }

  return NextResponse.redirect(`${base}/?auth=error`);
}
