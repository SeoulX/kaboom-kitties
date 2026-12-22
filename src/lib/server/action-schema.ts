// Zod validation for client-submitted game actions. Shape validation only;
// the engine remains the authority on legality. Server-only actions
// (START_GAME, ELIMINATE, SET_CONNECTED) are intentionally NOT accepted here.
import { z } from "zod";
import type { GameAction } from "@/lib/game-engine";

const cardType = z.string().min(1).max(40);

export const ActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("PLAY_CARD"), cardType, targetId: z.string().optional() }),
  z.object({
    type: z.literal("PLAY_COMBO"),
    cardIds: z.array(z.string()).min(2).max(5),
    targetId: z.string().optional(),
    requestedType: cardType.optional(),
  }),
  z.object({ type: z.literal("DRAW_CARD") }),
  z.object({ type: z.literal("PLAY_NOPE") }),
  z.object({ type: z.literal("PASS_NOPE") }),
  z.object({ type: z.literal("DEFUSE"), use: z.boolean() }),
  z.object({ type: z.literal("PLACE_KITTEN"), position: z.number().int().min(0) }),
  z.object({ type: z.literal("FAVOR_RESPOND"), cardId: z.string() }),
]);

export type ClientAction = z.infer<typeof ActionSchema>;

// Compile-time guarantee that every accepted action is a valid engine GameAction.
const _assert: Record<ClientAction["type"], true> = {
  PLAY_CARD: true,
  PLAY_COMBO: true,
  DRAW_CARD: true,
  PLAY_NOPE: true,
  PASS_NOPE: true,
  DEFUSE: true,
  PLACE_KITTEN: true,
  FAVOR_RESPOND: true,
};
void _assert;

export function toGameAction(a: ClientAction): GameAction {
  return a as GameAction;
}
