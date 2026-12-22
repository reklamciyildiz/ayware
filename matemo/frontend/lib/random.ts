/**
 * A small seeded generator (mulberry32). The same seed gives the same numbers, so a saved game resumes on the same
 * question it was left on.
 */
export interface Random {
  next(): number;
  /** An integer in [min, max), like Kotlin's `nextInt(from, until)`. */
  int(min: number, max: number): number;
  shuffle<T>(items: readonly T[]): T[];
}

export function createRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min)),
    shuffle(items) {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/** One 32-bit seed from several numbers (a game seed and the question's place in it). */
export function mixSeed(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    // Seeds are timestamps, bigger than 32 bits: both halves count.
    for (const word of [part >>> 0, Math.floor(part / 4294967296) >>> 0]) {
      h ^= word;
      h = Math.imul(h, 16777619);
      h ^= h >>> 13;
    }
  }
  return h >>> 0;
}
