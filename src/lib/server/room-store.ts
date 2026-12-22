// Server-only room lifecycle: create, join, ready, leave. Service-role writes so
// seat assignment and capacity checks are authoritative.
import { getServiceClient } from "@/lib/supabase/server";
import type { BotDifficulty } from "@/lib/game-engine";
import { broadcastRoomChanged } from "./broadcast";
import { NotFoundError, ForbiddenError, RuleRejectedError } from "./game-store";

export interface RoomBot {
  id: string;
  name: string;
  difficulty: BotDifficulty;
}
const BOT_NAMES = ["Mittens", "Boots", "Pumpkin", "Shadow", "Biscuit", "Noodle", "Pickles", "Waffles"];

function botsOf(settings: unknown): RoomBot[] {
  const s = settings as { bots?: unknown } | null;
  return Array.isArray(s?.bots) ? (s!.bots as RoomBot[]) : [];
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous chars
function makeCode(len = 6): string {
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export interface CreateRoomInput {
  isPublic?: boolean;
  maxPlayers?: number;
}

export async function createRoom(
  userId: string,
  input: CreateRoomInput = {},
): Promise<{ roomId: string; code: string }> {
  const svc = getServiceClient();
  const maxPlayers = Math.min(5, Math.max(2, input.maxPlayers ?? 5));

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeCode();
    const { data, error } = await svc
      .from("rooms")
      .insert({
        code,
        host_id: userId,
        status: "WAITING",
        is_public: input.isPublic ?? false,
        max_players: maxPlayers,
        settings: {},
      })
      .select("id, code")
      .maybeSingle();
    if (error) {
      if (error.code === "23505") continue; // code collision -> retry
      throw error;
    }
    if (!data) throw new Error("ROOM_CREATE_FAILED");
    await svc
      .from("room_players")
      .insert({ room_id: data.id, user_id: userId, seat: 0, is_ready: true });
    await broadcastRoomChanged(data.id as string);
    return { roomId: data.id as string, code: data.code as string };
  }
  throw new Error("ROOM_CODE_EXHAUSTED");
}

export async function joinRoom(userId: string, code: string): Promise<{ roomId: string }> {
  const svc = getServiceClient();
  const { data: room, error } = await svc
    .from("rooms")
    .select("id")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (error) throw error;
  if (!room) throw new NotFoundError("ROOM_NOT_FOUND");
  return joinRoomById(userId, room.id as string);
}

async function joinRoomById(userId: string, roomId: string): Promise<{ roomId: string }> {
  const svc = getServiceClient();
  const { data: room } = await svc
    .from("rooms")
    .select("id, status, max_players, game_id, settings")
    .eq("id", roomId)
    .maybeSingle();
  if (!room) throw new NotFoundError("ROOM_NOT_FOUND");
  if (room.game_id || room.status === "IN_PROGRESS") throw new RuleRejectedError("GAME_ALREADY_STARTED");

  // Already a member? Idempotent.
  const { data: existing } = await svc
    .from("room_players")
    .select("user_id")
    .eq("room_id", room.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return { roomId: room.id as string };

  const botCount = botsOf(room.settings).length;

  for (let attempt = 0; attempt < 6; attempt++) {
    const { data: members } = await svc
      .from("room_players")
      .select("seat")
      .eq("room_id", room.id)
      .order("seat", { ascending: true });
    const taken = new Set((members ?? []).map((m) => m.seat as number));
    if (taken.size + botCount >= (room.max_players ?? 5)) throw new RuleRejectedError("ROOM_FULL");
    let seat = 0;
    while (taken.has(seat)) seat++;

    const { error: insErr } = await svc
      .from("room_players")
      .insert({ room_id: room.id, user_id: userId, seat, is_ready: false });
    if (insErr) {
      if (insErr.code === "23505") continue; // seat race -> recompute
      throw insErr;
    }
    const ready = taken.size + 1 + botCount >= 2;
    await svc.from("rooms").update({ status: ready ? "READY" : "WAITING" }).eq("id", room.id);
    await broadcastRoomChanged(room.id as string);
    return { roomId: room.id as string };
  }
  throw new RuleRejectedError("JOIN_FAILED");
}

/** Join an open public room, or create one if none has space. */
export async function quickMatch(userId: string): Promise<{ roomId: string; created: boolean }> {
  const svc = getServiceClient();
  const { data: rooms } = await svc
    .from("rooms")
    .select("id, max_players, settings")
    .in("status", ["WAITING", "READY"])
    .eq("is_public", true)
    .is("game_id", null)
    .order("created_at", { ascending: true })
    .limit(20);

  for (const room of rooms ?? []) {
    const { count } = await svc
      .from("room_players")
      .select("*", { count: "exact", head: true })
      .eq("room_id", room.id);
    const occupied = (count ?? 0) + botsOf(room.settings).length;
    if (occupied < (room.max_players ?? 5)) {
      try {
        const { roomId } = await joinRoomById(userId, room.id as string);
        return { roomId, created: false };
      } catch {
        continue; // raced to full; try the next room
      }
    }
  }

  const { roomId } = await createRoom(userId, { isPublic: true, maxPlayers: 5 });
  return { roomId, created: true };
}

export async function setReady(userId: string, roomId: string, ready: boolean): Promise<void> {
  const svc = getServiceClient();
  const { data, error } = await svc
    .from("room_players")
    .update({ is_ready: ready })
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .select("user_id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ForbiddenError("NOT_IN_ROOM");
  await broadcastRoomChanged(roomId);
}

export async function leaveRoom(userId: string, roomId: string): Promise<void> {
  const svc = getServiceClient();
  const { data: room } = await svc.from("rooms").select("host_id, game_id").eq("id", roomId).maybeSingle();
  if (!room) return;
  await svc.from("room_players").delete().eq("room_id", roomId).eq("user_id", userId);

  const { data: remaining } = await svc
    .from("room_players")
    .select("user_id, seat")
    .eq("room_id", roomId)
    .order("seat", { ascending: true });
  const members = remaining ?? [];

  if (members.length === 0) {
    await svc.from("rooms").update({ status: "CANCELLED" }).eq("id", roomId);
  } else if (room.host_id === userId) {
    // Reassign host to the lowest remaining seat.
    await svc.from("rooms").update({ host_id: members[0].user_id }).eq("id", roomId);
  }
  await broadcastRoomChanged(roomId);
}

async function requireHostOpenRoom(userId: string, roomId: string) {
  const svc = getServiceClient();
  const { data: room } = await svc
    .from("rooms")
    .select("host_id, max_players, settings, game_id")
    .eq("id", roomId)
    .maybeSingle();
  if (!room) throw new NotFoundError("ROOM_NOT_FOUND");
  if (room.host_id !== userId) throw new ForbiddenError("NOT_HOST");
  if (room.game_id) throw new RuleRejectedError("GAME_ALREADY_STARTED");
  return { svc, room };
}

export async function addBot(userId: string, roomId: string, difficulty: BotDifficulty = "NORMAL"): Promise<void> {
  const { svc, room } = await requireHostOpenRoom(userId, roomId);
  const { count: humans } = await svc
    .from("room_players")
    .select("*", { count: "exact", head: true })
    .eq("room_id", roomId);
  const settings = (room.settings ?? {}) as Record<string, unknown>;
  const bots = botsOf(settings);
  if ((humans ?? 0) + bots.length >= (room.max_players ?? 5)) throw new RuleRejectedError("ROOM_FULL");
  const used = new Set(bots.map((b) => b.name));
  const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${bots.length + 1}`;
  bots.push({ id: `bot:${crypto.randomUUID()}`, name, difficulty });
  const ready = (humans ?? 0) + bots.length >= 2;
  await svc
    .from("rooms")
    .update({ settings: { ...settings, bots }, status: ready ? "READY" : "WAITING" })
    .eq("id", roomId);
  await broadcastRoomChanged(roomId);
}

export async function removeBot(userId: string, roomId: string, botId: string): Promise<void> {
  const { svc, room } = await requireHostOpenRoom(userId, roomId);
  const settings = (room.settings ?? {}) as Record<string, unknown>;
  const bots = botsOf(settings).filter((b) => b.id !== botId);
  await svc.from("rooms").update({ settings: { ...settings, bots } }).eq("id", roomId);
  await broadcastRoomChanged(roomId);
}
