// main.js — the game's heartbeat: build the world, run the frame loop, take
// keyboard input, and turn every action into feedback in three channels
// (motion, colour, time). Juice is cosmetic only: it never changes an outcome.
import { CANVAS_W, CANVAS_H, TILE, MAP_X, MAP_Y } from './config.js';
import { createWorld, act, SCREEN_TITLE, SCREEN_PLAY } from './world.js';
import { draw, makeParticles, makeFloaters } from './render.js';
import { keyToAction, isStartKey, isRestartKey } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : (Date.now() % 100000) + 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fx = {
  trauma: 0,
  particles: makeParticles(),
  floaters: makeFloaters(),
  hitStopUntil: 0,
  enabled: !reduceMotion,
};

let state = createWorld(seed);
state.log.push('The mountain calls. Climb, climber.');
state.log.push(state.clue);

if (shot) {
  const staged = stageShot(shot, state);
  if (staged) state = staged;
}

function tileCenter(x, y) {
  return { x: MAP_X + x * TILE + TILE / 2, y: MAP_Y + y * TILE + TILE / 2 };
}

/** Turn an action's result into visible feedback. */
function juice(result) {
  if (!result || !fx.enabled) return;
  const now = performance.now();
  if (result.kind === 'attack') {
    fx.trauma = Math.min(1, fx.trauma + 0.45);
    const c = tileCenter(result.x, result.y);
    fx.particles.spawn(c.x, c.y, '*', '#ff7a59', 10, 90);
    fx.hitStopUntil = now + 70;
  } else if (result.kind === 'pickup') {
    const c = tileCenter(result.x, result.y);
    fx.particles.spawn(c.x, c.y, '+', '#4dd8ff', 12, 70);
    fx.floaters.add(c.x, c.y - 10, result.item === 'relic' ? 'THE RELIC!' : 'picked up', '#4dd8ff');
  } else if (result.kind === 'heal') {
    const c = tileCenter(state.player.x, state.player.y);
    fx.particles.spawn(c.x, c.y, '+', '#58c472', 8, 50);
    fx.floaters.add(c.x, c.y - 10, '+HP', '#58c472');
  } else if (result.kind === 'throw') {
    fx.trauma = Math.min(1, fx.trauma + 0.2);
    const c = tileCenter(result.x, result.y);
    fx.particles.spawn(c.x, c.y, '.', '#d7dde8', 6, 120);
  } else if (result.kind === 'quest') {
    fx.trauma = Math.min(1, fx.trauma + 0.6);
    const c = tileCenter(state.player.x, state.player.y);
    fx.particles.spawn(c.x, c.y, '*', '#e8b93c', 24, 110);
    fx.hitStopUntil = now + 110;
  }
  if (state.lastHit && state.lastHit.cause !== 'player') {
    const c = tileCenter(state.player.x, state.player.y);
    fx.floaters.add(c.x, c.y - 12, `-${state.lastHit.amount}`, '#e5534b');
    fx.trauma = Math.min(1, fx.trauma + 0.35);
  }
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
    event.preventDefault();
  }
  if (state.screen === SCREEN_TITLE) {
    if (isStartKey(event.key)) {
      state.screen = SCREEN_PLAY;
      state.log.push('You shoulder your pack and step onto the trail.');
    }
    return;
  }
  if (state.over) {
    if (isRestartKey(event.key)) {
      const next = createWorld((Date.now() % 100000) + 1);
      next.log.push('A new mountain. The same call.');
      next.screen = SCREEN_PLAY;
      state = next;
    }
    return;
  }
  if (isRestartKey(event.key)) {
    const next = createWorld((Date.now() % 100000) + 1);
    next.log.push('You turn back and start again.');
    next.screen = SCREEN_PLAY;
    state = next;
    return;
  }
  const action = keyToAction(event.key);
  if (!action) return;
  const result = act(state, action);
  juice(result);
});

// Ambient snow: a few flakes drift over the map whether or not the player moves.
const flakes = [];
for (let i = 0; i < 60; i += 1) {
  flakes.push({
    x: Math.random() * CANVAS_W,
    y: Math.random() * CANVAS_H,
    s: 0.5 + Math.random() * 1.2,
    v: 12 + Math.random() * 20,
  });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (fx.enabled) {
    fx.trauma = Math.max(0, fx.trauma - dt * 1.6);
    fx.particles.update(dt);
    fx.floaters.update(dt);
  }
  // Hit-stop: freeze the world for a beat after a big impact.
  if (now < fx.hitStopUntil) {
    draw(ctx, state, time, fx);
    requestAnimationFrame(frame);
    return;
  }
  draw(ctx, state, time, fx);
  if (fx.enabled) {
    ctx.fillStyle = 'rgba(207,230,255,0.5)';
    ctx.font = '12px "Courier New", monospace';
    for (const f of flakes) {
      f.y += f.v * dt;
      f.x += Math.sin(time + f.y * 0.02) * 8 * dt;
      if (f.y > CANVAS_H) {
        f.y = -4;
        f.x = Math.random() * CANVAS_W;
      }
      ctx.fillText('.', f.x, f.y);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
