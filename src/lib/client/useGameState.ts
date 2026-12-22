"use client";

// Subscribes to a game's realtime channel and refetches the caller's sanitized
// state whenever the server broadcasts a "state_changed" ping. The ping carries
// no private data; the authenticated /state route enforces what each viewer sees.
import { useCallback, useEffect, useState } from "react";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { api, GameStateResponse } from "./api";

export function useGameState(gameId: string | null) {
  const [data, setData] = useState<GameStateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Apply a state the caller already has (e.g. the action response), so a move
  // renders immediately without a second round-trip. Ignores stale versions.
  const applyState = useCallback((next: GameStateResponse) => {
    setData((prev) => (prev && prev.version > next.version ? prev : next));
  }, []);

  const refetch = useCallback(async () => {
    if (!gameId) return;
    setLoading(true);
    try {
      setData(await api.fetchState(gameId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    if (!gameId) return;
    void refetch();
    const supabase = getBrowserSupabase();
    const channel = supabase
      .channel(`game:${gameId}`)
      .on("broadcast", { event: "state_changed" }, () => void refetch())
      .subscribe();

    // Re-sync on reconnect: when the tab regains focus or comes back online,
    // a broadcast may have been missed, so refetch the authoritative state.
    const resync = () => {
      if (document.visibilityState === "visible") void refetch();
    };
    window.addEventListener("focus", resync);
    window.addEventListener("online", resync);
    document.addEventListener("visibilitychange", resync);

    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", resync);
      window.removeEventListener("online", resync);
      document.removeEventListener("visibilitychange", resync);
    };
  }, [gameId, refetch]);

  return { data, error, loading, refetch, applyState };
}
