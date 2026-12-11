// render.js — draws the whole game on one canvas: the ASCII map, the side panel
// (seed, region, quest, clue, gear), the message log, and the title/win/death
// screens. It also owns the cosmetic juice: particles, floating numbers, shake.
import {
  TILE, COLS, ROWS, CANVAS_W, CANVAS_H, MAP_X, MAP_Y, PANEL_X, PANEL_W, LOG_Y,
  FONT, FONT_BIG, FONT_SMALL, REGIONS, COLORS, TILES, DARK_RADIUS, TORCH_RADIUS, VIEW_RADIUS, CREDITS,
} from './config.js';
import { GEAR, hasGear, packWeight } from './gear.js';
import { regionAt, currentRegion, adjacentFoe } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_DEAD = 'dead';

const TILE_COLORS = {
  [TILES.WALL]: COLORS.wall,
  [TILES.FLOOR]: COLORS.floor,
  [TILES.GRASS]: COLORS.grass,
  [TILES.PINE]: COLORS.pine,
  [TILES.SNOW]: COLORS.snow,
  [TILES.STREAM]: COLORS.stream,
  [TILES.BRIDGE]: COLORS.bridge,
  [TILES.VOID]: '#000000',
  [TILES.RUBBLE]: COLORS.rubble,
  [TILES.SHRINE]: COLORS.shrine,
  [TILES.CAMP]: COLORS.camp,
  [TILES.CAIRN]: COLORS.cairn,
};

/** Pooled particles: a fixed array, recycled, never allocated per frame. */
export function makeParticles(max = 220) {
  const pool = [];
  for (let i = 0; i < max; i += 1) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, char: '*', color: '#ffffff', size: 1 });
  }
  return {
    pool,
    spawn(x, y, char, color, count, speed) {
      let made = 0;
      for (const p of pool) {
        if (made >= count) break;
        if (p.alive) continue;
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        p.alive = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(a) * v;
        p.vy = Math.sin(a) * v - speed * 0.4;
        p.life = p.maxLife = 0.5 + Math.random() * 0.5;
        p.char = char;
        p.color = color;
        p.size = 0.8 + Math.random() * 0.7;
        made += 1;
      }
    },
    update(dt) {
      for (const p of pool) {
        if (!p.alive) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.alive = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 30 * dt;
      }
    },
    draw(ctx) {
      for (const p of pool) {
        if (!p.alive) continue;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.font = `${Math.round(14 * p.size)}px "Courier New", monospace`;
        ctx.fillText(p.char, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    },
  };
}

/** Floating damage/heal numbers that rise and fade. */
export function makeFloaters() {
  const list = [];
  return {
    list,
    add(x, y, text, color) {
      list.push({ x, y, text, color, life: 1 });
      if (list.length > 24) list.shift();
    },
    update(dt) {
      for (const f of list) {
        f.life -= dt * 0.9;
        f.y -= 22 * dt;
      }
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].life <= 0) list.splice(i, 1);
      }
    },
    draw(ctx) {
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.textAlign = 'center';
      for (const f of list) {
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    },
  };
}

function tileXY(x, y) {
  return { px: MAP_X + x * TILE + TILE / 2, py: MAP_Y + y * TILE + TILE / 2 };
}

