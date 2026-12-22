// Authoritative action dispatcher. Every state transition goes through here.
// Validation throws; the wrapper catches and returns the UNCHANGED prior state.
import {
  ActionResult,
  Card,
  CardType,
  GameAction,
  GameState,
  PendingEffect,
  PlayerState,
} from "./types";
import {
  alivePlayers,
  bump,
  clone,
  countInHand,
  event,
  getPlayer,
  handOf,
  removeById,
  removeOne,
} from "./helpers";
import { isCat } from "./cards";
import { drawTop, insertAt } from "./deck";
import { dealAndStart } from "./game-state";
import { applyEffect } from "./card-effects";
import { endOneTurn } from "./turn-manager";
import { eliminatePlayer } from "./elimination";
import { checkWinner } from "./winner";

class RuleError extends Error {}
function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new RuleError(msg);
}

/** Read status through a function so literal narrowing from asserts does not leak in. */
function isFinished(state: GameState): boolean {
  return state.status === "FINISHED";
}

function fail(prev: GameState, error: string): ActionResult {
  return { ok: false, error, state: prev, events: [] };
}
function ok(state: GameState, fromLog: number): ActionResult {
  bump(state);
  return { ok: true, state, events: state.log.slice(fromLog) };
}

function eligibleNopers(state: GameState, excludeId: string): PlayerState[] {
  return state.players.filter((p) => p.alive && p.id !== excludeId && countInHand(state, p.id, "NOPE") > 0);
}

const SINGLE_ACTION_CARDS: CardType[] = ["SKIP", "ATTACK", "SHUFFLE", "SEE_THE_FUTURE", "FAVOR"];

// ---------------------------------------------------------------------------

export function applyAction(prev: GameState, actorId: string, action: GameAction): ActionResult {
  const state = clone(prev);
  const fromLog = state.log.length;
  try {
    switch (action.type) {
      case "START_GAME":
        return doStart(state, fromLog);
      case "PLAY_CARD":
        return doPlayCard(state, actorId, action, fromLog);
      case "PLAY_COMBO":
        return doPlayCombo(state, actorId, action, fromLog);
      case "DRAW_CARD":
        return doDraw(state, actorId, fromLog);
      case "PLAY_NOPE":
        return doNope(state, actorId, fromLog);
      case "PASS_NOPE":
        return doPassNope(state, actorId, fromLog);
      case "DEFUSE":
        return doDefuse(state, actorId, action, fromLog);
      case "PLACE_KITTEN":
        return doPlaceKitten(state, actorId, action, fromLog);
      case "FAVOR_RESPOND":
        return doFavorRespond(state, actorId, action, fromLog);
      case "SET_CONNECTED":
        return doSetConnected(state, action, fromLog);
      case "ELIMINATE":
        return doEliminate(state, action, fromLog);
      default:
        return fail(prev, "UNKNOWN_ACTION");
    }
  } catch (e) {
    return fail(prev, e instanceof RuleError ? e.message : `ENGINE_ERROR:${(e as Error).message}`);
  }
}

// ---------------------------------------------------------------------------

function doStart(state: GameState, fromLog: number): ActionResult {
  assert(state.status === "WAITING" || state.status === "READY", "GAME_NOT_IN_LOBBY");
  assert(state.players.length >= state.settings.minPlayers, "NOT_ENOUGH_PLAYERS");
  assert(state.players.length <= state.settings.maxPlayers, "TOO_MANY_PLAYERS");
  dealAndStart(state);
  return ok(state, fromLog);
}

function requireTurn(state: GameState, actorId: string): void {
  assert(state.status === "IN_PROGRESS", "NOT_YOUR_TURN_PHASE");
  assert(state.currentPlayerId === actorId, "NOT_YOUR_TURN");
  const p = getPlayer(state, actorId);
  assert(p?.alive, "PLAYER_NOT_ALIVE");
}

