// Server-side bot AI. Pure decision function: given a state and a bot id that
// the engine is waiting on, return a single legal GameAction.
//
// Fairness: bots never read the deck order. Their only hidden knowledge is their
// OWN See the Future reveal (state.privateReveals[botId]), exactly like a human.
import { BotDifficulty, Card, CardType, GameAction, GameState } from "./types";
import { alivePlayers, countInHand, getPlayer, handOf } from "./helpers";
import { availableCombos } from "./flow";
import { nextAliveId } from "./turn-manager";

const rand = () => Math.random();
const randInt = (n: number) => Math.floor(Math.random() * n);

/** Least-to-most valuable, used when a bot must surrender a card. */
const GIVE_ORDER: CardType[] = [
  "CAT_COOL",
  "CAT_HUNGRY",
  "CAT_SLEEPY",
  "CAT_ALIEN",
  "CAT_PIRATE",
  "CAT_WIZARD",
  "SHUFFLE",
  "SKIP",
  "FAVOR",
  "SEE_THE_FUTURE",
  "ATTACK",
  "NOPE",
  "DEFUSE",
];

function diffOf(state: GameState, botId: string): BotDifficulty {
  return getPlayer(state, botId)?.botDifficulty ?? "NORMAL";
}

function opponents(state: GameState, botId: string) {
  return alivePlayers(state)
    .filter((p) => p.id !== botId)
    .sort((a, b) => handOf(state, b.id).length - handOf(state, a.id).length);
}

function catIds(state: GameState, botId: string, type: CardType, n: number): string[] {
  return handOf(state, botId)
    .filter((c) => c.type === type)
    .slice(0, n)
    .map((c) => c.id);
}

export function chooseBotAction(state: GameState, botId: string): GameAction | null {
  const bot = getPlayer(state, botId);
  if (!bot || !bot.alive) return null;
  const difficulty = diffOf(state, botId);

  // --- Reactive phases -----------------------------------------------------
  if (state.status === "AWAITING_NOPE_RESPONSE" && state.pendingNope) {
    return decideNope(state, botId, difficulty);
  }
  if (state.status === "AWAITING_DEFUSE" && state.pendingDefuse?.playerId === botId) {
    return { type: "DEFUSE", use: countInHand(state, botId, "DEFUSE") > 0 };
  }
  if (state.status === "AWAITING_KITTEN_PLACEMENT" && state.pendingDefuse?.playerId === botId) {
    const deckLen = state.deck.length;
    let position: number;
    if (difficulty === "HARD") position = 0; // put it on top for the next player
    else if (difficulty === "EASY") position = randInt(deckLen + 1);
    else position = rand() < 0.5 ? 0 : randInt(deckLen + 1);
    return { type: "PLACE_KITTEN", position };
  }
  if (state.status === "AWAITING_FAVOR_RESPONSE" && state.pendingFavor?.targetId === botId) {
    const hand = handOf(state, botId);
    const pick =
      GIVE_ORDER.map((t) => hand.find((c) => c.type === t)).find(Boolean) ?? hand[0];
    return pick ? { type: "FAVOR_RESPOND", cardId: pick.id } : null;
  }

  // --- Active turn ---------------------------------------------------------
  if (state.status === "IN_PROGRESS" && state.currentPlayerId === botId) {
    return decideTurn(state, botId, difficulty);
  }
  return null;
}

function decideNope(state: GameState, botId: string, difficulty: BotDifficulty): GameAction {
  const pending = state.pendingNope!;
  if (botId === pending.lastActorId || countInHand(state, botId, "NOPE") === 0) {
    return { type: "PASS_NOPE" };
  }
  const effect = pending.effect;
  const nextOfOriginator = nextAliveId(state, pending.originatorId);
  const targetsMe =
    ("targetId" in effect && effect.targetId === botId) ||
    (effect.kind === "ATTACK" && nextOfOriginator === botId);

  let p = 0.08;
  if (effect.kind === "FAVOR" && targetsMe) p = 0.6;
  else if ((effect.kind === "COMBO_PAIR" || effect.kind === "COMBO_TRIPLE") && targetsMe) p = 0.6;
  else if (effect.kind === "ATTACK" && targetsMe) p = 0.5;

  if (difficulty === "EASY") p *= 0.3;
  else if (difficulty === "HARD") p = Math.min(0.85, p * 1.2);

  if (countInHand(state, botId, "NOPE") === 1 && p < 0.3) p *= 0.4;

  return rand() < p ? { type: "PLAY_NOPE" } : { type: "PASS_NOPE" };
}

function decideTurn(state: GameState, botId: string, difficulty: BotDifficulty): GameAction {
  const has = (t: CardType) => countInHand(state, botId, t) > 0;
  const reveal = state.privateReveals[botId];
  const known = reveal?.type === "SEE_THE_FUTURE" ? reveal.cards : undefined;
  const topIsKitten = known?.[0] === "EXPLODING_KITTEN";
  const opps = opponents(state, botId);

  // Peek the future if we have no current knowledge.
  if (difficulty !== "EASY" && has("SEE_THE_FUTURE") && !known && rand() < 0.75) {
    return { type: "PLAY_CARD", cardType: "SEE_THE_FUTURE" };
  }

  // Known danger: avoid drawing the kitten.
  if (topIsKitten) {
    if (has("SKIP")) return { type: "PLAY_CARD", cardType: "SKIP" };
    if (has("ATTACK")) return { type: "PLAY_CARD", cardType: "ATTACK" };
    if (has("SHUFFLE")) return { type: "PLAY_CARD", cardType: "SHUFFLE" };
    // otherwise we must draw and rely on a Defuse.
  }

  if (difficulty === "EASY") {
    const singles: CardType[] = (["SKIP", "ATTACK", "SHUFFLE", "SEE_THE_FUTURE"] as CardType[]).filter(has);
    if (singles.length && rand() < 0.35) {
      return { type: "PLAY_CARD", cardType: singles[randInt(singles.length)] };
    }
    return { type: "DRAW_CARD" };
  }

  // NORMAL / HARD opportunistic play.
  const combos = availableCombos(state, botId);
  const target = opps[0];

  if (!has("DEFUSE") && combos.triples.length && target && rand() < 0.8) {
    return {
      type: "PLAY_COMBO",
      cardIds: catIds(state, botId, combos.triples[0], 3),
      targetId: target.id,
      requestedType: "DEFUSE",
    };
  }
  if (!topIsKitten && has("ATTACK") && rand() < 0.28) {
    return { type: "PLAY_CARD", cardType: "ATTACK" };
  }
  if (combos.pairs.length && target && rand() < (has("DEFUSE") ? 0.3 : 0.6)) {
    return {
      type: "PLAY_COMBO",
      cardIds: catIds(state, botId, combos.pairs[0], 2),
      targetId: target.id,
    };
  }
  if (has("FAVOR") && rand() < 0.25) {
    const withCards = opps.find((o) => handOf(state, o.id).length > 0);
    if (withCards) return { type: "PLAY_CARD", cardType: "FAVOR", targetId: withCards.id };
  }
  return { type: "DRAW_CARD" };
}

export type { Card };
