import { describe, it, expect } from "vitest";
import { applyAction } from "../game-actions";
import { controlled, card } from "./_setup";

describe("drawing and turn progression", () => {
  it("drawing a safe card adds it to hand and passes the turn", () => {
    const g = controlled(["a", "b"]);
    g.deck = [card("SKIP")];
    const res = applyAction(g, "a", { type: "DRAW_CARD" });
    expect(res.ok).toBe(true);
    expect(res.state.hands["a"].length).toBe(1);
    expect(res.state.currentPlayerId).toBe("b");
    expect(res.state.turnsRemaining).toBe(1);
  });

  it("rejects drawing out of turn", () => {
    const g = controlled(["a", "b"]);
    g.deck = [card("SKIP")];
    const res = applyAction(g, "b", { type: "DRAW_CARD" });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("NOT_YOUR_TURN");
    // original state is unchanged
    expect(res.state.currentPlayerId).toBe("a");
  });
});

describe("skip", () => {
  it("ends the turn without drawing", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SKIP")];
    g.deck = [card("ATTACK")];
    const res = applyAction(g, "a", { type: "PLAY_CARD", cardType: "SKIP" });
    expect(res.ok).toBe(true);
    expect(res.state.currentPlayerId).toBe("b");
    expect(res.state.deck.length).toBe(1); // nothing drawn
  });
});

describe("attack", () => {
  it("passes two turns to the next player (non-stacking option)", () => {
    const g = controlled(["a", "b"]);
    g.settings.houseRules.attackStacks = false;
    g.hands["a"] = [card("ATTACK")];
    g.deck = [card("SKIP"), card("SKIP"), card("SKIP")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "ATTACK" });
    expect(r1.state.currentPlayerId).toBe("b");
    expect(r1.state.turnsRemaining).toBe(2);
    // b draws once: still b's turn
    const r2 = applyAction(r1.state, "b", { type: "DRAW_CARD" });
    expect(r2.state.currentPlayerId).toBe("b");
    expect(r2.state.turnsRemaining).toBe(1);
    // b draws again: passes back to a
    const r3 = applyAction(r2.state, "b", { type: "DRAW_CARD" });
    expect(r3.state.currentPlayerId).toBe("a");
  });

  it("stacks turns by default (2 -> 4)", () => {
    const g = controlled(["a", "b", "c"]); // attackStacks defaults to true
    g.hands["a"] = [card("ATTACK")];
    g.hands["b"] = [card("ATTACK")];
    g.deck = [card("SKIP"), card("SKIP"), card("SKIP"), card("SKIP"), card("SKIP")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "ATTACK" });
    expect(r1.state.currentPlayerId).toBe("b");
    expect(r1.state.turnsRemaining).toBe(2);
    const r2 = applyAction(r1.state, "b", { type: "PLAY_CARD", cardType: "ATTACK" });
    expect(r2.state.currentPlayerId).toBe("c");
    expect(r2.state.turnsRemaining).toBe(4);
  });
});

describe("exploding kitten and defuse", () => {
  it("defuse -> place on top -> the kitten is back on top", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("DEFUSE")];
    g.deck = [card("EXPLODING_KITTEN"), card("SKIP")];
    const r1 = applyAction(g, "a", { type: "DRAW_CARD" });
    expect(r1.state.status).toBe("AWAITING_DEFUSE");
    const r2 = applyAction(r1.state, "a", { type: "DEFUSE", use: true });
    expect(r2.state.status).toBe("AWAITING_KITTEN_PLACEMENT");
    expect(r2.state.hands["a"].filter((c) => c.type === "DEFUSE").length).toBe(0);
    const r3 = applyAction(r2.state, "a", { type: "PLACE_KITTEN", position: 0 });
    expect(r3.state.deck[0].type).toBe("EXPLODING_KITTEN");
    expect(r3.state.status).toBe("IN_PROGRESS");
    expect(r3.state.currentPlayerId).toBe("b"); // the draw ended a's turn
  });

  it("eliminates a player with no defuse and declares the winner", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [];
    g.deck = [card("EXPLODING_KITTEN")];
    const res = applyAction(g, "a", { type: "DRAW_CARD" });
    expect(res.state.players.find((p) => p.id === "a")!.alive).toBe(false);
    expect(res.state.status).toBe("FINISHED");
    expect(res.state.winnerId).toBe("b");
  });

  it("lets a player decline a defuse and explode", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("DEFUSE")];
    g.deck = [card("EXPLODING_KITTEN")];
    const r1 = applyAction(g, "a", { type: "DRAW_CARD" });
    const r2 = applyAction(r1.state, "a", { type: "DEFUSE", use: false });
    expect(r2.state.players.find((p) => p.id === "a")!.alive).toBe(false);
    expect(r2.state.status).toBe("FINISHED");
  });
});
