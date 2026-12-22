"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut, Loader2, Pencil, Check, X } from "lucide-react";
import { getBrowserSupabase, ensureSignedIn, signInWithGoogle, signOut } from "@/lib/supabase/client";

const MAX_NAME = 24;

type Who = { id: string; name: string; isGuest: boolean } | null;

/** Google "G" mark (official four-color). */
function GoogleG({ className = "h-4 w-4" }: { className?: string }) {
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
  const [who, setWho] = useState<Who>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const supabase = getBrowserSupabase();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) {
      setWho(null);
      setLoading(false);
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
    setWho({ id: user.id, name, isGuest: !!user.is_anonymous });
    setLoading(false);
  }, []);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    void load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => void load());
    return () => sub.subscription.unsubscribe();
  }, [load]);

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  // Begin editing. Creates a guest session on the fly if the visitor has none,
  // so anyone (guest or signed in) can set a display name.
  const startEdit = async () => {
    setBusy(true);
    try {
      if (!who) {
        await ensureSignedIn();
        await load();
      }
      const supabase = getBrowserSupabase();
      const { data } = await supabase.auth.getUser();
      const { data: prof } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", data.user?.id ?? "")
        .maybeSingle();
      setDraft((prof?.username as string) ?? who?.name ?? "");
      setEditing(true);
    } finally {
      setBusy(false);
    }
  };

  const saveName = async () => {
    const name = draft.trim().slice(0, MAX_NAME);
    if (!name) return;
    setBusy(true);
    try {
      const supabase = getBrowserSupabase();
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await supabase.from("profiles").update({ username: name }).eq("id", data.user.id);
      }
      setEditing(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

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
    setEditing(false);
    await load();
    setBusy(false);
  };

  if (loading) {
    return (
      <div className={`flex h-10 w-10 items-center justify-center ${className}`}>
        <Loader2 className="h-5 w-5 animate-spin text-muted" />
      </div>
    );
  }

  if (editing) {
    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        <input
          ref={inputRef}
          value={draft}
          maxLength={MAX_NAME}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void saveName();
            if (e.key === "Escape") setEditing(false);
          }}
          placeholder="Your name"
          className="w-36 rounded-full border-[3px] border-ink bg-ivory px-3 py-1.5 font-display text-sm font-bold text-ink outline-none focus:ring-4 focus:ring-ekyellow/50"
        />
        <button
          onClick={saveName}
          disabled={busy || !draft.trim()}
          aria-label="Save name"
          className="inline-flex items-center justify-center rounded-full border-[3px] border-ink bg-ekgreen px-2.5 py-1.5 text-ink transition active:translate-y-0.5 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        </button>
        <button
          onClick={() => setEditing(false)}
          disabled={busy}
          aria-label="Cancel"
          className="inline-flex items-center justify-center rounded-full border-[3px] border-ink bg-surface px-2.5 py-1.5 text-ink transition hover:bg-ivory active:translate-y-0.5 disabled:opacity-60"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <button
        onClick={startEdit}
        disabled={busy}
        title="Change display name"
        className="group inline-flex max-w-[11rem] items-center gap-1.5 rounded-full border-[3px] border-ink bg-ivory px-3 py-1.5 font-display text-sm font-bold text-ink transition hover:bg-surface active:translate-y-0.5 disabled:opacity-60"
      >
        <span className="truncate">{who ? who.name : "Guest"}</span>
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
        ) : (
          <Pencil className="h-3.5 w-3.5 shrink-0 text-muted group-hover:text-ink" />
        )}
      </button>

      {who && !who.isGuest ? (
        <button
          onClick={handleSignOut}
          disabled={busy}
          aria-label="Sign out"
          className="inline-flex items-center gap-1.5 rounded-full border-[3px] border-ink bg-surface px-3 py-1.5 font-display text-sm font-bold text-ink transition hover:bg-ivory active:translate-y-0.5 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
        </button>
      ) : (
        <button
          onClick={handleSignIn}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-full border-[3px] border-ink bg-ivory px-4 py-1.5 font-display text-sm font-bold text-ink shadow-[0_3px_0_rgba(37,37,37,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60"
        >
          <GoogleG className="h-4 w-4" />
          Sign in
        </button>
      )}
    </div>
  );
}
