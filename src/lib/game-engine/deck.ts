// Deck construction and manipulation helpers.
// Convention: deck[0] is the TOP of the pile (the next card to be drawn).
import { Card, CardType } from "./types";
import { BASE_ACTION_COUNTS } from "./cards";

/** Create `count` cards of a type with deterministic, unique ids. */
export function makeCards(type: CardType, count: number): Card[] {
  const out: Card[] = [];
  for (let i = 0; i < count; i++) out.push({ id: `${type}_${i}`, type });
  return out;
}

/** Build the action portion of the deck (no kittens, no defuses). */
export function buildActionCards(): Card[] {
  const cards: Card[] = [];
  (Object.keys(BASE_ACTION_COUNTS) as CardType[]).forEach((type) => {
    cards.push(...makeCards(type, BASE_ACTION_COUNTS[type] ?? 0));
  });
  return cards;
}

/** Remove and return the top card. Returns [card|null, remainingDeck]. */
export function drawTop(deck: readonly Card[]): [Card | null, Card[]] {
  if (deck.length === 0) return [null, deck.slice()];
  const copy = deck.slice();
  const card = copy.shift()!;
  return [card, copy];
}

/**
 * Insert a card at `position` from the TOP (0 = top, deck.length = bottom).
 * Position is clamped into range. Returns a new deck.
 */
export function insertAt(deck: readonly Card[], card: Card, position: number): Card[] {
  const copy = deck.slice();
  const pos = Math.max(0, Math.min(position, copy.length));
  copy.splice(pos, 0, card);
  return copy;
}

/** View the top `n` cards without removing them (top first). */
export function peekTop(deck: readonly Card[], n: number): Card[] {
  return deck.slice(0, n);
}
