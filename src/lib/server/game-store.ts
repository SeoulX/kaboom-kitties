// Authoritative, server-only game orchestration.
//
// All game mutations funnel through here. The engine decides outcomes; this
// module loads the private state, applies the action, drives any bots, persists
// atomically (optimistic concurrency on state_version), records public events +
// a recovery snapshot, updates stats, and broadcasts a realtime ping.
import {
  GameState,
  GameAction,
  GameEvent,
  GameSettings,
  BotDifficulty,
  createGame,
  applyAction,
  sanitizeFor,
  whoMustAct,
  availableCombos,
  chooseBotAction,
  getPlayer,
  secureSeed,
} from "@/lib/game-engine";
import { getServiceClient } from "@/lib/supabase/server";
import { broadcastGameChanged, broadcastRoomChanged } from "./broadcast";

export class NotFoundError extends Error {}
export class ForbiddenError extends Error {}
export class RuleRejectedError extends Error {}
export class ConcurrencyError extends Error {}

interface GameRow {
  id: string;
  room_id: string;
  state: GameState;
  state_version: number;
  status: string;
}

async function loadGameRow(gameId: string): Promise<GameRow> {
  const svc = getServiceClient();
  const { data, error } = await svc
    .from("games")
    .select("id, room_id, state, state_version, status")
    .eq("id", gameId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new NotFoundError("GAME_NOT_FOUND");
  return data as unknown as GameRow;
}

/** Apply bot moves until it's a human's turn/response or the game ends. */
function driveBots(start: GameState): { state: GameState; events: GameEvent[] } {
  let state = start;
  const events: GameEvent[] = [];
  for (let guard = 0; guard < 1000; guard++) {
    if (state.status === "FINISHED" || state.status === "CANCELLED") break;
    const botId = whoMustAct(state).find((id) => getPlayer(state, id)?.isBot);
    if (!botId) break;
    const action = chooseBotAction(state, botId);
    if (!action) break;
    const res = applyAction(state, botId, action);
    if (!res.ok) break; // defensive: never loop forever on an unexpected rejection
    state = res.state;
    events.push(...res.events);
  }
  return { state, events };
}

async function syncPlayers(gameId: string, state: GameState): Promise<void> {
  const svc = getServiceClient();
  const rows = state.players.map((p) => ({
    game_id: gameId,
    player_id: p.id,
    seat: p.seat,
    is_bot: p.isBot,
    status: !p.alive ? "ELIMINATED" : p.connected ? "ACTIVE" : "DISCONNECTED",
  }));
  await svc.from("game_players").upsert(rows, { onConflict: "game_id,player_id" });
}

async function finalizeGame(roomId: string, state: GameState): Promise<void> {
  const svc = getServiceClient();
  await svc.from("rooms").update({ status: "FINISHED" }).eq("id", roomId);
  const humans = state.players.filter((p) => !p.isBot);
  for (const p of humans) {
    const won = state.winnerId === p.id;
    const { data: st } = await svc
      .from("player_statistics")
      .select("games_played, wins, losses")
      .eq("user_id", p.id)
      .maybeSingle();
    if (!st) continue;
    await svc
      .from("player_statistics")
      .update({
        games_played: st.games_played + 1,
        wins: st.wins + (won ? 1 : 0),
        losses: st.losses + (won ? 0 : 1),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", p.id);
  }
}

async function persistTransition(
  row: GameRow,
  newState: GameState,
  newEvents: GameEvent[],
): Promise<number> {
  const svc = getServiceClient();
  const newVersion = row.state_version + 1;

  // Optimistic concurrency: only succeed if nobody else advanced the version.
  // This single write is the one the client's next read depends on, so it must
  // land first; everything after it is independent and runs in parallel.
  const { data, error } = await svc
    .from("games")
    .update({
      state: newState,
      status: newState.status,
      state_version: newVersion,
      winner_id: newState.winnerId,
    })
    .eq("id", row.id)
    .eq("state_version", row.state_version)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ConcurrencyError("VERSION_CONFLICT");

  // Secondary writes + the realtime ping, fired together instead of in series.
  // Event seq is derived from the (strictly increasing) version, so no extra
  // "max seq" round-trip is needed and it stays globally ordered.
  const tasks: PromiseLike<unknown>[] = [
    svc.from("game_snapshots").insert({ game_id: row.id, version: newVersion, state: newState }),
    syncPlayers(row.id, newState),
    broadcastGameChanged(row.id, newVersion),
  ];
  if (newEvents.length) {
    tasks.push(
      svc.from("game_events").insert(
        newEvents.map((e, i) => ({
          game_id: row.id,
          seq: newVersion * 10000 + i,
          type: e.type,
          payload: e.payload,
        })),
      ),
    );
  }
  if (newState.status === "FINISHED" && row.status !== "FINISHED") {
    tasks.push(finalizeGame(row.room_id, newState));
  }
  await Promise.all(tasks);
  return newVersion;
}

/** Start a game for a room. Host-only. Returns the new game id. */
export async function startGame(roomId: string, hostUserId: string): Promise<string> {
  const svc = getServiceClient();
  const { data: room, error } = await svc.from("rooms").select("*").eq("id", roomId).maybeSingle();
  if (error) throw error;
  if (!room) throw new NotFoundError("ROOM_NOT_FOUND");
  if (room.host_id !== hostUserId) throw new ForbiddenError("NOT_HOST");
  if (room.game_id) throw new RuleRejectedError("GAME_ALREADY_STARTED");

  const { data: rps } = await svc
    .from("room_players")
    .select("user_id, seat")
    .eq("room_id", roomId)
    .order("seat", { ascending: true });
  const members = rps ?? [];

  const rawSettings = (room.settings ?? {}) as Record<string, unknown>;
  const bots = (Array.isArray(rawSettings.bots) ? rawSettings.bots : []) as Array<{
    id: string;
    name: string;
    difficulty?: BotDifficulty;
  }>;

  const total = members.length + bots.length;
  if (total < 2) throw new RuleRejectedError("NOT_ENOUGH_PLAYERS");
  if (total > (room.max_players ?? 5)) throw new RuleRejectedError("TOO_MANY_PLAYERS");

  const ids = members.map((m) => m.user_id as string);
  const { data: profs } = await svc.from("profiles").select("id, username").in("id", ids);
  const nameOf = new Map((profs ?? []).map((p) => [p.id as string, p.username as string]));

  const enginePlayers = [
    ...members.map((m) => ({
      id: m.user_id as string,
      name: nameOf.get(m.user_id as string) ?? "Player",
      isBot: false,
    })),
    ...bots.map((b) => ({
      id: b.id,
      name: b.name,
      isBot: true,
      botDifficulty: b.difficulty ?? ("NORMAL" as BotDifficulty),
    })),
  ];

  // `bots` is our own room metadata, not an engine GameSettings field.
  const { bots: _ignoredBots, ...gameSettings } = rawSettings;
  void _ignoredBots;
  const settings = gameSettings as Partial<GameSettings>;
  const gameId = crypto.randomUUID();
  const game = createGame({ id: gameId, players: enginePlayers, settings, seed: secureSeed() });
  const res = applyAction(game, hostUserId, { type: "START_GAME" });
  if (!res.ok) throw new RuleRejectedError(res.error ?? "START_FAILED");

  let state = res.state;
  const events = [...res.events];
  const driven = driveBots(state);
  state = driven.state;
  events.push(...driven.events);

  const { error: gErr } = await svc.from("games").insert({
    id: gameId,
    room_id: roomId,
    status: state.status,
    state,
    state_version: 1,
    winner_id: state.winnerId,
  });
  if (gErr) throw gErr;

  // The rest only need the game row to exist, so run them together.
  const tasks: PromiseLike<unknown>[] = [
    svc.from("game_players").insert(
      state.players.map((p) => ({
        game_id: gameId,
        player_id: p.id,
        user_id: p.isBot ? null : p.id,
        seat: p.seat,
        is_bot: p.isBot,
        status: "ACTIVE",
      })),
    ),
    svc.from("game_snapshots").insert({ game_id: gameId, version: 1, state }),
    svc.from("rooms").update({ game_id: gameId, status: "IN_PROGRESS" }).eq("id", roomId),
    broadcastRoomChanged(roomId),
    broadcastGameChanged(gameId, 1),
  ];
  if (events.length) {
    tasks.push(
      svc
        .from("game_events")
        .insert(events.map((e, i) => ({ game_id: gameId, seq: i, type: e.type, payload: e.payload }))),
    );
  }
  await Promise.all(tasks);
  return gameId;
}

/** Apply a player's action authoritatively. Retries on version conflicts. */
export async function applyPlayerAction(
  gameId: string,
  userId: string,
  action: GameAction,
): Promise<{ version: number }> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = await loadGameRow(gameId);
    if (!getPlayer(row.state, userId)) throw new ForbiddenError("NOT_IN_GAME");

    const res = applyAction(row.state, userId, action);
    if (!res.ok) throw new RuleRejectedError(res.error ?? "ILLEGAL_ACTION");

    let newState = res.state;
    const events = [...res.events];
    const driven = driveBots(newState);
    newState = driven.state;
    events.push(...driven.events);

    try {
      const version = await persistTransition(row, newState, events);
      return { version };
    } catch (e) {
      if (e instanceof ConcurrencyError) continue; // reload and retry
      throw e;
    }
  }
  throw new ConcurrencyError("VERSION_CONFLICT");
}

/** The caller's sanitized view of a game (never leaks hidden info). */
export async function getSanitizedState(gameId: string, userId: string) {
  const row = await loadGameRow(gameId);
  if (!getPlayer(row.state, userId)) throw new ForbiddenError("NOT_IN_GAME");
  return {
    version: row.state_version,
    you: userId,
    roomId: row.room_id,
    view: sanitizeFor(row.state, userId),
    mustAct: whoMustAct(row.state),
    combos: availableCombos(row.state, userId),
  };
}
