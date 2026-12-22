// Concrete effects applied once an action resolves (i.e. was not Noped).
import { CardType, GameState, PendingEffect } from "./types";
import { event, handOf } from "./helpers";
import { shuffle, nextInt } from "./rng";
import { peekTop } from "./deck";
import { applyAttack, endOneTurn } from "./turn-manager";

export function effectSkip(state: GameState): void {
  state.log.push(event("SKIP", { playerId: state.currentPlayerId }));
  endOneTurn(state);
}

export function effectAttack(state: GameState): void {
  const from = state.currentPlayerId;
  applyAttack(state);
  state.log.push(event("ATTACK", { from, to: state.currentPlayerId, turns: state.turnsRemaining }));
}

export function effectShuffle(state: GameState): void {
  [state.deck, state.rng] = shuffle(state.deck, state.rng);
  state.privateReveals = {}; // any See the Future knowledge is now stale
  state.log.push(event("SHUFFLE", { deckSize: state.deck.length }));
}

export function effectSeeFuture(state: GameState, playerId: string): void {
  const cards = peekTop(state.deck, 3).map((c) => c.type);
  state.privateReveals[playerId] = { type: "SEE_THE_FUTURE", cards, version: state.stateVersion };
  // Public event intentionally carries NO card data.
  state.log.push(event("SEE_THE_FUTURE", { playerId }));
}

/** Open a Favor: the target must choose a card to give. Returns true if a response is required. */
export function effectFavor(state: GameState, requesterId: string, targetId: string): boolean {
  if (handOf(state, targetId).length === 0) {
    state.log.push(event("FAVOR_NO_CARDS", { requesterId, targetId }));
    return false;
  }
  state.pendingFavor = { requesterId, targetId };
  state.status = "AWAITING_FAVOR_RESPONSE";
  state.log.push(event("FAVOR_REQUESTED", { requesterId, targetId }));
  return true;
}

export function effectComboPair(state: GameState, thiefId: string, targetId: string): void {
  const targetHand = handOf(state, targetId);
  if (targetHand.length === 0) {
    state.log.push(event("STEAL_FAILED", { thiefId, targetId }));
    return;
  }
  let idx: number;
  [state.rng, idx] = nextInt(state.rng, targetHand.length);
  const [stolen] = targetHand.splice(idx, 1);
  handOf(state, thiefId).push(stolen);
  // Public event hides WHICH card was stolen.
  state.log.push(event("STEAL_RANDOM", { thiefId, targetId }));
}

export function effectComboTriple(
  state: GameState,
  thiefId: string,
  targetId: string,
  requestedType: CardType,
): void {
  const targetHand = handOf(state, targetId);
  const idx = targetHand.findIndex((c) => c.type === requestedType);
  if (idx < 0) {
    state.log.push(event("STEAL_NAMED_FAILED", { thiefId, targetId, requestedType }));
    return;
  }
  const [stolen] = targetHand.splice(idx, 1);
  handOf(state, thiefId).push(stolen);
  state.log.push(event("STEAL_NAMED", { thiefId, targetId, requestedType }));
}

export function effectComboFive(state: GameState, playerId: string, requestedType: CardType): void {
  const idx = state.discard.findIndex((c) => c.type === requestedType);
  if (idx < 0) {
    state.log.push(event("DISCARD_TAKE_FAILED", { playerId, requestedType }));
    return;
  }
  const [taken] = state.discard.splice(idx, 1);
  handOf(state, playerId).push(taken);
  state.log.push(event("DISCARD_TAKE", { playerId, requestedType }));
}

/** Apply a resolved (non-Noped) effect. */
export function applyEffect(state: GameState, effect: PendingEffect, originatorId: string): void {
  switch (effect.kind) {
    case "SKIP":
      effectSkip(state);
      break;
    case "ATTACK":
      effectAttack(state);
      break;
    case "SHUFFLE":
      effectShuffle(state);
      break;
    case "SEE_THE_FUTURE":
      effectSeeFuture(state, originatorId);
      break;
    case "FAVOR":
      effectFavor(state, originatorId, effect.targetId);
      break;
    case "COMBO_PAIR":
      effectComboPair(state, originatorId, effect.targetId);
      break;
    case "COMBO_TRIPLE":
      effectComboTriple(state, originatorId, effect.targetId, effect.requestedType);
      break;
    case "COMBO_FIVE":
      effectComboFive(state, originatorId, effect.requestedType);
      break;
  }
}