function doPlayCard(
  state: GameState,
  actorId: string,
  action: Extract<GameAction, { type: "PLAY_CARD" }>,
  fromLog: number,
): ActionResult {
  requireTurn(state, actorId);
  const { cardType, targetId } = action;
  assert(SINGLE_ACTION_CARDS.includes(cardType), "CARD_NOT_PLAYABLE_ALONE");
  assert(countInHand(state, actorId, cardType) > 0, "CARD_NOT_IN_HAND");

  let effect: PendingEffect;
  if (cardType === "FAVOR") {
    assert(targetId, "FAVOR_NEEDS_TARGET");
    const target = getPlayer(state, targetId!);
    assert(target?.alive, "INVALID_TARGET");
    assert(targetId !== actorId, "CANNOT_TARGET_SELF");
    effect = { kind: "FAVOR", targetId: targetId! };
  } else if (cardType === "SKIP") {
    effect = { kind: "SKIP" };
  } else if (cardType === "ATTACK") {
    effect = { kind: "ATTACK" };
  } else if (cardType === "SHUFFLE") {
    effect = { kind: "SHUFFLE" };
  } else {
    effect = { kind: "SEE_THE_FUTURE" };
  }

  const card = removeOne(state, actorId, cardType)!;
  state.discard.push(card);
  initiateNopeable(state, effect, actorId, [card.id], targetId);
  return ok(state, fromLog);
}

function doPlayCombo(
  state: GameState,
  actorId: string,
  action: Extract<GameAction, { type: "PLAY_COMBO" }>,
  fromLog: number,
): ActionResult {
  requireTurn(state, actorId);
  const { cardIds, targetId, requestedType } = action;
  assert(cardIds.length === 2 || cardIds.length === 3 || cardIds.length === 5, "INVALID_COMBO_SIZE");
  const hand = handOf(state, actorId);
  const cards: Card[] = cardIds.map((id) => {
    const c = hand.find((h) => h.id === id);
    assert(c, "COMBO_CARD_NOT_IN_HAND");
    return c!;
  });
  assert(new Set(cardIds).size === cardIds.length, "DUPLICATE_COMBO_CARDS");
  assert(cards.every((c) => isCat(c.type)), "COMBO_REQUIRES_CAT_CARDS");

  let effect: PendingEffect;
  if (cardIds.length === 2) {
    assert(cards[0].type === cards[1].type, "PAIR_MUST_MATCH");
    assert(targetId, "COMBO_NEEDS_TARGET");
    const t = getPlayer(state, targetId!);
    assert(t?.alive && targetId !== actorId, "INVALID_TARGET");
    effect = { kind: "COMBO_PAIR", targetId: targetId! };
  } else if (cardIds.length === 3) {
    assert(cards.every((c) => c.type === cards[0].type), "TRIPLE_MUST_MATCH");
    assert(targetId, "COMBO_NEEDS_TARGET");
    const t = getPlayer(state, targetId!);
    assert(t?.alive && targetId !== actorId, "INVALID_TARGET");
    assert(requestedType, "TRIPLE_NEEDS_REQUESTED_TYPE");
    effect = { kind: "COMBO_TRIPLE", targetId: targetId!, requestedType: requestedType! };
  } else {
    assert(new Set(cards.map((c) => c.type)).size === 5, "FIVE_MUST_ALL_DIFFER");
    assert(requestedType, "FIVE_NEEDS_REQUESTED_TYPE");
    effect = { kind: "COMBO_FIVE", requestedType: requestedType! };
  }

  const removed = cardIds.map((id) => removeById(state, actorId, id)!);
  state.discard.push(...removed);
  initiateNopeable(state, effect, actorId, removed.map((c) => c.id), targetId);
  return ok(state, fromLog);
}

/** Either open a Nope window (if any opponent holds a Nope) or resolve immediately. */
function initiateNopeable(
  state: GameState,
  effect: PendingEffect,
  originatorId: string,
  discardedCardIds: string[],
  targetId?: string,
): void {
  state.log.push(event("ACTION_PLAYED", { kind: effect.kind, originatorId, targetId: targetId ?? null }));
  const canBeNoped = eligibleNopers(state, originatorId).length > 0;
  if (!canBeNoped) {
    applyEffect(state, effect, originatorId);
    return;
  }
  state.pendingNope = {
    effect,
    originatorId,
    discardedCardIds,
    nopeCount: 0,
    lastActorId: originatorId,
    passed: [],
  };
  state.status = "AWAITING_NOPE_RESPONSE";
}

