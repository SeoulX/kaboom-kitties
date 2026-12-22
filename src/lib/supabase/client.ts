"use client";

// Browser Supabase client (anon key, respects RLS). Used for auth, realtime
// subscriptions, and reading public data (rooms, roster, chat).
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./env";

let cached: ReturnType<typeof createBrowserClient> | null = null;

export function getBrowserSupabase() {
  if (!cached) {
    cached = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return cached;
}

/** Ensure the visitor has a VALID session (anonymous sign-in if needed). Returns user id. */
export async function ensureSignedIn(): Promise<string> {
  const supabase = getBrowserSupabase();
  // getUser() validates the token against the server, so a stale session (e.g.
  // a deleted or expired user) is treated as signed-out and we re-authenticate.
  const { data: current } = await supabase.auth.getUser();
  if (current.user) return current.user.id;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.user) throw new Error(error?.message ?? "Anonymous sign-in failed");
  return anon.user.id;
}

/**
 * Start the Google OAuth redirect flow. A current anonymous guest is UPGRADED in
 * place (keeps the same user id, stats and room membership) via identity linking;
 * anyone else does a fresh sign-in. Returns to `/auth/callback`, which exchanges
 * the code for a session and bounces back to `nextPath`.
 */
export async function signInWithGoogle(nextPath = "/"): Promise<void> {
  const supabase = getBrowserSupabase();
  const safeNext = nextPath.startsWith("/") ? nextPath : "/";
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
  const { data: current } = await supabase.auth.getUser();

  if (current.user?.is_anonymous) {
    // Upgrade the guest in place (requires "manual linking" enabled in Supabase).
    const { data, error } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (!error && data?.url) {
      window.location.href = data.url;
      return;
    }
    // Linking unavailable/failed: fall through to a normal sign-in.
  }

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw new Error(error.message);
  if (data?.url) window.location.href = data.url;
}

/** Sign out of any session (guest or Google). The visitor becomes a fresh guest on next action. */
export async function signOut(): Promise<void> {
  await getBrowserSupabase().auth.signOut();
}
