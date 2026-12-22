// Core types for the Exploding Kittens game engine.
// This module is pure data: no imports, no side effects.

export type CardType =
  | "EXPLODING_KITTEN"
  | "DEFUSE"
  | "SKIP"
  | "ATTACK"
  | "SHUFFLE"
  | "SEE_THE_FUTURE"
  | "FAVOR"
  | "NOPE"
  | "CAT_COOL"
  | "CAT_HUNGRY"
  | "CAT_SLEEPY"
  | "CAT_ALIEN"
  | "CAT_PIRATE"
  | "CAT_WIZARD";

export const CAT_CARD_TYPES: CardType[] = [
  "CAT_COOL",
  "CAT_HUNGRY",
  "CAT_SLEEPY",
  "CAT_ALIEN",
  "CAT_PIRATE",
  "CAT_WIZARD",
];

export interface Card {
  /** Unique id within a game (stable across serialization). */
  id: string;
  type: CardType;
}

export type BotDifficulty = "EASY" | "NORMAL" | "HARD";

export interface PlayerState {
  id: string;
  name: string;
  seat: number;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  alive: boolean;
  connected: boolean;
}

export interface HouseRules {
  /** Cards dealt per player, not counting the guaranteed Defuse. */
  startingHandSize: number;
  /** Defuse cards each player starts with. */
  defusesPerPlayer: number;
  /** Total Defuse cards in the game before dealing. */
  totalDefuses: number;
  /** When true, Attacks accumulate (2,4,6...). When false, next player always takes exactly 2. */
  attackStacks: boolean;
  /** Allow a Nope to be played on another Nope. */
  allowNopeChains: boolean;
}

export interface GameSettings {
  minPlayers: number;
  maxPlayers: number;
  turnTimerSeconds: 30 | 45 | 60;
  allowSpectators: boolean;
  /** Reserved for future card sets. Empty = base game. */
  expansions: string[];
  houseRules: HouseRules;
}

/**
 * Lobby + resolution status. Mirrors the documented state machine.
 * IN_PROGRESS = it is a player's turn and they may play cards or draw.
 */
export type GameStatus =
  | "WAITING"
  | "READY"
  | "IN_PROGRESS"
  | "AWAITING_DEFUSE"
  | "AWAITING_KITTEN_PLACEMENT"
  | "AWAITING_FAVOR_RESPONSE"
  | "AWAITING_NOPE_RESPONSE"
  | "FINISHED"
  | "CANCELLED";

/** The effect that will happen if an action is not Noped. */
export type PendingEffect =
  | { kind: "ATTACK" }
  | { kind: "SKIP" }
  | { kind: "SHUFFLE" }
  | { kind: "SEE_THE_FUTURE" }
  | { kind: "FAVOR"; targetId: string }
  | { kind: "COMBO_PAIR"; targetId: string }
  | { kind: "COMBO_TRIPLE"; targetId: string; requestedType: CardType }
  | { kind: "COMBO_FIVE"; requestedType: CardType };

export interface NopePending {
  /** The effect awaiting resolution. */
  effect: PendingEffect;
  /** Who originated the underlying action. */
  originatorId: string;
  /** Cards already moved to the discard pile for this action (restored? no — discards stay). */
  discardedCardIds: string[];
  /** Number of Nopes played so far. Odd = currently cancelled. */
  nopeCount: number;
  /** The player who performed the most recent action/nope (cannot respond again until another does). */
  lastActorId: string;
  /** Alive players (ids) who have passed in the current response window. */
  passed: string[];
}

export interface DefusePending {
  playerId: string;
  kitten: Card;
}

export interface FavorPending {
  /** Player who played Favor (receives a card). */
  requesterId: string;
  /** Player who must give a card. */
  targetId: string;
}

export interface PrivateReveal {
  type: "SEE_THE_FUTURE";
  cards: CardType[];
  version: number;
}

export interface GameEvent {
  type: string;
  /** Public, non-secret payload safe to broadcast to everyone. */
  payload: Record<string, unknown>;
  at: number;
}

export interface GameState {
  id: string;
  status: GameStatus;
  settings: GameSettings;
  players: PlayerState[];

  /** Private: each player's hand. Never send another player's hand to a client. */
  hands: Record<string, Card[]>;
  /** Private: draw pile. deck[0] is the TOP (next card drawn). Never expose order. */
  deck: Card[];
  /** Public: discard pile. Last element is the visible top. */
  discard: Card[];

  currentPlayerId: string | null;
  /** Remaining turns the current player must take before control passes (Attack handling). */
  turnsRemaining: number;
  turnNumber: number;

  stateVersion: number;
  winnerId: string | null;

  /** Deterministic PRNG state. Serializable; advanced by every shuffle/deal. */
  rng: number;

  pendingNope: NopePending | null;
  pendingDefuse: DefusePending | null;
  pendingFavor: FavorPending | null;

  /** Private reveals keyed by player id (e.g. See the Future). Sanitized per viewer. */
  privateReveals: Record<string, PrivateReveal>;

  /** Public event log (bounded). */
  log: GameEvent[];

  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  state: GameState;
  events: GameEvent[];
}

/** All engine actions, as a discriminated union. */
export type GameAction =
  | { type: "START_GAME" }
  | { type: "PLAY_CARD"; cardType: CardType; targetId?: string }
  | {
      type: "PLAY_COMBO";
      cardIds: string[];
      targetId?: string;
      requestedType?: CardType;
    }
  | { type: "DRAW_CARD" }
  | { type: "PLAY_NOPE" }
  | { type: "PASS_NOPE" }
  | { type: "DEFUSE"; use: boolean }
  | { type: "PLACE_KITTEN"; position: number }
  | { type: "FAVOR_RESPOND"; cardId: string }
  | { type: "SET_CONNECTED"; playerId: string; connected: boolean }
  | { type: "ELIMINATE"; playerId: string };