function resolveNopeIfReady(state: GameState): void {
  const pending = state.pendingNope;
  if (!pending) return;
  const eligible = eligibleNopers(state, pending.lastActorId);
  const allPassed = eligible.every((p) => pending.passed.includes(p.id));
  if (eligible.length === 0 || allPassed) {
    const { effect, originatorId, nopeCount } = pending;
    state.pendingNope = null;
    state.status = "IN_PROGRESS";
    if (nopeCount % 2 === 1) {
      state.log.push(event("ACTION_NOPED", { kind: effect.kind, originatorId }));
      // A noped Skip/Attack does NOT end the originator's turn; they keep control.
    } else {
      applyEffect(state, effect, originatorId);
    }
  }
}

function doNope(state: GameState, actorId: string, fromLog: number): ActionResult {
  assert(state.status === "AWAITING_NOPE_RESPONSE" && state.pendingNope, "NO_NOPE_WINDOW");
  const pending = state.pendingNope!;
  const p = getPlayer(state, actorId);
  assert(p?.alive, "PLAYER_NOT_ALIVE");
  assert(actorId !== pending.lastActorId, "CANNOT_NOPE_OWN_ACTION");
  assert(countInHand(state, actorId, "NOPE") > 0, "NO_NOPE_CARD");
  if (!state.settings.houseRules.allowNopeChains) {
    assert(pending.nopeCount === 0, "NOPE_CHAINS_DISABLED");
  }
  const card = removeOne(state, actorId, "NOPE")!;
  state.discard.push(card);
  pending.nopeCount += 1;
  pending.lastActorId = actorId;
  pending.passed = [];
  state.log.push(event("NOPE_PLAYED", { playerId: actorId, nopeCount: pending.nopeCount }));

  if (!state.settings.houseRules.allowNopeChains) {
    resolveNopeIfReady(state); // no further nopes allowed -> resolve
  } else {
    resolveNopeIfReady(state); // resolves only if nobody else can respond
  }
  return ok(state, fromLog);
}

function doPassNope(state: GameState, actorId: string, fromLog: number): ActionResult {
  assert(state.status === "AWAITING_NOPE_RESPONSE" && state.pendingNope, "NO_NOPE_WINDOW");
  const pending = state.pendingNope!;
  // Only an eligible responder's pass is meaningful; others are a no-op success.
  const eligible = eligibleNopers(state, pending.lastActorId).some((p) => p.id === actorId);
  if (eligible && !pending.passed.includes(actorId)) {
    pending.passed.push(actorId);
    state.log.push(event("NOPE_PASSED", { playerId: actorId }));
  }
  resolveNopeIfReady(state);
  return ok(state, fromLog);
}

function doDraw(state: GameState, actorId: string, fromLog: number): ActionResult {
  requireTurn(state, actorId);
  assert(state.deck.length > 0, "DECK_EMPTY");
  const [card, rest] = drawTop(state.deck);
  state.deck = rest;
  state.privateReveals = {}; // deck top changed; any See the Future knowledge is stale

  if (card!.type === "EXPLODING_KITTEN") {
    state.log.push(event("KITTEN_DRAWN", { playerId: actorId }));
    if (countInHand(state, actorId, "DEFUSE") > 0) {
      state.pendingDefuse = { playerId: actorId, kitten: card! };
      state.status = "AWAITING_DEFUSE";
    } else {
      state.discard.push(card!);
      eliminatePlayer(state, actorId);
      if (!isFinished(state)) state.status = "IN_PROGRESS";
    }
  } else {
    handOf(state, actorId).push(card!);
    state.log.push(event("CARD_DRAWN", { playerId: actorId }));
    endOneTurn(state);
  }
  return ok(state, fromLog);
}

function doDefuse(
  state: GameState,
  actorId: string,
  action: Extract<GameAction, { type: "DEFUSE" }>,
  fromLog: number,
): ActionResult {
  assert(state.status === "AWAITING_DEFUSE" && state.pendingDefuse, "NO_DEFUSE_PENDING");
  assert(state.pendingDefuse!.playerId === actorId, "NOT_YOUR_DEFUSE");
  if (action.use) {
    assert(countInHand(state, actorId, "DEFUSE") > 0, "NO_DEFUSE_CARD");
    const d = removeOne(state, actorId, "DEFUSE")!;
    state.discard.push(d);
    state.status = "AWAITING_KITTEN_PLACEMENT";
    state.log.push(event("DEFUSED", { playerId: actorId }));
  } else {
    const kitten = state.pendingDefuse!.kitten;
    state.discard.push(kitten);
    state.pendingDefuse = null;
    eliminatePlayer(state, actorId);
    if (!isFinished(state)) state.status = "IN_PROGRESS";
  }
  return ok(state, fromLog);
}

