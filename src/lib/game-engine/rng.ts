// Deterministic, serializable PRNG so shuffles are reproducible in tests and
// survive serialization to the database. The production transport layer seeds
// it with cryptographically secure randomness (see secureSeed).

/** mulberry32: fast 32-bit PRNG. Returns [nextState, floatIn[0,1)]. */
export function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
  const value = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  return [t, value];
}

/** Returns [nextState, integer in [0, maxExclusive)]. */
export function nextInt(state: number, maxExclusive: number): [number, number] {
  const [s, v] = nextRandom(state);
  return [s, Math.floor(v * maxExclusive)];
}

/**
 * Fisher-Yates shuffle driven by the serializable PRNG.
 * Returns a new array and the advanced RNG state (does not mutate input).
 */
export function shuffle<T>(arr: readonly T[], rng: number): [T[], number] {
  const a = arr.slice();
  let state = rng;
  for (let i = a.length - 1; i > 0; i--) {
    let j: number;
    [state, j] = nextInt(state, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return [a, state];
}

/** A cryptographically secure 32-bit seed for a new game. */
export function secureSeed(): number {
  // globalThis.crypto is available in Node 18+, edge and browser runtimes.
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] | 0;
}
