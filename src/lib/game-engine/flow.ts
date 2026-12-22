// Pure helpers describing whose input the engine is waiting on and what is legal.
// Used by the transport layer (timers), bots, and the UI. No mutation.
import { Card, CardType, GameState, PlayerState } from "./types";
import { countInHand, handOf } from "./helpers";
import { isCat } from "./cards";

export function eligibleNopers(state: GameState, excludeId: string): PlayerState[] {
  return state.players.filter(
    (p) => p.alive && p.id !== excludeId && countInHand(state, p.id, "NOPE") > 0,
  );
}

/** The player ids the engine is currently waiting on to act. */
export function whoMustAct(state: GameState): string[] {
  switch (state.status) {
    case "IN_PROGRESS":
      return state.currentPlayerId ? [state.currentPlayerId] : [];
    case "AWAITING_DEFUSE":
    case "AWAITING_KITTEN_PLACEMENT":
      return state.pendingDefuse ? [state.pendingDefuse.playerId] : [];
    case "AWAITING_FAVOR_RESPONSE":
      return state.pendingFavor ? [state.pendingFavor.targetId] : [];
    case "AWAITING_NOPE_RESPONSE":
      return state.pendingNope
        ? eligibleNopers(state, state.pendingNope.lastActorId)
            .filter((p) => !state.pendingNope!.passed.includes(p.id))
            .map((p) => p.id)
        : [];
    default:
      return [];
  }
}

/** Distinct cat-card groupings a player could legally play as combos. */
export function availableCombos(state: GameState, playerId: string): {
  pairs: CardType[];
  triples: CardType[];
  hasFiveDifferent: boolean;
} {
  const hand = handOf(state, playerId).filter((c) => isCat(c.type));
  const byType = new Map<CardType, Card[]>();
  for (const c of hand) {
    byType.set(c.type, [...(byType.get(c.type) ?? []), c]);
  }
  const pairs: CardType[] = [];
  const triples: CardType[] = [];
  for (const [type, cards] of byType) {
    if (cards.length >= 2) pairs.push(type);
    if (cards.length >= 3) triples.push(type);
  }
  return { pairs, triples, hasFiveDifferent: byType.size >= 5 };
}
