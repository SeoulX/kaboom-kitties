// Game creation and initial setup (dealing, inserting kittens).
import { Card, GameSettings, GameState, HouseRules, PlayerState } from "./types";
import { buildActionCards, makeCards } from "./deck";
import { shuffle } from "./rng";
import { event } from "./helpers";

export function defaultHouseRules(): HouseRules {
  return {
    startingHandSize: 7,
    defusesPerPlayer: 1,
    totalDefuses: 6,
    attackStacks: true,
    allowNopeChains: true,
  };
}

/**
 * Extra Defuse cards returned to the draw pile after each player is given one.
 * Per the design doc: 2 players -> 2, 3 -> 2, 4 -> 2, 5 -> 1. Any remaining
 * Defuses are excluded from the game.
 */
export function additionalDefuses(playerCount: number): number {
  return playerCount >= 5 ? 1 : 2;
}

export function defaultSettings(partial?: Partial<GameSettings>): GameSettings {
  const base: GameSettings = {
    minPlayers: 2,
    maxPlayers: 5,
    turnTimerSeconds: 45,
    allowSpectators: false,
    expansions: [],
    houseRules: defaultHouseRules(),
  };
  return {
    ...base,
    ...partial,
    houseRules: { ...base.houseRules, ...partial?.houseRules },
  };
}

export interface CreateGameInput {
  id: string;
  players: Array<Pick<PlayerState, "id" | "name" | "isBot" | "botDifficulty">>;
  settings?: Partial<GameSettings>;
  seed: number;
}

/** Create a lobby-stage game (status WAITING / READY), no cards dealt yet. */
export function createGame(input: CreateGameInput): GameState {
  const settings = defaultSettings(input.settings);
  const players: PlayerState[] = input.players.map((p, i) => ({
    id: p.id,
    name: p.name,
    seat: i,
    isBot: p.isBot,
    botDifficulty: p.botDifficulty,
    alive: true,
    connected: true,
  }));
  const hands: Record<string, Card[]> = {};
  players.forEach((p) => (hands[p.id] = []));

  const enough = players.length >= settings.minPlayers;
  return {
    id: input.id,
    status: enough ? "READY" : "WAITING",
    settings,
    players,
    hands,
    deck: [],
    discard: [],
    currentPlayerId: null,
    turnsRemaining: 1,
    turnNumber: 0,
    stateVersion: 1,
    winnerId: null,
    rng: input.seed,
    pendingNope: null,
    pendingDefuse: null,
    pendingFavor: null,
    privateReveals: {},
    log: [event("GAME_CREATED", { players: players.map((p) => p.id) })],
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
  };
}

/**
 * Deal hands, give defuses, insert kittens, and begin play.
 * Mutates and returns the given state (callers pass a clone).
 */
export function dealAndStart(state: GameState): void {
  const { settings, players } = state;
  const hr = settings.houseRules;
  const n = players.length;

  // 1. Build and shuffle the action cards.
  let deck = buildActionCards();
  [deck, state.rng] = shuffle(deck, state.rng);

  // 2. Deal starting hands.
  players.forEach((p) => {
    state.hands[p.id] = [];
    for (let i = 0; i < hr.startingHandSize; i++) {
      const c = deck.shift();
      if (c) state.hands[p.id].push(c);
    }
  });

  // 3. Create the full defuse pool, give each player their share, deck gets the rest.
  const defusePool = makeCards("DEFUSE", hr.totalDefuses);
  let dIdx = 0;
  players.forEach((p) => {
    for (let i = 0; i < hr.defusesPerPlayer; i++) {
      if (dIdx < defusePool.length) state.hands[p.id].push(defusePool[dIdx++]);
    }
  });
  // Only a fixed number of extra Defuses re-enter the deck; the rest are excluded.
  const returnedDefuses = defusePool.slice(dIdx, dIdx + additionalDefuses(n));

  // 4. Add returned defuses and (players - 1) exploding kittens, then shuffle the pile.
  const kittens = makeCards("EXPLODING_KITTEN", n - 1);
  deck = deck.concat(returnedDefuses, kittens);
  [deck, state.rng] = shuffle(deck, state.rng);
  state.deck = deck;

  // 5. Begin play with the player in seat 0.
  const first = [...players].sort((a, b) => a.seat - b.seat)[0];
  state.currentPlayerId = first.id;
  state.turnsRemaining = 1;
  state.turnNumber = 1;
  state.status = "IN_PROGRESS";
  state.startedAt = Date.now();
  state.stateVersion += 1;
  state.log.push(event("GAME_STARTED", { firstPlayer: first.id, deckSize: deck.length }));
}
