import { describe, it, expect } from "vitest";
import { applyAction } from "../game-actions";
import { sanitizeFor } from "../sanitize";
import { controlled, card } from "./_setup";

describe("see the future + privacy", () => {
  it("reveals the top three cards only to the player who looked", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SEE_THE_FUTURE")];
    g.hands["b"] = [card("SKIP")]; // no nope
    g.deck = [card("ATTACK"), card("SKIP"), card("FAVOR"), card("NOPE")];
    const res = applyAction(g, "a", { type: "PLAY_CARD", cardType: "SEE_THE_FUTURE" });
    expect(res.ok).toBe(true);

    const viewA = sanitizeFor(res.state, "a");
    expect(viewA.you.seeFuture).toEqual(["ATTACK", "SKIP", "FAVOR"]);

    const viewB = sanitizeFor(res.state, "b");
    expect(viewB.you.seeFuture).toBeUndefined();
  });

  it("drawing clears stale future knowledge", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SEE_THE_FUTURE")];
    g.deck = [card("ATTACK"), card("SKIP"), card("FAVOR")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "SEE_THE_FUTURE" });
    expect(sanitizeFor(r1.state, "a").you.seeFuture).toBeDefined();
    const r2 = applyAction(r1.state, "a", { type: "DRAW_CARD" });
    expect(sanitizeFor(r2.state, "a").you.seeFuture).toBeUndefined();
  });
});

describe("sanitizeFor never leaks hidden information", () => {
  it("hides other hands and the deck order", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SKIP"), card("ATTACK")];
    g.hands["b"] = [card("DEFUSE")];
    g.deck = [card("EXPLODING_KITTEN"), card("NOPE")];

    const view = sanitizeFor(g, "a");
    // viewer sees own hand
    expect(view.you.hand.length).toBe(2);
    // opponents expose only a count
    const b = view.players.find((p) => p.id === "b")!;
    expect(b.handCount).toBe(1);
    expect((b as unknown as { hand?: unknown }).hand).toBeUndefined();
    // deck is only a count, never an array of cards
    expect(view.deckCount).toBe(2);
    expect((view as unknown as { deck?: unknown }).deck).toBeUndefined();
    // the serialized view contains no EXPLODING_KITTEN leak from the deck
    expect(JSON.stringify(view)).not.toContain("EXPLODING_KITTEN");
  });
});
