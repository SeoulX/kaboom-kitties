"use client";

// Typed fetch wrappers for the authoritative API. The client never decides
// outcomes; it submits intent and reads back sanitized state.
import type { SanitizedState } from "@/lib/game-engine";
import type { ClientAction } from "@/lib/server/action-schema";

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP_${res.status}`);
  return json as T;
}

export interface GameStateResponse {
  version: number;
  you: string;
  roomId: string;
  view: SanitizedState;
  mustAct: string[];
  combos: { pairs: string[]; triples: string[]; hasFiveDifferent: boolean };
}

export type BotDifficulty = "EASY" | "NORMAL" | "HARD";

async function del<T>(url: string): Promise<T> {
  const res = await fetch(url, { method: "DELETE" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP_${res.status}`);
  return json as T;
}

export const api = {
  createRoom: (input?: { isPublic?: boolean; maxPlayers?: number }) =>
    post<{ roomId: string; code: string }>("/api/rooms", input),
  joinRoom: (code: string) => post<{ roomId: string }>("/api/rooms/join", { code }),
  quickMatch: () => post<{ roomId: string; created: boolean }>("/api/rooms/quick-match"),
  addBot: (roomId: string, difficulty: BotDifficulty = "NORMAL") =>
    post<{ ok: true }>(`/api/rooms/${roomId}/bots`, { difficulty }),
  removeBot: (roomId: string, botId: string) =>
    del<{ ok: true }>(`/api/rooms/${roomId}/bots?botId=${encodeURIComponent(botId)}`),
  setReady: (roomId: string, ready: boolean) =>
    post<{ ok: true }>(`/api/rooms/${roomId}/ready`, { ready }),
  leaveRoom: (roomId: string) => post<{ ok: true }>(`/api/rooms/${roomId}/leave`),
  startGame: (roomId: string) => post<{ gameId: string }>(`/api/rooms/${roomId}/start`),
  sendAction: (gameId: string, action: ClientAction) =>
    post<{ ok: true; version: number; state: GameStateResponse }>(
      `/api/games/${gameId}/action`,
      action,
    ),
  fetchState: async (gameId: string): Promise<GameStateResponse> => {
    const res = await fetch(`/api/games/${gameId}/state`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error ?? `HTTP_${res.status}`);
    return json as GameStateResponse;
  },
};
