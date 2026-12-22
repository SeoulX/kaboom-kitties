"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Send, MessageCircle } from "lucide-react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useAudio } from "@/lib/client/AudioProvider";

interface Msg {
  id: string;
  username: string;
  body: string;
  at: number;
}

/**
 * Room-scoped chat. History is loaded + persisted via chat_messages (RLS: room
 * members only). Live delivery uses a client-to-client broadcast channel, so no
 * database replication setup is required. Senders don't receive their own
 * broadcast (self defaults off), so optimistic local echo doesn't duplicate.
 */
export function ChatPanel({
  roomId,
  userId,
  className = "",
}: {
  roomId: string | null;
  userId: string | null;
  className?: string;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [username, setUsername] = useState("Player");
  const channelRef = useRef<RealtimeChannel | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const { playSfx } = useAudio();
  const playSfxRef = useRef(playSfx);
  playSfxRef.current = playSfx;

  useEffect(() => {
    if (!roomId || !userId) return;
    const supabase = getBrowserSupabase();
    let active = true;
    (async () => {
      const { data: prof } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", userId)
        .maybeSingle();
      if (active && prof?.username) setUsername(prof.username as string);
      const { data: hist } = await supabase
        .from("chat_messages")
        .select("id, username, body, created_at")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true })
        .limit(50);
      if (active && hist) {
        const rows = hist as Array<{ id: number; username: string; body: string; created_at: string }>;
        setMsgs(
          rows.map((h) => ({
            id: String(h.id),
            username: h.username,
            body: h.body,
            at: new Date(h.created_at).getTime(),
          })),
        );
      }
    })();

    const channel = supabase
      .channel(`chat:${roomId}`)
      .on("broadcast", { event: "msg" }, (p: { payload: Msg }) => {
        const m = p.payload;
        playSfxRef.current("chat");
        setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      })
      .subscribe();
    channelRef.current = channel;

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [roomId, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim().slice(0, 500);
    if (!body || !userId || !roomId) return;
    setText("");
    const msg: Msg = { id: crypto.randomUUID(), username, body, at: Date.now() };
    setMsgs((prev) => [...prev, msg]);
    void channelRef.current?.send({ type: "broadcast", event: "msg", payload: msg });
    const supabase = getBrowserSupabase();
    await supabase.from("chat_messages").insert({ room_id: roomId, user_id: userId, username, body });
  }

  return (
    <div className={`flex flex-col rounded-2xl border-[3px] border-ink bg-ivory ${className}`}>
      <div className="flex items-center gap-2 border-b-[3px] border-ink px-3 py-2 font-display font-bold">
        <MessageCircle className="h-4 w-4 text-ekpurple" /> Chat
      </div>
      <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2 text-sm">
        {msgs.length === 0 ? (
          <p className="text-muted">Say hi 👋</p>
        ) : (
          msgs.map((m) => (
            <p key={m.id} className="break-words">
              <span className="font-bold text-ekpurple">{m.username}:</span>{" "}
              <span className="text-ink">{m.body}</span>
            </p>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t-[3px] border-ink p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message…"
          maxLength={500}
          className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-surface px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ekyellow/50"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="rounded-xl border-2 border-ink bg-ekyellow px-3 py-1.5 font-bold disabled:opacity-50"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
