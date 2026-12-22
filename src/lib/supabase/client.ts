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

/** Ensure the visitor has a session (anonymous sign-in if needed). Returns user id. */
export async function ensureSignedIn(): Promise<string> {
  const supabase = getBrowserSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.user) throw new Error(error?.message ?? "Anonymous sign-in failed");
  return anon.user.id;
}
