// Winner determination.
import { GameState } from "./types";
import { alivePlayers, event } from "./helpers";

/** If one or zero players remain, finish the game. Returns true if finished. */
export function checkWinner(state: GameState): boolean {
  if (state.status === "FINISHED" || state.status === "CANCELLED") return true;
  const alive = alivePlayers(state);
  if (alive.length <= 1) {
    state.status = "FINISHED";
    state.winnerId = alive[0]?.id ?? null;
    state.finishedAt = Date.now();
    state.currentPlayerId = state.winnerId;
    state.pendingNope = null;
    state.pendingDefuse = null;
    state.pendingFavor = null;
    state.log.push(event("GAME_FINISHED", { winnerId: state.winnerId }));
    state.stateVersion += 1;
    return true;
  }
  return false;
}
