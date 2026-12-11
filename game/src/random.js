// random.js — one tiny seeded generator, so a seed always builds the same pass.
// mulberry32: small, fast, deterministic. Everything random in the game (map,
// quests, combat rolls) draws from one instance seeded by the run's seed.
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

/** A small helper bundle around one generator: ints, picks, shuffles, rolls. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    /** Dice roll: n dice of `sides`, summed. */
    roll(n, sides) {
      let total = 0;
      for (let i = 0; i < n; i += 1) total += 1 + Math.floor(next() * sides);
      return total;
    },
  };
}
