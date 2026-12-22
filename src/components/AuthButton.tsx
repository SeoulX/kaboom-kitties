"use client";

import { useCallback, useEffect, useState } from "react";
import { LogOut, Loader2 } from "lucide-react";
import { getBrowserSupabase, signInWithGoogle, signOut } from "@/lib/supabase/client";

type AuthState = { loading: boolean; signedIn: boolean; name: string | null };

/** Google "G" mark (official four-color), small. */
function GoogleG({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5h-1.9V20H24v8h11.3C33.7 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.6 6.1 29.6 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.5-5.2l-6.2-5.3C29.2 34.9 26.7 36 24 36c-5.3 0-9.7-3.1-11.3-7.6l-6.5 5C9.6 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H24v8h11.3c-.8 2.1-2.1 3.8-3.9 5l6.2 5.3C40.9 35.6 44 30.3 44 24c0-1.3-.1-2.3-.4-3.5z" />
    </svg>
  );
}

export function AuthButton({ className = "" }: { className?: string }) {
  const [state, setState] = useState<AuthState>({ loading: true, signedIn: false, name: null });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const supabase = getBrowserSupabase();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    // Only a real (non-anonymous) account counts as "signed in" for the UI.
    if (!user || user.is_anonymous) {
      setState({ loading: false, signedIn: false, name: null });
      return;
    }
    const meta = user.user_metadata ?? {};
    let name = (meta.full_name || meta.name || user.email || "Player") as string;
    const { data: prof } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .maybeSingle();
    if (prof?.username) name = prof.username as string;
    setState({ loading: false, signedIn: true, name });
  }, []);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    void load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => void load());
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const handleSignIn = async () => {
    setBusy(true);
    try {
      await signInWithGoogle(window.location.pathname);
    } catch {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    await signOut();
    await load();
    setBusy(false);
  };

  if (state.loading) {
    return (
      <div className={`flex h-10 w-10 items-center justify-center ${className}`}>
        <Loader2 className="h-5 w-5 animate-spin text-muted" />
      </div>
    );
  }

  if (state.signedIn) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <span className="max-w-[10rem] truncate rounded-full border-[3px] border-ink bg-ivory px-3 py-1.5 font-display text-sm font-bold text-ink">
          {state.name}
        </span>
        <button
          onClick={handleSignOut}
          disabled={busy}
          aria-label="Sign out"
          className="inline-flex items-center gap-1.5 rounded-full border-[3px] border-ink bg-surface px-3 py-1.5 font-display text-sm font-bold text-ink transition hover:bg-ivory active:translate-y-0.5 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleSignIn}
      disabled={busy}
      className={`inline-flex items-center gap-2 rounded-full border-[3px] border-ink bg-ivory px-4 py-1.5 font-display text-sm font-bold text-ink shadow-[0_3px_0_rgba(37,37,37,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60 ${className}`}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleG className="h-4 w-4" />}
      Sign in
    </button>
  );
}
