// Pure cinematic director: diffs the authoritative sanitized state between two
// versions and returns the effects that should fire. No React, no side effects,
// no hidden info (it only reads what the server already revealed to this client).

import type { CardType } from "@/lib/game-engine/types";
import { CAT_CARD_TYPES } from "@/lib/game-engine/types";
import type { FxEvent } from "./types";

/** Only the view fields the director needs. */
export interface FxViewInput {
  deckCount: number;
  status: string;
  winnerId: string | null;
  currentPlayerId: string | null;
  discardTop: { id: string; type: CardType } | null;
  discard: { id: string; type: CardType }[];
  players: { id: string; alive: boolean; name: string }[];
}

export interface FxSnapshot {
  version: number;
  deck: number;
  discardId: string;
  discardType: CardType | null;
  discardLen: number;
  status: string;
  alive: number;
  currentId: string | null;
  currentName: string | null;
  winnerId: string | null;
  players: { id: string; alive: boolean; name: string }[];
}

export function snapshotOf(version: number, view: FxViewInput): FxSnapshot {
  return {
    version,
    deck: view.deckCount,
    discardId: view.discardTop?.id ?? "",
    discardType: view.discardTop?.type ?? null,
    discardLen: view.discard.length,
    status: view.status,
    alive: view.players.filter((p) => p.alive).length,
    currentId: view.currentPlayerId,
    currentName: view.players.find((p) => p.id === view.currentPlayerId)?.name ?? null,
    winnerId: view.winnerId,
    players: view.players.map((p) => ({ id: p.id, alive: p.alive, name: p.name })),
  };
}

const isCat = (t: CardType) => CAT_CARD_TYPES.includes(t);

export function deriveFxEvents(prev: FxSnapshot, next: FxSnapshot, meId: string): FxEvent[] {
  const out: FxEvent[] = [];

  if (next.deck < prev.deck) {
    out.push({ id: `draw:${next.version}`, kind: "draw", priority: "ambient", ttl: 700 });
  }

  // Elimination (someone exploded) takes precedence over a plain defuse resolve.
  if (next.alive < prev.alive) {
    const goneId = prev.players.find((p) => p.alive && !next.players.find((n) => n.id === p.id)?.alive)?.id;
    const goneName = next.players.find((p) => p.id === goneId)?.name ?? null;
    out.push({
      id: `boom:${next.version}`,
      kind: "eliminated",
      priority: "cinematic",
      ttl: 2600,
      targetName: goneName ?? undefined,
      mine: goneId === meId,
    });
  } else if (prev.status === "AWAITING_DEFUSE" && next.status !== "AWAITING_DEFUSE") {
    out.push({ id: `defuse:${next.version}`, kind: "defused", priority: "cinematic", ttl: 2200 });
  }

  // A kitten was just drawn: enter the tense "nine lives" moment.
  if (prev.status !== "AWAITING_DEFUSE" && next.status === "AWAITING_DEFUSE") {
    out.push({ id: `kitten:${next.version}`, kind: "kittenDrawn", priority: "cinematic", ttl: 2200 });
  }

  // A new card hit the discard pile.
  if (next.discardId && next.discardId !== prev.discardId) {
    const t = next.discardType;
    const delta = next.discardLen - prev.discardLen;
    const mine = next.currentId === meId;
    if (t && isCat(t) && next.alive === prev.alive && delta === 2) {
      out.push({ id: `double:${next.discardId}`, kind: "comboDouble", priority: "cinematic", ttl: 2200, cardType: t, mine });
    } else if (t && isCat(t) && next.alive === prev.alive && delta === 3) {
      out.push({ id: `triple:${next.discardId}`, kind: "comboTriple", priority: "cinematic", ttl: 2400, cardType: t, mine });
    } else if (t && isCat(t) && next.alive === prev.alive && delta >= 4) {
      // Five different cats dumped at once: the "raid the discard" combo.
      out.push({ id: `five:${next.discardId}`, kind: "comboFive", priority: "cinematic", ttl: 2400, cardType: t, mine });
    } else if (t === "SEE_THE_FUTURE") {
      // The player who played it gets the crystal-ball reveal (GameTable);
      // everyone else gets a short cut-in so the play is legible to them too.
      if (!mine) {
        out.push({ id: `future:${next.discardId}`, kind: "seeFuture", priority: "cinematic", ttl: 1800, mine });
      }
    } else if (t && t !== "EXPLODING_KITTEN") {
      const kind =
        t === "SHUFFLE"
          ? "shuffle"
          : t === "NOPE"
            ? "nope"
            : t === "FAVOR"
              ? "favor"
              : t === "SKIP"
                ? "skip"
                : "cardPlayed";
      const cinematic =
        t === "SHUFFLE" || t === "NOPE" || t === "ATTACK" || t === "FAVOR" || t === "SKIP";
      out.push({
        id: `play:${next.discardId}`,
        kind,
        priority: cinematic ? "cinematic" : "normal",
        ttl: cinematic ? 2000 : 1300,
        cardType: t,
        mine,
      });
    }
  }

  if (next.status === "FINISHED" && prev.status !== "FINISHED") {
    out.push({
      id: `end:${next.version}`,
      kind: "victory",
      priority: "cinematic",
      ttl: 4200,
      won: next.winnerId === meId,
    });
  }

  // A turn handed off to someone (anyone): a short "PLAYER'S TURN" intro.
  if (
    next.currentId &&
    next.currentId !== prev.currentId &&
    next.status === "IN_PROGRESS" &&
    prev.status !== "FINISHED"
  ) {
    out.push({
      id: `turn:${next.currentId}:${next.version}`,
      kind: "turnStart",
      priority: "ambient",
      ttl: 1300,
      byName: next.currentName ?? undefined,
      mine: next.currentId === meId,
    });
  }

  return out;
}
