// Shared helpers for engine tests (not a test file itself).
import { createGame } from "../game-state";
import { Card, CardType, GameState } from "../types";

let seq = 0;
export function card(type: CardType): Card {
  return { id: `${type}_t${seq++}`, type };
}
export function cards(type: CardType, n: number): Card[] {
  return Array.from({ length: n }, () => card(type));
}

/** An IN_PROGRESS game with empty hands/deck you can populate per test. */
export function controlled(ids: string[], seed = 1): GameState {
  const g = createGame({
    id: "g",
    players: ids.map((id) => ({ id, name: id, isBot: false })),
    seed,
  });
  g.status = "IN_PROGRESS";
  g.currentPlayerId = ids[0];
  g.turnsRemaining = 1;
  g.turnNumber = 1;
  g.deck = [];
  ids.forEach((id) => (g.hands[id] = []));
  return g;
}
