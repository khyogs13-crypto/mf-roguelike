// input.js — keyboard to game actions. One job: translate a key into the
// action the world understands, and nothing else.
const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
};

/** Map a KeyboardEvent key to an action object, or null when it is not a game key. */
export function keyToAction(key) {
  if (MOVES[key]) {
    const [dx, dy] = MOVES[key];
    return { type: 'move', dx, dy };
  }
  if (key === ' ' || key === '.') return { type: 'wait' };
  if (key === 'h' || key === 'H') return { type: 'herb' };
  if (key === 't' || key === 'T') return { type: 'throw' };
  if (key === 'c' || key === 'C') return { type: 'interact' };
  return null;
}

/** True when the key starts the game from the title screen. */
export function isStartKey(key) {
  return key === 'Enter' || key === ' ';
}

/** True when the key asks for a fresh run. */
export function isRestartKey(key) {
  return key === 'r' || key === 'R';
}
