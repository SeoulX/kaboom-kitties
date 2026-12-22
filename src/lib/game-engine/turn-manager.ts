// Turn progression and Attack handling.
import { GameState } from "./types";

/** Next alive player's id after `fromId`, in seat order (wrapping). */
export function nextAliveId(state: GameState, fromId: string | null): string | null {
  const alive = state.players.filter((p) => p.alive).sort((a, b) => a.seat - b.seat);
  if (alive.length === 0) return null;
  if (fromId === null) return alive[0].id;
  const fromSeat = state.players.find((p) => p.id === fromId)?.seat ?? -1;
  // find first alive with a greater seat, else wrap to the smallest.
  const after = alive.find((p) => p.seat > fromSeat);
  return (after ?? alive[0]).id;
}

/** Give control to the next alive player with `turns` obligations. */
export function passControlToNext(state: GameState, turns: number): void {
  const next = nextAliveId(state, state.currentPlayerId);
  state.currentPlayerId = next;
  state.turnsRemaining = turns;
  state.turnNumber += 1;
}

/**
 * End the current player's current turn (after a normal draw or a Skip).
 * If they still owe turns (from an Attack), they keep control; otherwise
 * control passes to the next player with a single turn.
 */
export function endOneTurn(state: GameState): void {
  state.turnsRemaining -= 1;
  if (state.turnsRemaining > 0) {
    state.turnNumber += 1; // same player, another turn
  } else {
    passControlToNext(state, 1);
  }
}

/**
 * Apply an Attack: the current player ends their turn(s) without drawing.
 * Base game (attackStacks=false): the next player always takes exactly 2 turns.
 * Stacking variant: accumulates (documented resolution of an ambiguous rule).
 */
export function applyAttack(state: GameState): void {
  const stacks = state.settings.houseRules.attackStacks;
  const turns = stacks ? (state.turnsRemaining <= 1 ? 2 : state.turnsRemaining + 2) : 2;
  passControlToNext(state, turns);
}

/**
 * Handle control when the current player is eliminated (exploded).
 * Their outstanding turns are discarded; the next player starts fresh.
 */
export function passControlAfterElimination(state: GameState, eliminatedId: string): void {
  const next = nextAliveId(state, eliminatedId);
  state.currentPlayerId = next;
  state.turnsRemaining = 1;
  state.turnNumber += 1;
}
