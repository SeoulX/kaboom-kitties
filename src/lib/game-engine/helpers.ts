// Small shared helpers for the engine. No persistence, no transport.
import { Card, CardType, GameEvent, GameState, PlayerState } from "./types";

export function clone(state: GameState): GameState {
  return structuredClone(state);
}

let eventCounter = 0;
export function event(type: string, payload: Record<string, unknown> = {}): GameEvent {
  return { type, payload, at: ++eventCounter };
}

export function getPlayer(state: GameState, id: string): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

export function alivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => p.alive);
}

export function isCurrent(state: GameState, id: string): boolean {
  return state.currentPlayerId === id;
}

export function handOf(state: GameState, id: string): Card[] {
  return state.hands[id] ?? [];
}

export function countInHand(state: GameState, id: string, type: CardType): number {
  return handOf(state, id).filter((c) => c.type === type).length;
}

/** Remove one card of a type from a player's hand; returns the removed card or null. */
export function removeOne(state: GameState, id: string, type: CardType): Card | null {
  const hand = state.hands[id];
  if (!hand) return null;
  const idx = hand.findIndex((c) => c.type === type);
  if (idx < 0) return null;
  return hand.splice(idx, 1)[0];
}

/** Remove a specific card id from a player's hand; returns it or null. */
export function removeById(state: GameState, id: string, cardId: string): Card | null {
  const hand = state.hands[id];
  if (!hand) return null;
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx < 0) return null;
  return hand.splice(idx, 1)[0];
}

export function bump(state: GameState): void {
  state.stateVersion += 1;
}
