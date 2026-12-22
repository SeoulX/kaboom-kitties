"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, LogIn, Loader2, Zap } from "lucide-react";
import { ensureSignedIn } from "@/lib/supabase/client";
import { api } from "@/lib/client/api";
import { useAudio } from "@/lib/client/AudioProvider";
import { SoundToggle } from "@/components/game/SoundToggle";

export function PlayPanel() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | "quick" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { setMusic } = useAudio();

  useEffect(() => {
    setMusic("/music/lobby-loop.mp3");
  }, [setMusic]);

  async function quick() {
    setBusy("quick");
    setError(null);
    try {
      await ensureSignedIn();
      const { roomId } = await api.quickMatch();
      router.push(`/room/${roomId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function create() {
    setBusy("create");
    setError(null);
    try {
      await ensureSignedIn();
      const { roomId } = await api.createRoom({ maxPlayers: 5 });
      router.push(`/room/${roomId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setBusy("join");
    setError(null);
    try {
      await ensureSignedIn();
      const { roomId } = await api.joinRoom(code.trim().toUpperCase());
      router.push(`/room/${roomId}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  return (
    <div className="paper-grain relative rounded-3xl border-[3px] border-ink bg-ivory p-6 cartoon-shadow">
      <div className="fixed right-4 top-4 z-40">
        <SoundToggle />
      </div>
      <button
        onClick={quick}
        disabled={busy !== null}
        className="mb-5 flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-ekgreen px-6 py-3.5 font-display text-lg font-bold text-ink shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_rgba(37,37,37,0.3)] disabled:opacity-60"
      >
        {busy === "quick" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />}
        Quick Match
      </button>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 font-display text-xl font-bold">
            <Users className="h-5 w-5 text-ekpurple" /> New room
          </h3>
          <p className="mt-1 text-sm text-secondary">Create a private room and share the code.</p>
          <button
            onClick={create}
            disabled={busy !== null}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-ekyellow px-6 py-2.5 font-display font-bold text-ink shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_rgba(37,37,37,0.3)] disabled:opacity-60"
          >
            {busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create room
          </button>
        </div>

        <div>
          <h3 className="flex items-center gap-2 font-display text-xl font-bold">
            <LogIn className="h-5 w-5 text-ekblue" /> Join a room
          </h3>
          <p className="mt-1 text-sm text-secondary">Enter a 6-character room code.</p>
          <form onSubmit={join} className="mt-3 flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABC123"
              maxLength={8}
              className="w-32 rounded-2xl border-[3px] border-ink bg-surface px-4 py-2.5 font-display font-bold uppercase tracking-widest outline-none focus:ring-4 focus:ring-ekyellow/50"
            />
            <button
              type="submit"
              disabled={busy !== null || !code.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border-[3px] border-ink bg-ivory px-5 py-2.5 font-display font-bold text-ink shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_rgba(37,37,37,0.3)] hover:bg-surface disabled:opacity-60"
            >
              {busy === "join" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Join
            </button>
          </form>
        </div>
      </div>
      {error ? <p className="mt-4 text-sm font-bold text-ekred">⚠ {error}</p> : null}
    </div>
  );
}
