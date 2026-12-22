import { describe, it, expect } from "vitest";
import { buildActionCards } from "../deck";
import { shuffle, nextRandom } from "../rng";
import { createGame } from "../game-state";
import { applyAction } from "../game-actions";

describe("rng", () => {
  it("is deterministic for a given seed", () => {
    const a = nextRandom(42);
    const b = nextRandom(42);
    expect(a).toEqual(b);
  });

  it("shuffles reproducibly with the same seed and preserves the multiset", () => {
    const arr = Array.from({ length: 30 }, (_, i) => i);
    const [s1] = shuffle(arr, 7);
    const [s2] = shuffle(arr, 7);
    const [s3] = shuffle(arr, 8);
    expect(s1).toEqual(s2);
    expect(s1).not.toEqual(s3);
    expect([...s1].sort((x, y) => x - y)).toEqual(arr);
  });
});

describe("deck composition", () => {
  it("builds the 50-card action portion (26 actions + 24 cats)", () => {
    const deck = buildActionCards();
    expect(deck.length).toBe(50);
    const nopes = deck.filter((c) => c.type === "NOPE").length;
    expect(nopes).toBe(5);
    const cats = deck.filter((c) => c.type.startsWith("CAT_")).length;
    expect(cats).toBe(24);
    const catTypes = new Set(deck.filter((c) => c.type.startsWith("CAT_")).map((c) => c.type));
    expect(catTypes.size).toBe(6); // six distinct cat designs
    // 50 action + 4 Exploding Creatures + 6 Defuses = 60-card logical deck
    expect(deck.length + 4 + 6).toBe(60);
  });
});

describe("setup / dealAndStart", () => {
  it("deals correct hands, kittens, and defuses for 3 players", () => {
    const lobby = createGame({
      id: "g",
      players: ["a", "b", "c"].map((id) => ({ id, name: id, isBot: false })),
      seed: 123,
    });
    const res = applyAction(lobby, "a", { type: "START_GAME" });
    expect(res.ok).toBe(true);
    const s = res.state;

    // each player: 7 action cards + 1 defuse
    for (const id of ["a", "b", "c"]) {
      expect(s.hands[id].length).toBe(8);
      expect(s.hands[id].filter((c) => c.type === "DEFUSE").length).toBe(1);
      expect(s.hands[id].some((c) => c.type === "EXPLODING_KITTEN")).toBe(false);
    }
    // kittens in deck = players - 1
    expect(s.deck.filter((c) => c.type === "EXPLODING_KITTEN").length).toBe(2);
    // 3 players -> 2 additional defuses returned to the deck (1 of the 6 is excluded)
    const defusesInDeck = s.deck.filter((c) => c.type === "DEFUSE").length;
    expect(defusesInDeck).toBe(2);
    // deck size: 50 action - 21 dealt (29) + 2 returned defuses + 2 kittens
    expect(s.deck.length).toBe(33);
    expect(s.status).toBe("IN_PROGRESS");
    expect(s.currentPlayerId).toBe("a");
  });

  it("refuses to start below the minimum player count", () => {
    const lobby = createGame({ id: "g", players: [{ id: "a", name: "a", isBot: false }], seed: 1 });
    const res = applyAction(lobby, "a", { type: "START_GAME" });
    expect(res.ok).toBe(false);
    expect(res.error).toBe("NOT_ENOUGH_PLAYERS");
  });
});
