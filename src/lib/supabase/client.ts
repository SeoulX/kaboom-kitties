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
