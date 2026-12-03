// A tiny seeded random generator (mulberry32): the same seed always makes
// the same world, which is what makes the screenshot scenes reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random in [min, max) from a generator made by mulberry32. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] from a generator made by mulberry32. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
