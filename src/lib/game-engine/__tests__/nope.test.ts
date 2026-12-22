import { describe, it, expect } from "vitest";
import { applyAction } from "../game-actions";
import { controlled, card } from "./_setup";

describe("nope", () => {
  it("opens a response window only when an opponent holds a Nope", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SHUFFLE")];
    g.hands["b"] = [card("SKIP")]; // no nope
    g.deck = [card("ATTACK"), card("FAVOR")];
    const res = applyAction(g, "a", { type: "PLAY_CARD", cardType: "SHUFFLE" });
    // resolves immediately, no window
    expect(res.state.status).toBe("IN_PROGRESS");
    expect(res.state.pendingNope).toBeNull();
  });

  it("a single Nope cancels the action and does NOT end the turn", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("ATTACK")];
    g.hands["b"] = [card("NOPE")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "ATTACK" });
    expect(r1.state.status).toBe("AWAITING_NOPE_RESPONSE");
    expect(r1.state.currentPlayerId).toBe("a");
    const r2 = applyAction(r1.state, "b", { type: "PLAY_NOPE" });
    expect(r2.state.status).toBe("IN_PROGRESS");
    expect(r2.state.currentPlayerId).toBe("a"); // attack was cancelled
    expect(r2.state.hands["b"].some((c) => c.type === "NOPE")).toBe(false);
  });

  it("a Nope can be Noped (yup) so the action resolves", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("ATTACK"), card("NOPE")];
    g.hands["b"] = [card("NOPE")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "ATTACK" });
    const r2 = applyAction(r1.state, "b", { type: "PLAY_NOPE" });
    expect(r2.state.status).toBe("AWAITING_NOPE_RESPONSE"); // a may counter
    const r3 = applyAction(r2.state, "a", { type: "PLAY_NOPE" });
    // nopeCount = 2 (even) -> attack applies
    expect(r3.state.status).toBe("IN_PROGRESS");
    expect(r3.state.currentPlayerId).toBe("b");
    expect(r3.state.turnsRemaining).toBe(2);
  });

  it("passing resolves the window and applies the action", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("SHUFFLE")];
    g.hands["b"] = [card("NOPE")];
    g.deck = [card("SKIP"), card("ATTACK")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "SHUFFLE" });
    expect(r1.state.status).toBe("AWAITING_NOPE_RESPONSE");
    const r2 = applyAction(r1.state, "b", { type: "PASS_NOPE" });
    expect(r2.state.status).toBe("IN_PROGRESS");
    expect(r2.state.currentPlayerId).toBe("a"); // shuffle keeps a's turn
  });

  it("cannot Nope your own action", () => {
    const g = controlled(["a", "b"]);
    g.hands["a"] = [card("ATTACK"), card("NOPE")];
    g.hands["b"] = [card("NOPE")];
    const r1 = applyAction(g, "a", { type: "PLAY_CARD", cardType: "ATTACK" });
    const r2 = applyAction(r1.state, "a", { type: "PLAY_NOPE" });
    expect(r2.ok).toBe(false);
    expect(r2.error).toBe("CANNOT_NOPE_OWN_ACTION");
  });
});
