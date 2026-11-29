// A small seeded random source (mulberry32). The yard draws every random
// choice from one of these, so a seed always grows the same yard — that is
// what makes the screenshot scenes repeatable, frame for frame.

/** A random source seeded by `seed`: next() returns a float in [0, 1). */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** A float in [min, max). */
    range: (min, max) => min + next() * (max - min),
    /** An integer in [min, max], both ends included. */
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    /** One item of the list. */
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}