function drawMap(ctx, state, time) {
  const p = state.player;
  const inDarkCave = regionAt(p.x, p.y) === 6 && !hasGear(state, 'torch');
  // The pass is open ground: you see it all — only the dark cave limits sight.
  const radius = inDarkCave ? DARK_RADIUS : VIEW_RADIUS;
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = state.tiles[y][x];
      const dx = Math.abs(x - p.x);
      const dy = Math.abs(y - p.y);
      const dark = dx + dy > radius;
      ctx.fillStyle = dark ? '#05070a' : (TILE_COLORS[t] ?? COLORS.floor);
      ctx.fillText(dark ? ' ' : t, MAP_X + x * TILE + 3, MAP_Y + y * TILE + 13);
    }
  }
  // Region numbers, faint, at each region's top-left corner.
  ctx.fillStyle = 'rgba(125,138,160,0.55)';
  ctx.font = FONT_SMALL;
  for (let id = 1; id <= 9; id += 1) {
    const c = (id - 1) % 3;
    const r = Math.floor((id - 1) / 3);
    ctx.fillText(`${id}`, MAP_X + c * 19 * TILE + 4, MAP_Y + r * 13 * TILE + 12);
  }
  ctx.font = FONT;
  // Items on the ground.
  for (const item of state.items) {
    if (item.taken) continue;
    const { px, py } = tileXY(item.x, item.y);
    const bob = Math.sin(time * 2 + item.x) * 1.5;
    ctx.fillStyle = item.id === 'relic' ? COLORS.gold : COLORS.item;
    ctx.fillText(GEAR[item.id].glyph, px - 5, py + 5 + bob);
  }
  // Enemies, with a little squash on the turn they were hit.
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const { px, py } = tileXY(e.x, e.y);
    ctx.fillStyle = e.kind === 'beast' ? COLORS.boss : COLORS.enemy;
    ctx.fillText(e.glyph, px - 5, py + 5);
    if (e.hp < e.maxHp) {
      ctx.fillStyle = '#333';
      ctx.fillRect(px - 8, py - 12, 16, 3);
      ctx.fillStyle = COLORS.hp;
      ctx.fillRect(px - 8, py - 12, 16 * (e.hp / e.maxHp), 3);
    }
  }
  // The climber, flashing white for a beat after a hit.
  const { px, py } = tileXY(p.x, p.y);
  const flashed = state.lastHit && state.lastHit.cause !== 'player' && (time - state.lastHit.turn * 0.4) < 0.12;
  ctx.fillStyle = flashed ? '#ffffff' : COLORS.player;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText('@', px - 5, py + 5);
  ctx.font = FONT;
  // Torch flicker: a warm halo when the torch is carried.
  if (hasGear(state, 'torch')) {
    const flicker = 0.05 + Math.sin(time * 9) * 0.015 + Math.sin(time * 23) * 0.01;
    ctx.fillStyle = `rgba(255,180,60,${flicker})`;
    ctx.beginPath();
    ctx.arc(px, py, 34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  const w = PANEL_W;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, 44, w, 640);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(x + 0.5, 44.5, w, 640);
  ctx.fillStyle = COLORS.text;
  ctx.font = FONT;
  let y = 66;

  ctx.fillStyle = COLORS.gold;
  ctx.fillText(`SEED ${state.seed}`, x + 12, y);
  y += 22;
  const region = currentRegion(state);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`REGION ${region}/9 — ${REGIONS[region - 1].name}`, x + 12, y);
  y += 20;
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  y = wrapText(ctx, REGIONS[region - 1].blurb, x + 12, y, w - 24, 16);
  ctx.font = FONT;

  y += 10;
  ctx.fillStyle = COLORS.quest;
  ctx.fillText('QUEST', x + 12, y);
  y += 20;
  ctx.fillStyle = state.questDone ? COLORS.heal : COLORS.text;
  y = wrapText(ctx, `${state.quest.verb} — ${state.quest.noun}${state.questDone ? ' ✓ DONE' : ''}`, x + 12, y, w - 24, 18);
  y += 6;
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  y = wrapText(ctx, state.clue, x + 12, y, w - 24, 16);
  ctx.font = FONT;

  y += 10;
  ctx.fillStyle = COLORS.quest;
  ctx.fillText('GEAR', x + 12, y);
  y += 20;
  ctx.fillStyle = COLORS.text;
  if (state.pack.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('(empty pockets)', x + 12, y);
    y += 20;
  }
  for (const item of state.pack) {
    const def = GEAR[item.id];
    ctx.fillStyle = item.id === 'relic' ? COLORS.gold : COLORS.item;
    ctx.fillText(`${def.glyph} ${def.name}`, x + 12, y);
    y += 18;
  }
  const weight = packWeight(state);
  ctx.fillStyle = weight > 5 ? COLORS.hp : COLORS.dim;
  ctx.font = FONT_SMALL;
  y = wrapText(ctx, `Weight ${weight}/5${weight > 5 ? ' — OVERBURDENED, slow steps' : ''}`, x + 12, y + 2, w - 24, 16);
  ctx.font = FONT;
  y += 12;

  ctx.fillStyle = COLORS.quest;
  ctx.fillText('CLIMBER', x + 12, y);
  y += 20;
  const p = state.player;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`HP ${p.hp}/${p.maxHp}`, x + 12, y);
  ctx.fillStyle = '#333';
  ctx.fillRect(x + 96, y - 11, 180, 10);
  ctx.fillStyle = p.hp > p.maxHp * 0.4 ? COLORS.heal : COLORS.hp;
  ctx.fillRect(x + 96, y - 11, 180 * (p.hp / p.maxHp), 10);
  y += 22;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Turn ${state.turns} · Slain ${state.kills}`, x + 12, y);
  y += 20;
  y = wrapText(ctx, state.returning ? 'RETURNING — the pass has changed' : 'ASCENDING — the summit waits', x + 12, y, w - 24, 18);

  y += 28;
  ctx.fillStyle = COLORS.quest;
  ctx.fillText('KEYS', x + 12, y);
  y += 18;
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  const keys = ['Arrows / WASD — move (bump to attack)', 'Space — wait a turn', 'H — eat a Healing Herb', 'T — throw a stone (3 tiles, straight)', 'C — break the curse / rest at camp', 'R — new run (new seed)'];
  for (const k of keys) {
    ctx.fillText(k, x + 12, y);
    y += 16;
  }
  ctx.font = FONT;
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  y += 8;
  wrapText(ctx, CREDITS, x + 12, y, w - 24, 15);
  ctx.font = FONT;
}

function drawLog(ctx, state) {
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  const lines = state.log.slice(-2);
  lines.forEach((line, i) => {
    ctx.fillText(line, MAP_X, LOG_Y + i * 16);
  });
  ctx.font = FONT;
}

function drawEncounterBar(ctx, state) {
  const foe = adjacentFoe(state);
  if (!foe || state.over) return;
  const barY = MAP_Y + ROWS * TILE + 4;
  ctx.fillStyle = 'rgba(60,20,20,0.9)';
  ctx.fillRect(MAP_X, barY - 18, COLS * TILE, 22);
  ctx.fillStyle = '#ffb3a0';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText(
    `A ${foe.name} bars the way!  [bump] Attack   [T] Throw stone (no reply)   [H] Eat herb   [move away] Retreat`,
    MAP_X + 8, barY - 2,
  );
  ctx.font = FONT;
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = COLORS.text;
  ctx.font = FONT_BIG;
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 8, 30);
  ctx.font = FONT;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('an ASCII roguelike · nine regions · one quest · keyboard turns', 420, 28);
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(11,14,20,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = MAP_X + (COLS * TILE) / 2;
  ctx.fillStyle = COLORS.snow;
  ctx.font = 'bold 16px "Courier New", monospace';
  const art = [
    '        /\\',
    '       /  \\      /\\',
    '      /    \\    /  \\   /\\',
    '     /  /\\  \\  /    \\ /  \\',
    '    /  /  \\  \\/  /\\  \\    \\',
    '   /__/____\\__/____\\__\\____\\',
  ];
  art.forEach((line, i) => ctx.fillText(line, cx - 190, 150 + i * 20));
  ctx.fillStyle = COLORS.gold;
  ctx.font = FONT_BIG;
  ctx.textAlign = 'center';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', cx, 300);
  ctx.fillStyle = COLORS.text;
  ctx.font = FONT;
  ctx.fillText('An ASCII roguelike · nine regions · one quest', cx, 330);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Seed ${state.seed} · Quest: ${state.quest.verb} — ${state.quest.noun}`, cx, 356);
  const blink = Math.sin(time * 3) > -0.2;
  if (blink) {
    ctx.fillStyle = COLORS.player;
    ctx.fillText('Press ENTER to begin the climb', cx, 400);
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = FONT_SMALL;
  ctx.fillText('Arrows / WASD move · bump a foe to attack · H herb · T throw stone · C interact', cx, 440);
  ctx.fillText(state.clue, cx, 464);
  ctx.fillText(CREDITS, cx, 500);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(10,30,16,0.88)' : 'rgba(30,10,10,0.88)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = MAP_X + (COLS * TILE) / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.heal : COLORS.hp;
  ctx.font = FONT_BIG;
  ctx.fillText(won ? 'YOU MADE IT HOME' : 'THE MOUNTAIN KEEPS YOU', cx, 280);
  ctx.fillStyle = COLORS.text;
  ctx.font = FONT;
  ctx.fillText(state.outcome, cx, 320);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Seed ${state.seed} · ${state.quest.verb} — ${state.quest.noun}`, cx, 350);
  ctx.fillText(`${state.turns} turns · ${state.kills} slain`, cx, 374);
  const homeLine = won
    ? (state.quest.id === 'relic'
      ? 'The Sun Relic hangs above the campfire tonight.'
      : state.quest.id === 'curse'
        ? 'The shrine stands quiet. The mountain breathes again.'
        : 'No beast howls on the peak tonight.')
    : 'Press R to climb again — a new seed, a new mountain.';
  ctx.fillText(homeLine, cx, 404);
  ctx.font = FONT_SMALL;
  ctx.fillText(CREDITS, cx, 444);
  ctx.textAlign = 'left';
}

/** Draw one frame. `fx` carries trauma (shake), particles and floaters. */
export function draw(ctx, state, time, fx) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.save();
  if (fx && fx.trauma > 0) {
    const mag = fx.trauma * fx.trauma * 7;
    ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
  }
  drawTopBar(ctx, state);
  drawMap(ctx, state, time);
  drawPanel(ctx, state);
  drawLog(ctx, state);
  drawEncounterBar(ctx, state);
  if (fx) {
    fx.particles.draw(ctx);
    fx.floaters.draw(ctx);
  }
  ctx.restore();
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state, time);
  if (state.screen === SCREEN_WIN) drawEnd(ctx, state, true);
  if (state.screen === SCREEN_DEAD) drawEnd(ctx, state, false);
}
