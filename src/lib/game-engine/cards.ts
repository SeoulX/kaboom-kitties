// Card metadata and base-deck composition.
import { CardType, CAT_CARD_TYPES } from "./types";

export interface CardMeta {
  name: string;
  /** Short rules description shown on hover/select. */
  description: string;
  /** Can this card be cancelled by Nope when played as an action? */
  nopeable: boolean;
  isCat: boolean;
}

export const CARD_META: Record<CardType, CardMeta> = {
  EXPLODING_KITTEN: {
    name: "Exploding Creature",
    description: "Drawn, not played. You explode unless you play a Defuse.",
    nopeable: false,
    isCat: false,
  },
  DEFUSE: {
    name: "Defuse",
    description: "Survive an Exploding Creature, then secretly put it back in the deck.",
    nopeable: false,
    isCat: false,
  },
  SKIP: {
    name: "Skip",
    description: "End your turn without drawing a card.",
    nopeable: true,
    isCat: false,
  },
  ATTACK: {
    name: "Attack",
    description: "End your turn without drawing; the next player takes two turns.",
    nopeable: true,
    isCat: false,
  },
  SHUFFLE: {
    name: "Shuffle",
    description: "Shuffle the draw pile.",
    nopeable: true,
    isCat: false,
  },
  SEE_THE_FUTURE: {
    name: "See the Future",
    description: "Privately view the top three cards of the draw pile.",
    nopeable: true,
    isCat: false,
  },
  FAVOR: {
    name: "Favor",
    description: "A player of your choice gives you a card of their choice.",
    nopeable: true,
    isCat: false,
  },
  NOPE: {
    name: "Nope",
    description: "Cancel another player's action. Can be played any time.",
    nopeable: true,
    isCat: false,
  },
  CAT_COOL: { name: "Cool Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
  CAT_HUNGRY: { name: "Hungry Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
  CAT_SLEEPY: { name: "Sleepy Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
  CAT_ALIEN: { name: "Alien Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
  CAT_PIRATE: { name: "Pirate Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
  CAT_WIZARD: { name: "Wizard Cat", description: "A cat card. Play matching pairs or triples.", nopeable: true, isCat: true },
};

/**
 * Base-game composition of the ACTION portion of the deck (everything except
 * Exploding Kittens and Defuses, which are added during setup based on rules).
 * With 6 cat types (4 each) plus 4 Exploding Creatures and 6 Defuses added at
 * setup, the full deck totals 60 cards.
 */
export const BASE_ACTION_COUNTS: Partial<Record<CardType, number>> = {
  ATTACK: 4,
  SKIP: 4,
  FAVOR: 4,
  SHUFFLE: 4,
  SEE_THE_FUTURE: 5,
  NOPE: 5,
  CAT_COOL: 4,
  CAT_HUNGRY: 4,
  CAT_SLEEPY: 4,
  CAT_ALIEN: 4,
  CAT_PIRATE: 4,
  CAT_WIZARD: 4,
};

export function isCat(type: CardType): boolean {
  return CARD_META[type].isCat;
}

export function isNopeable(type: CardType): boolean {
  return CARD_META[type].nopeable;
}

export { CAT_CARD_TYPES };
