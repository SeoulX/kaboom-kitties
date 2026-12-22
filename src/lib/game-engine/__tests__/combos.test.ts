import { describe, it, expect } from "vitest";
import { applyAction } from "../game-actions";
import { controlled, card } from "./_setup";

describe("cat card combos", () => {
  it("a matching pair steals a random card from the target", () => {
    const g = controlled(["a", "b"]);
    const c1 = card("CAT_COOL");
    const c2 = card("CAT_COOL");
    g.hands["a"] = [c1, c2];
    g.hands["b"] = [card("SKIP")]; // one card, no nope
    const res = applyAction(g, "a", { type: "PLAY_COMBO", cardIds: [c1.id, c2.id], targetId: "b" });
    expect(res.ok).toBe(true);
    expect(res.state.hands["b"].length).toBe(0);
    expect(res.state.hands["a"].length).toBe(1); // stole the skip
    expect(res.state.hands["a"][0].type).toBe("SKIP");
  });

  it("a triple takes a named card if the target has it", () => {
    const g = controlled(["a", "b"]);
    const trip = [card("CAT_HUNGRY"), card("CAT_HUNGRY"), card("CAT_HUNGRY")];
    g.hands["a"] = [...trip];
    g.hands["b"] = [card("DEFUSE"), card("SKIP")];
    const res = applyAction(g, "a", {
      type: "PLAY_COMBO",
      cardIds: trip.map((c) => c.id),
      targetId: "b",
      requestedType: "DEFUSE",
    });
    expect(res.ok).toBe(true);
    expect(res.state.hands["a"].some((c) => c.type === "DEFUSE")).toBe(true);
    expect(res.state.hands["b"].some((c) => c.type === "DEFUSE")).toBe(false);
  });

  it("five different cats take a card from the discard pile", () => {
    const g = controlled(["a", "b"]);
    const five = [
      card("CAT_COOL"),
      card("CAT_HUNGRY"),
      card("CAT_PIRATE"),
      card("CAT_SLEEPY"),
      card("CAT_ALIEN"),
    ];
    g.hands["a"] = [...five];
    g.discard = [card("SKIP")];
    const res = applyAction(g, "a", {
      type: "PLAY_COMBO",
      cardIds: five.map((c) => c.id),
      requestedType: "SKIP",
    });
    expect(res.ok).toBe(true);
    expect(res.state.hands["a"].some((c) => c.type === "SKIP")).toBe(true);
    expect(res.state.discard.some((c) => c.type === "SKIP")).toBe(false);
  });

  it("rejects a non-matching pair", () => {
    const g = controlled(["a", "b"]);
    const c1 = card("CAT_COOL");
    const c2 = card("CAT_HUNGRY");
    g.hands["a"] = [c1, c2];
    g.hands["b"] = [card("SKIP")];
    const res = applyAction(g, "a", { type: "PLAY_COMBO", cardIds: [c1.id, c2.id], targetId: "b" });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("PAIR_MUST_MATCH");
  });
});

describe("favor", () => {
  it("requires the target to give a chosen card", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("FAVOR")];
    const gift = card("SKIP");
    g.hands["b"] = [gift, card("ATTACK")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "FAVOR", targetId: "b" });
    expect(r1.state.status).toBe("AWAITING_FAVOR_RESPONSE");
    const r2 = applyAction(r1.state, "b", { type: "FAVOR_RESPOND", cardId: gift.id });
    expect(r2.state.status).toBe("IN_PROGRESS");
    expect(r2.state.currentPlayerId).toBe("a");
    expect(r2.state.hands["a"].some((c) => c.id === gift.id)).toBe(true);
    expect(r2.state.hands["b"].some((c) => c.id === gift.id)).toBe(false);
  });
});
