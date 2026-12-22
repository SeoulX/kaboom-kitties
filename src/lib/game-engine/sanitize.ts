// Produce a per-viewer view of the game that never leaks hidden information:
// other players' hands, deck order, or another player's See the Future reveal.
import { Card, CardType, GameEvent, GameStatus, GameState } from "./types";
import { handOf } from "./helpers";

export interface PublicPlayer {
  id: string;
  name: string;
  seat: number;
  isBot: boolean;
  alive: boolean;
  connected: boolean;
  handCount: number;
}

export interface SanitizedPending {
  nope?: { originatorId: string; effectKind: string; nopeCount: number };
  defuse?: { playerId: string };
  kittenPlacement?: { playerId: string };
  favor?: { requesterId: string; targetId: string };
}

export interface SanitizedState {
  id: string;
  status: GameStatus;
  players: PublicPlayer[];
  deckCount: number;
  discard: Card[];
  discardTop: Card | null;
  currentPlayerId: string | null;
  turnsRemaining: number;
  turnNumber: number;
  stateVersion: number;
  winnerId: string | null;
  pending: SanitizedPending;
  /** The viewer's own private data. */
  you: { id: string; hand: Card[]; seeFuture?: CardType[] };
  /** Recent public events (bounded). */
  log: GameEvent[];
}

const AWAITING_PLACEMENT: GameStatus = "AWAITING_KITTEN_PLACEMENT";

export function sanitizeFor(state: GameState, viewerId: string): SanitizedState {
  const players: PublicPlayer[] = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    seat: p.seat,
    isBot: p.isBot,
    alive: p.alive,
    connected: p.connected,
    handCount: handOf(state, p.id).length,
  }));

  const pending: SanitizedPending = {};
  if (state.pendingNope) {
    pending.nope = {
      originatorId: state.pendingNope.originatorId,
      effectKind: state.pendingNope.effect.kind,
      nopeCount: state.pendingNope.nopeCount,
    };
  }
  if (state.pendingDefuse) {
    const key = state.status === AWAITING_PLACEMENT ? "kittenPlacement" : "defuse";
    pending[key] = { playerId: state.pendingDefuse.playerId };
  }
  if (state.pendingFavor) {
    pending.favor = { requesterId: state.pendingFavor.requesterId, targetId: state.pendingFavor.targetId };
  }

  const reveal = state.privateReveals[viewerId];
  return {
    id: state.id,
    status: state.status,
    players,
    deckCount: state.deck.length,
    discard: state.discard.slice(),
    discardTop: state.discard[state.discard.length - 1] ?? null,
    currentPlayerId: state.currentPlayerId,
    turnsRemaining: state.turnsRemaining,
    turnNumber: state.turnNumber,
    stateVersion: state.stateVersion,
    winnerId: state.winnerId,
    pending,
    you: {
      id: viewerId,
      hand: handOf(state, viewerId).slice(),
      seeFuture: reveal?.type === "SEE_THE_FUTURE" ? reveal.cards.slice() : undefined,
    },
    log: state.log.slice(-40),
  };
}
