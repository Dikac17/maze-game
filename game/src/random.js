// random.js — small deterministic random helpers. A run seed plus a depth number
// always grows the same coral maze, which keeps screenshots reproducible and lets
// a player retry a depth they have already charted.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function randomInt(random, exclusiveMax) {
  return Math.floor(random() * exclusiveMax);
}

export function pickRandom(random, items) {
  return items[randomInt(random, items.length)];
}

export function shuffleInPlace(random, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(random, i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// A stable 0..1 hash for one maze cell, so coral speckles and anemones sit in
// exactly the same place every frame without storing decoration per cell.
export function cellHash(col, row, salt = 0) {
  let h = (col * 374761393 + row * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
