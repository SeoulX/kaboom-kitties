// Server-side realtime broadcast via Supabase's HTTP broadcast endpoint.
//
// We only ever broadcast a NON-SECRET "state_changed" ping. Clients react by
// refetching their own sanitized state from an authenticated route, so no
// private game data ever travels over a channel others could join.
import { SUPABASE_URL, requireServiceRoleKey } from "@/lib/supabase/env";

export function gameChannel(gameId: string): string {
  return `game:${gameId}`;
}
export function roomChannel(roomId: string): string {
  return `room:${roomId}`;
}

type BroadcastMessage = { topic: string; event: string; payload: Record<string, unknown> };

async function send(messages: BroadcastMessage[]): Promise<void> {
  const key = requireServiceRoleKey();
  try {
    await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ messages }),
    });
  } catch {
    // Realtime is best-effort; clients also poll on reconnect. Never throw.
  }
}

/** Tell everyone watching a game that a new authoritative version exists. */
export async function broadcastGameChanged(gameId: string, version: number): Promise<void> {
  await send([{ topic: gameChannel(gameId), event: "state_changed", payload: { gameId, version } }]);
}

/** Tell everyone in a room lobby that its roster/config changed. */
export async function broadcastRoomChanged(roomId: string): Promise<void> {
  await send([{ topic: roomChannel(roomId), event: "room_changed", payload: { roomId } }]);
}
