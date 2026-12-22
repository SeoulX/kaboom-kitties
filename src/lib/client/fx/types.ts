// Typed cinematic events emitted by the director and rendered by the FxStage.
//
// Every event carries a STABLE id so the same state change (re-delivered by a
// realtime retry or a refetch) never replays an animation. Priority decides
// routing: "ambient" and "normal" effects play concurrently and self-expire,
// while "cinematic" effects queue and play one at a time with a skip control.

import type { CardType } from "@/lib/game-engine/types";

export type FxPriority = "ambient" | "normal" | "cinematic";

export type FxKind =
  | "draw"
  | "cardPlayed"
  | "kittenDrawn"
  | "defused"
  | "eliminated"
  | "nope"
  | "shuffle"
  | "favor"
  | "skip"
  | "seeFuture"
  | "comboDouble"
  | "comboTriple"
  | "comboFive"
  | "turnStart"
  | "victory";

export interface FxEvent {
  /** Stable dedup key, e.g. `play:<discardCardId>`. */
  id: string;
  kind: FxKind;
  priority: FxPriority;
  /** How long an ambient/normal effect lives before it is dropped (ms). */
  ttl: number;
  cardType?: CardType;
  byName?: string;
  targetName?: string;
  won?: boolean;
  mine?: boolean;
}
