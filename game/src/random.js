// Seeded randomness. The game never calls bare Math.random(): the same seed
// always grows the same vale, spawns the same wolves and stages the same
// screenshots, which is what makes the staged scenes reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One RNG per system, so a change in one system never reshuffles the others. */
export function makeRngs(seed) {
  return {
    terrain: mulberry32(seed * 31 + 7),
    loot: mulberry32(seed * 17 + 3),
    wolves: mulberry32(seed * 13 + 11),
    fx: mulberry32(seed * 7 + 5),
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

/** Deterministic hash of two integers, for per-tile visual variation. */
export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
