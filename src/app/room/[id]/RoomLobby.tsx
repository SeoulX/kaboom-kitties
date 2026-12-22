"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, Check, Copy, LogOut, Play, Loader2, Cat, Bot, X } from "lucide-react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/client/session";
import { api } from "@/lib/client/api";
import { ChatPanel } from "@/components/ChatPanel";
import { SoundToggle } from "@/components/game/SoundToggle";
import { useAudio } from "@/lib/client/AudioProvider";

interface RoomBot {
  id: string;
  name: string;
  difficulty: string;
}
interface RoomRow {
  id: string;
  code: string;
  host_id: string;
  status: string;
  game_id: string | null;
  max_players: number;
  settings: { bots?: RoomBot[] } | null;
}
interface Member {
  user_id: string;
  seat: number;
  is_ready: boolean;
  username: string;
}

export function RoomLobby({ roomId }: { roomId: string }) {
  const router = useRouter();
  const { userId } = useSession();

  const [room, setRoom] = useState<RoomRow | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [bots, setBots] = useState<RoomBot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { setMusic } = useAudio();

  useEffect(() => {
    setMusic("/music/lobby-loop.mp3");
  }, [setMusic]);

  const load = useCallback(async () => {
    const supabase = getBrowserSupabase();
    const { data: roomRow, error: rErr } = await supabase
      .from("rooms")
      .select("id, code, host_id, status, game_id, max_players, settings")
      .eq("id", roomId)
      .maybeSingle();
    if (rErr) {
      setError(rErr.message);
      return;
    }
    if (!roomRow) {
      setError("Room not found.");
      return;
    }
    const r = roomRow as RoomRow;
    if (r.game_id) {
      router.replace(`/game/${r.game_id}`);
      return;
    }
    setRoom(r);
    setBots(Array.isArray(r.settings?.bots) ? r.settings!.bots! : []);

    const { data: rps } = await supabase
      .from("room_players")
      .select("user_id, seat, is_ready")
      .eq("room_id", roomId)
      .order("seat", { ascending: true });
    const rows = (rps ?? []) as Omit<Member, "username">[];
    const ids = rows.map((m) => m.user_id);
    const nameOf = new Map<string, string>();
    if (ids.length) {
      const { data: profs } = await supabase.from("profiles").select("id, username").in("id", ids);
      for (const p of (profs ?? []) as { id: string; username: string }[]) nameOf.set(p.id, p.username);
    }
    setMembers(rows.map((m) => ({ ...m, username: nameOf.get(m.user_id) ?? "Player" })));
    setError(null);
  }, [roomId, router]);

  useEffect(() => {
    if (!userId) return;
    void load();
    const supabase = getBrowserSupabase();
    const channel = supabase
      .channel(`room:${roomId}`)
      .on("broadcast", { event: "room_changed" }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, roomId, load]);

  const me = members.find((m) => m.user_id === userId);
  const isHost = room?.host_id === userId;
  const totalSeats = members.length + bots.length;
  const canStart = isHost && totalSeats >= 2;
  const roomFull = !!room && totalSeats >= room.max_players;

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function copyCode() {
    if (!room) return;
    void navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (!userId || (!room && !error)) {
    return (
      <main className="grid min-h-screen place-items-center bg-cream text-ink">
        <Loader2 className="h-8 w-8 animate-spin text-ekpurple" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-cream px-6 py-10 text-ink">
      <div className="fixed right-4 top-4 z-40">
        <SoundToggle />
      </div>
      <div className="mx-auto w-full max-w-2xl">
        <button onClick={() => router.push("/")} className="mb-6 text-sm font-bold text-secondary hover:text-ink">
          ← Kaboom Kitties
        </button>

        {error ? (
          <div className="rounded-2xl border-[3px] border-ink bg-ekred/10 p-4 font-bold text-ekred">⚠ {error}</div>
        ) : null}

        {room ? (
          <div className="paper-grain rounded-3xl border-[3px] border-ink bg-ivory p-7 cartoon-shadow">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold uppercase tracking-widest text-muted">Room code</p>
                <button
                  onClick={copyCode}
                  className="mt-1 inline-flex items-center gap-2 font-display text-4xl font-black tracking-[0.3em] text-ink hover:text-ekpurple"
                  title="Copy code"
                >
                  {room.code}
                  {copied ? <Check className="h-5 w-5 text-ekgreen" /> : <Copy className="h-5 w-5 text-muted" />}
                </button>
              </div>
              <div className="text-right text-sm text-secondary">
                <p className="font-bold">
                  {totalSeats}/{room.max_players} players
                </p>
                <p>Waiting room</p>
              </div>
            </div>

            <ul className="mt-6 space-y-2">
              {members.map((m) => (
                <li
                  key={m.user_id}
                  className="flex items-center justify-between rounded-2xl border-[3px] border-ink bg-surface px-4 py-3"
                >
                  <span className="flex items-center gap-2 font-display font-bold">
                    <Cat className="h-5 w-5 text-ekpurple" />
                    {m.username}
                    {m.user_id === room.host_id ? <Crown className="h-4 w-4 text-ekyellow" /> : null}
                    {m.user_id === userId ? <span className="text-xs text-muted">(you)</span> : null}
                  </span>
                  <span
                    className={`rounded-full border-2 border-ink px-3 py-0.5 text-xs font-bold ${
                      m.is_ready || m.user_id === room.host_id ? "bg-ekgreen text-ink" : "bg-cream text-secondary"
                    }`}
                  >
                    {m.user_id === room.host_id ? "Host" : m.is_ready ? "Ready" : "Not ready"}
                  </span>
                </li>
              ))}
              {bots.map((b) => (
                <li
                  key={b.id}
                  className="flex items-center justify-between rounded-2xl border-[3px] border-dashed border-ink bg-cream px-4 py-3"
                >
                  <span className="flex items-center gap-2 font-display font-bold">
                    <Bot className="h-5 w-5 text-ekblue" />
                    {b.name}
                    <span className="text-xs text-muted">bot · {b.difficulty.toLowerCase()}</span>
                  </span>
                  {isHost ? (
                    <button
                      disabled={busy !== null}
                      onClick={() => run("rmbot" + b.id, () => api.removeBot(roomId, b.id).then(() => {}))}
                      className="rounded-full border-2 border-ink bg-ivory p-1 text-ekred hover:bg-ekred/10 disabled:opacity-50"
                      aria-label={`Remove ${b.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="rounded-full border-2 border-ink bg-ekgreen px-3 py-0.5 text-xs font-bold">Ready</span>
                  )}
                </li>
              ))}
            </ul>

            {isHost && !roomFull ? (
              <button
                disabled={busy !== null}
                onClick={() => run("addbot", () => api.addBot(roomId, "NORMAL").then(() => {}))}
                className="mt-3 inline-flex items-center gap-2 rounded-2xl border-[3px] border-dashed border-ink bg-ivory px-4 py-2 font-display font-bold text-ink hover:bg-cream disabled:opacity-50"
              >
                {busy === "addbot" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4 text-ekblue" />}
                Add a bot
              </button>
            ) : null}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isHost ? (
                <button
                  disabled={!canStart || busy !== null}
                  onClick={() =>
                    run("start", async () => {
                      const { gameId } = await api.startGame(roomId);
                      router.push(`/game/${gameId}`);
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ekyellow px-6 py-3 font-display font-bold shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 disabled:opacity-50"
                >
                  {busy === "start" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Start game
                </button>
              ) : (
                <button
                  disabled={busy !== null}
                  onClick={() => run("ready", async () => me && api.setReady(roomId, !me.is_ready).then(() => {}))}
                  className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ivory px-6 py-3 font-display font-bold shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 disabled:opacity-50"
                >
                  {busy === "ready" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                  {me?.is_ready ? "Not ready" : "I'm ready"}
                </button>
              )}

              <button
                disabled={busy !== null}
                onClick={() =>
                  run("leave", async () => {
                    await api.leaveRoom(roomId);
                    router.push("/");
                  })
                }
                className="inline-flex items-center gap-2 rounded-2xl border-[3px] border-ink bg-ivory px-5 py-3 font-display font-bold text-ekred shadow-[0_4px_0_rgba(37,37,37,0.3)] transition-transform active:translate-y-1 disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                Leave
              </button>

              {!canStart && isHost ? (
                <span className="text-sm text-secondary">Need at least 2 players to start.</span>
              ) : null}
            </div>
          </div>
        ) : null}

        {room ? <ChatPanel roomId={roomId} userId={userId} className="mt-5 h-64" /> : null}
      </div>
    </main>
  );
}
