// Player elimination.
import { GameState } from "./types";
import { event, getPlayer, handOf } from "./helpers";
import { checkWinner } from "./winner";
import { passControlAfterElimination } from "./turn-manager";

/**
 * Eliminate a player: mark them out, move their whole hand to the discard pile,
 * then either finish the game or pass control if it was their turn.
 */
export function eliminatePlayer(state: GameState, playerId: string): void {
  const p = getPlayer(state, playerId);
  if (!p || !p.alive) return;
  p.alive = false;

  // Exploded player's remaining cards go to the discard pile.
  const hand = handOf(state, playerId);
  state.discard.push(...hand);
  state.hands[playerId] = [];

  state.log.push(event("PLAYER_ELIMINATED", { playerId }));
  state.stateVersion += 1;

  const wasCurrent = state.currentPlayerId === playerId;
  if (!checkWinner(state) && wasCurrent) {
    passControlAfterElimination(state, playerId);
  }
}
