// Deterministic randomness for games whose state must replay identically on every client
// (card shuffles, for example). The generator state is a plain number kept inside the game state.

/** One step of mulberry32: returns a value in [0, 1) and the next generator state. */
export function rand(seed: number): [number, number] {
  const a = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}

/** Fisher–Yates shuffle driven by `seed`. Returns the shuffled copy and the next seed. */
export function shuffle<T>(xs: T[], seed: number): [T[], number] {
  const out = [...xs];
  let s = seed;
  for (let i = out.length - 1; i > 0; i--) {
    const [r, n] = rand(s);
    s = n;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return [out, s];
}

/** Stable 32-bit hash of a string, e.g. a room code plus match number. */
export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h | 0;
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);
