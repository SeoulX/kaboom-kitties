import { describe, it, expect } from "vitest";
import { applyAction } from "../game-actions";
import { chooseBotAction } from "../bots";
import { whoMustAct } from "../flow";
import { createGame, dealAndStart } from "../game-state";
import { controlled, card } from "./_setup";

describe("bot decisions", () => {
  it("uses a defuse when it draws a kitten", () => {
    const g = controlled(["bot", "b"]);
    g.players[0].isBot = true;
    g.players[0].botDifficulty = "NORMAL";
    g.hands["bot"] = [card("DEFUSE")];
    g.pendingDefuse = { playerId: "bot", kitten: card("EXPLODING_KITTEN") };
    g.status = "AWAITING_DEFUSE";
    const action = chooseBotAction(g, "bot");
    expect(action).toEqual({ type: "DEFUSE", use: true });
  });

  it("returns a legal action on its own turn that the engine accepts", () => {
    const g = controlled(["bot", "b"]);
    g.players[0].isBot = true;
    g.hands["bot"] = [];
    g.deck = [card("SKIP"), card("ATTACK")];
    const action = chooseBotAction(g, "bot");
    expect(action).not.toBeNull();
    const res = applyAction(g, "bot", action!);
    expect(res.ok).toBe(true);
  });
});

describe("full bot-vs-bot game (integration)", () => {
  it("plays to completion and produces exactly one winner", () => {
    let state = createGame({
      id: "g",
      players: [
        { id: "x", name: "X", isBot: true, botDifficulty: "HARD" },
        { id: "y", name: "Y", isBot: true, botDifficulty: "NORMAL" },
        { id: "z", name: "Z", isBot: true, botDifficulty: "EASY" },
      ],
      seed: 999,
    });
    dealAndStart(state);

    let guard = 0;
    while (state.status !== "FINISHED" && guard++ < 5000) {
      const actors = whoMustAct(state);
      if (actors.length === 0) break;
      const actorId = actors[0];
      const action = chooseBotAction(state, actorId);
      if (!action) break;
      const res = applyAction(state, actorId, action);
      // Every bot action the engine is waiting on must be legal.
      expect(res.ok).toBe(true);
      state = res.state;
    }

    expect(state.status).toBe("FINISHED");
    expect(state.winnerId).not.toBeNull();
    expect(state.players.filter((p) => p.alive).length).toBe(1);
    expect(guard).toBeLessThan(5000);
  });
});