function doPlaceKitten(
  state: GameState,
  actorId: string,
  action: Extract<GameAction, { type: "PLACE_KITTEN" }>,
  fromLog: number,
): ActionResult {
  assert(state.status === "AWAITING_KITTEN_PLACEMENT" && state.pendingDefuse, "NO_PLACEMENT_PENDING");
  assert(state.pendingDefuse!.playerId === actorId, "NOT_YOUR_PLACEMENT");
  const kitten = state.pendingDefuse!.kitten;
  state.deck = insertAt(state.deck, kitten, action.position);
  state.privateReveals = {}; // deck order changed
  state.pendingDefuse = null;
  state.status = "IN_PROGRESS";
  state.log.push(event("KITTEN_PLACED", { playerId: actorId })); // position intentionally secret
  // Drawing the kitten ended this turn; resolve turn progression now.
  endOneTurn(state);
  return ok(state, fromLog);
}

function doFavorRespond(
  state: GameState,
  actorId: string,
  action: Extract<GameAction, { type: "FAVOR_RESPOND" }>,
  fromLog: number,
): ActionResult {
  assert(state.status === "AWAITING_FAVOR_RESPONSE" && state.pendingFavor, "NO_FAVOR_PENDING");
  assert(state.pendingFavor!.targetId === actorId, "NOT_YOUR_FAVOR");
  const card = removeById(state, actorId, action.cardId);
  assert(card, "CARD_NOT_IN_HAND");
  handOf(state, state.pendingFavor!.requesterId).push(card!);
  const requesterId = state.pendingFavor!.requesterId;
  state.pendingFavor = null;
  state.status = "IN_PROGRESS";
  state.log.push(event("FAVOR_GIVEN", { from: actorId, to: requesterId }));
  return ok(state, fromLog);
}

function doSetConnected(
  state: GameState,
  action: Extract<GameAction, { type: "SET_CONNECTED" }>,
  fromLog: number,
): ActionResult {
  const p = getPlayer(state, action.playerId);
  assert(p, "NO_SUCH_PLAYER");
  p!.connected = action.connected;
  state.log.push(event("CONNECTION_CHANGED", { playerId: action.playerId, connected: action.connected }));
  return ok(state, fromLog);
}

function doEliminate(
  state: GameState,
  action: Extract<GameAction, { type: "ELIMINATE" }>,
  fromLog: number,
): ActionResult {
  const p = getPlayer(state, action.playerId);
  assert(p?.alive, "PLAYER_NOT_ALIVE");
  // Clean up any pending resolution that involves the player being removed.
  if (state.pendingDefuse?.playerId === action.playerId) {
    state.discard.push(state.pendingDefuse.kitten);
    state.pendingDefuse = null;
  }
  if (state.pendingFavor?.targetId === action.playerId || state.pendingFavor?.requesterId === action.playerId) {
    state.pendingFavor = null;
  }
  const inNope = state.status === "AWAITING_NOPE_RESPONSE";
  eliminatePlayer(state, action.playerId);
  const otherPending: GameState["status"][] = [
    "AWAITING_DEFUSE",
    "AWAITING_KITTEN_PLACEMENT",
    "AWAITING_FAVOR_RESPONSE",
  ];
  if (!isFinished(state)) {
    if (inNope && state.pendingNope) {
      // treat the removed player as having passed; try to resolve.
      if (!state.pendingNope.passed.includes(action.playerId)) state.pendingNope.passed.push(action.playerId);
      if (state.pendingNope.lastActorId === action.playerId) state.pendingNope.lastActorId = state.pendingNope.originatorId;
      resolveNopeIfReady(state);
    } else if (!otherPending.includes(state.status)) {
      state.status = "IN_PROGRESS";
    }
  }
  return ok(state, fromLog);
}

export { checkWinner };
