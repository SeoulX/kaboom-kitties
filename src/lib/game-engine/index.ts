// Public surface of the Exploding Kittens game engine.
export * from "./types";
export * from "./cards";
export * from "./rng";
export * from "./deck";
export { defaultHouseRules, defaultSettings, createGame, dealAndStart } from "./game-state";
export type { CreateGameInput } from "./game-state";
export { applyAction } from "./game-actions";
export { sanitizeFor } from "./sanitize";
export type { SanitizedState, PublicPlayer, SanitizedPending } from "./sanitize";
export { whoMustAct, eligibleNopers, availableCombos } from "./flow";
export { chooseBotAction } from "./bots";
export { checkWinner } from "./winner";
export { nextAliveId } from "./turn-manager";
export {
  getPlayer,
  alivePlayers,
  handOf,
  countInHand,
} from "./helpers";
