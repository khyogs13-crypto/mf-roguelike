// shots.js — the staged scenes behind ?shot=start|play|return|end.
// Each scene plays the real rules forward from a fresh world with a simple
// autopilot (breadth-first path to the next goal, bump-attack what blocks it,
// eat a herb when hurt), so every frame is what a short game really looks like
// and the same seed always gives the same frame.
import { act, findPath, enemyAt, itemAt, SCREEN_TITLE, SCREEN_PLAY, SCREEN_WIN, SCREEN_DEAD } from './world.js';
import { hasGear } from './gear.js';

const MAX_STEPS = 4000;

/** The next tile the autopilot wants: the gear, in ascent order, then the quest, then camp. */
function nextGoal(state) {
  const order = ['cloak', 'torch', 'rope', 'herb', 'sword'];
  for (const id of order) {
    const item = state.items.find((i) => i.id === id && !i.taken);
    if (item) return { x: item.x, y: item.y, kind: 'item' };
  }
  if (state.quest.id === 'relic' && !state.questDone) {
    const relic = state.items.find((i) => i.id === 'relic' && !i.taken);
    if (relic) return { x: relic.x, y: relic.y, kind: 'item' };
  }
  if (state.quest.id === 'curse' && !state.questDone) {
    return { x: state.cairn.x, y: state.cairn.y, kind: 'shrine' };
  }
  if (state.quest.id === 'beast' && !state.questDone) {
    const boss = state.enemies.find((e) => e.kind === 'beast' && e.alive);
    if (boss) return { x: boss.x, y: boss.y, kind: 'boss' };
  }
  return { x: state.camp.x, y: state.camp.y, kind: 'camp' };
}

/** One autopilot step: heal when hurt, fight what stands next to you, else move on. */
function autopilotStep(state) {
  const p = state.player;
  if (p.hp <= 15 && hasGear(state, 'herb')) {
    act(state, { type: 'herb' });
    return;
  }
  // A foe next to you will hit you anyway — fight it instead of fleeing.
  const adjacent = state.enemies.find((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  if (adjacent) {
    act(state, { type: 'move', dx: adjacent.x - p.x, dy: adjacent.y - p.y });
    return;
  }
  // A foe in a straight line, two or three tiles off, is a free stone's throw.
  if (hasGear(state, 'stone')) {
    const lined = state.enemies.find((e) => e.alive
      && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 3
      && (e.x === p.x || e.y === p.y));
    if (lined) {
      act(state, { type: 'throw' });
      return;
    }
  }
  const goal = nextGoal(state);
  if (goal.kind === 'shrine' && Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y) <= 1) {
    act(state, { type: 'interact' });
    return;
  }
  if (goal.kind === 'boss' && Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y) === 1) {
    act(state, { type: 'move', dx: goal.x - p.x, dy: goal.y - p.y });
    return;
  }
  const path = findPath(state, goal.x, goal.y);
  if (path && path.length > 0) {
    const step = path[0];
    act(state, { type: 'move', dx: Math.sign(step.x - p.x), dy: Math.sign(step.y - p.y) });
    return;
  }
  // No path: step greedily toward the goal, bumping whatever stands there.
  const dx = Math.sign(goal.x - p.x);
  const dy = Math.sign(goal.y - p.y);
  const tries = Math.abs(goal.x - p.x) >= Math.abs(goal.y - p.y)
    ? [[dx, 0], [0, dy], [-dx, 0], [0, -dy]]
    : [[0, dy], [dx, 0], [0, -dy], [-dx, 0]];
  for (const [mx, my] of tries) {
    if (mx === 0 && my === 0) continue;
    const foe = enemyAt(state, p.x + mx, p.y + my);
    if (foe) {
      act(state, { type: 'move', dx: mx, dy: my });
      return;
    }
  }
  act(state, { type: 'wait' });
}

/** Drive the autopilot until `stop(state, steps)` is true, or the run ends. */
function drive(state, stop) {
  state.screen = SCREEN_PLAY;
  let steps = 0;
  while (steps < MAX_STEPS && !state.over) {
    autopilotStep(state);
    steps += 1;
    if (stop(state, steps)) break;
  }
  return state;
}

/**
 * Set the world to the named scene and return the state to draw.
 * start: the title screen over a fresh pass.
 * play: mid-climb, a foe adjacent, the encounter choice showing.
 * return: the quest done, a few steps into the changed pass on the way home.
 * end: the run's end — home at the campfire, quest complete.
 */
export function stageShot(name, state) {
  if (name === 'start') {
    state.screen = SCREEN_TITLE;
    return state;
  }
  if (name === 'play') {
    return drive(state, (s) => {
      const p = s.player;
      return s.enemies.some((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1)
        && s.turns >= 12;
    });
  }
  if (name === 'return') {
    drive(state, (s) => s.questDone);
    if (!state.questDone) return state;
    const back = state.turns;
    drive(state, (s) => s.turns >= back + 4);
    return state;
  }
  if (name === 'end') {
    drive(state, () => false);
    return state;
  }
  state.screen = SCREEN_TITLE;
  return state;
}
