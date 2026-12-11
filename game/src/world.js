// world.js — the mountain pass itself: nine seeded regions, the quest, the gear,
// the creatures, and one keyboard turn at a time. No drawing here, no input here:
// this file only knows the state of the run and what a turn does to it.
import { COLS, ROWS, REGIONS, QUESTS, TILES, PLAYER_MAX_HP, BLIZZARD_DAMAGE, PACK_LIMIT_WEIGHT } from './config.js';
import { makeRng } from './random.js';
import { GEAR, hasGear, packWeight, playerDamage, damageTaken, HERB_HEAL, STONE_DAMAGE, STONE_RANGE } from './gear.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_DEAD = 'dead';

// Region cells: a 3x3 grid of 19x13 cells across the 59x40 map.
const CELL_W = 19;
const CELL_H = 13;

/** Which region (1..9) holds tile (x, y). */
export function regionAt(x, y) {
  const c = Math.min(2, Math.max(0, Math.floor(x / CELL_W)));
  const r = Math.min(2, Math.max(0, Math.floor(y / CELL_H)));
  return r * 3 + c + 1;
}

/** The rectangle of one region's cell, inset by one tile of rock. */
export function regionRect(id) {
  const c = (id - 1) % 3;
  const r = Math.floor((id - 1) / 3);
  return { x0: c * CELL_W + 1, y0: r * CELL_H + 1, x1: (c + 1) * CELL_W - 1, y1: (r + 1) * CELL_H - 1 };
}

const ENEMY_KINDS = {
  goat: { glyph: 'g', name: 'mountain goat', hp: 5, dmg: [1, 2], chase: 0, xp: 1 },
  wolf: { glyph: 'w', name: 'snow wolf', hp: 8, dmg: [2, 3], chase: 6, xp: 2 },
  troll: { glyph: 't', name: 'rock troll', hp: 12, dmg: [2, 3], chase: 5, xp: 3 },
  beast: { glyph: 'B', name: 'Beast of the Peak', hp: 24, dmg: [3, 5], chase: 8, xp: 10 },
};

/** Build a fresh run from a seed. Every placement below is drawn from the seed. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[seed % QUESTS.length];
  const tiles = [];
  for (let y = 0; y < ROWS; y += 1) {
    tiles.push(new Array(COLS).fill(TILES.WALL));
  }

  // Carve one room per region, then corridors between neighbours.
  const rooms = [];
  for (let id = 1; id <= 9; id += 1) {
    const cell = regionRect(id);
    const w = rng.int(9, cell.x1 - cell.x0 - 1);
    const h = rng.int(6, cell.y1 - cell.y0 - 1);
    const x0 = cell.x0 + rng.int(0, cell.x1 - cell.x0 - w);
    const y0 = cell.y0 + rng.int(0, cell.y1 - cell.y0 - h);
    const room = { id, x0, y0, x1: x0 + w, y1: y0 + h };
    rooms.push(room);
    for (let y = room.y0; y <= room.y1; y += 1) {
      for (let x = room.x0; x <= room.x1; x += 1) tiles[y][x] = TILES.FLOOR;
    }
  }
  const corridorTiles = [];
  function corridor(a, b) {
    let x = Math.floor((a.x0 + a.x1) / 2);
    let y = Math.floor((a.y0 + a.y1) / 2);
    const bx = Math.floor((b.x0 + b.x1) / 2);
    const by = Math.floor((b.y0 + b.y1) / 2);
    while (x !== bx) {
      tiles[y][x] = TILES.FLOOR;
      corridorTiles.push({ x, y });
      x += Math.sign(bx - x);
    }
    while (y !== by) {
      tiles[y][x] = TILES.FLOOR;
      corridorTiles.push({ x, y });
      y += Math.sign(by - y);
    }
    tiles[by][bx] = TILES.FLOOR;
  }
  for (let id = 1; id <= 9; id += 1) {
    if (id % 3 !== 0) corridor(rooms[id - 1], rooms[id]);
    if (id <= 6) corridor(rooms[id - 1], rooms[id + 2]);
  }

  // Theme the regions: grass and pines, scree, snowdrifts, the chasm, the dark.
  // Nothing is ever scattered onto a corridor tile: the pass must stay crossable.
  const corridorKeys = new Set(corridorTiles.map((t) => `${t.x},${t.y}`));
  for (const room of rooms) {
    corridorKeys.add(`${Math.floor((room.x0 + room.x1) / 2)},${Math.floor((room.y0 + room.y1) / 2)}`);
  }
  const scatter = (id, glyph, count, onlyFloor = true) => {
    const cell = regionRect(id);
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < 400) {
      guard += 1;
      const x = rng.int(cell.x0, cell.x1);
      const y = rng.int(cell.y0, cell.y1);
      if (onlyFloor && tiles[y][x] !== TILES.FLOOR) continue;
      if (corridorKeys.has(`${x},${y}`)) continue;
      tiles[y][x] = glyph;
      placed += 1;
    }
  };
  scatter(1, TILES.GRASS, 14);
  scatter(2, TILES.PINE, 16, false);
  scatter(2, TILES.GRASS, 12);
  scatter(3, TILES.WALL, 10, false);
  scatter(4, TILES.SNOW, 22);
  scatter(4, TILES.STREAM, 6);
  scatter(6, TILES.WALL, 12, false);
  scatter(7, TILES.GRASS, 8);
  scatter(8, TILES.WALL, 12, false);
  scatter(9, TILES.SNOW, 14);

  // The chasm: a band of void across region 5. Every corridor that crosses the
  // band stays open as rope bridge, so the pass is always crossable (with rope).
  const chasmY = regionRect(5).y0 + 5;
  for (let x = regionRect(5).x0; x <= regionRect(5).x1; x += 1) {
    if (tiles[chasmY][x] !== TILES.FLOOR) continue;
    tiles[chasmY][x] = corridorKeys.has(`${x},${chasmY}`) ? TILES.BRIDGE : TILES.VOID;
  }
  const bridgeX = Math.floor((regionRect(5).x0 + regionRect(5).x1) / 2);
  for (let x = bridgeX - 1; x <= bridgeX + 1; x += 1) {
    if (tiles[chasmY][x] === TILES.VOID) tiles[chasmY][x] = TILES.BRIDGE;
  }

  // Landmarks: the campfire, the shrine, the summit cairn.
  const camp = rooms[0];
  const campX = Math.floor((camp.x0 + camp.x1) / 2);
  const campY = Math.floor((camp.y0 + camp.y1) / 2);
  tiles[campY][campX] = TILES.CAMP;
  const shrine = rooms[6];
  const shrineX = Math.floor((shrine.x0 + shrine.x1) / 2);
  const shrineY = Math.floor((shrine.y0 + shrine.y1) / 2);
  tiles[shrineY][shrineX] = TILES.SHRINE;
  const summit = rooms[8];
  const cairnX = Math.floor((summit.x0 + summit.x1) / 2);
  const cairnY = Math.floor((summit.y0 + summit.y1) / 2);
  tiles[cairnY][cairnX] = TILES.CAIRN;

  // Reachable tiles from the campfire, counting the bridge as crossable:
  // gear and creatures only ever land on these, so nothing the run needs
  // can spawn sealed behind pines or rock.
  const reachable = new Set();
  {
    const blocked = new Set([TILES.WALL, TILES.PINE, TILES.VOID, TILES.RUBBLE]);
    const queue = [{ x: campX, y: campY }];
    reachable.add(`${campX},${campY}`);
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        if (reachable.has(`${nx},${ny}`)) continue;
        if (blocked.has(tiles[ny][nx])) continue;
        reachable.add(`${nx},${ny}`);
        queue.push({ x: nx, y: ny });
      }
    }
  }

  // Gear, placed where the clue says it is: cloak in the pines, torch on the
  // rocky trail, rope in the snowfield, sword and shield at the old shrine.
  const items = [];
  function placeItem(id, regionId, fixed = null) {
    const room = rooms[regionId - 1];
    let x;
    let y;
    if (fixed) {
      x = fixed.x;
      y = fixed.y;
    } else {
      let guard = 0;
      do {
        x = rng.int(room.x0, room.x1);
        y = rng.int(room.y0, room.y1);
        guard += 1;
      } while (!reachable.has(`${x},${y}`) && guard < 500);
      if (!reachable.has(`${x},${y}`)) {
        // Fall back to any reachable tile in the region's cell.
        const cell = regionRect(regionId);
        outer: for (let yy = cell.y0; yy <= cell.y1; yy += 1) {
          for (let xx = cell.x0; xx <= cell.x1; xx += 1) {
            if (reachable.has(`${xx},${yy}`)) { x = xx; y = yy; break outer; }
          }
        }
      }
    }
    items.push({ id, x, y, taken: false });
    return { x, y };
  }
  placeItem('cloak', 2);
  placeItem('torch', 3);
  placeItem('rope', 4);
  placeItem('sword', 7, { x: shrineX - 1, y: shrineY });
  placeItem('shield', 7, { x: shrineX + 1, y: shrineY });
  const herbSpots = [2, 3, 6, 8];
  for (const regionId of herbSpots) placeItem('herb', regionId);
  for (let i = 0; i < 5; i += 1) placeItem('stone', rng.int(2, 8));

  // The quest's target, always in region 9.
  let questTarget = null;
  if (quest.id === 'relic') {
    const spot = placeItem('relic', 9, { x: cairnX, y: cairnY - 1 });
    questTarget = { ...spot, kind: 'relic' };
  } else if (quest.id === 'curse') {
    questTarget = { x: cairnX, y: cairnY, kind: 'shrine' };
  }

  // Creatures: goats on the trail, wolves in the snow and the approach,
  // a troll guarding the shrine, and the beast itself on the summit.
  const enemies = [];
  function spawn(kind, regionId, fixed = null) {
    const room = rooms[regionId - 1];
    let x;
    let y;
    if (fixed) {
      x = fixed.x;
      y = fixed.y;
    } else {
      let guard = 0;
      do {
        x = rng.int(room.x0, room.x1);
        y = rng.int(room.y0, room.y1);
        guard += 1;
      } while (!reachable.has(`${x},${y}`) && guard < 500);
    }
    const def = ENEMY_KINDS[kind];
    enemies.push({ kind, glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp, x, y, alive: true });
    return enemies[enemies.length - 1];
  }
  spawn('goat', 3);
  spawn('goat', 3);
  spawn('goat', 2);
  spawn('wolf', 4);
  spawn('wolf', 4);
  spawn('wolf', 8);
  spawn('wolf', 8);
  spawn('troll', 7);
  spawn('troll', 8);
  let boss = null;
  if (quest.id === 'beast') {
    boss = spawn('beast', 9, { x: cairnX, y: cairnY - 1 });
  } else if (quest.id === 'curse') {
    spawn('troll', 9, { x: cairnX, y: cairnY - 1 });
  }

  const player = { x: campX, y: campY + 1, hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP };
  if (tiles[player.y][player.x] !== TILES.FLOOR) tiles[player.y][player.x] = TILES.FLOOR;

  const clue = quest.id === 'relic'
    ? 'Clue: the Sun Relic waits at the summit cairn, Region 9 — but the cloak hangs in the Pine Forest (Region 2).'
    : quest.id === 'curse'
      ? 'Clue: the Cursed Shrine stands at the summit, Region 9 — press C beside it. The cloak hangs in the Pine Forest (Region 2).'
      : 'Clue: the Beast of the Peak nests at the summit, Region 9 — bring a blade from the Old Shrine (Region 7), and the cloak from the Pine Forest (Region 2) for the snowfield.';

  return {
    seed, rng, tiles, rooms, corridorTiles, items, enemies, boss, player,
    quest, questTarget, questDone: false, returning: false, changed: false,
    pack: [],
    camp: { x: campX, y: campY },
    cairn: { x: cairnX, y: cairnY },
    clue, turns: 0, kills: 0, log: [],
    screen: SCREEN_TITLE, over: false, outcome: '', deathCause: '',
    slowTurn: false, lastHit: null,
  };
}

/** Is (x, y) inside the map and walkable for the climber right now? */
export function walkable(state, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const t = state.tiles[y][x];
  if (t === TILES.WALL || t === TILES.PINE || t === TILES.VOID || t === TILES.RUBBLE) return false;
  if (t === TILES.BRIDGE && !hasGear(state, 'rope')) return false;
  return true;
}

/** The enemy standing on (x, y), if any and alive. */
export function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.alive && e.x === x && e.y === y) ?? null;
}

/** The item lying on (x, y), if any and not yet taken. */
export function itemAt(state, x, y) {
  return state.items.find((i) => !i.taken && i.x === x && i.y === y) ?? null;
}

function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

function dist(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** Breadth-first path from the climber to (tx, ty); null when unreachable. */
export function findPath(state, tx, ty) {
  const start = { x: state.player.x, y: state.player.y };
  if (start.x === tx && start.y === ty) return [];
  const key = (x, y) => `${x},${y}`;
  const prev = new Map([[key(start.x, start.y), null]]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (prev.has(key(nx, ny))) continue;
      if (nx === tx && ny === ty) {
        const path = [{ x: nx, y: ny }];
        let node = cur;
        while (node) {
          path.unshift({ x: node.x, y: node.y });
          node = prev.get(key(node.x, node.y));
        }
        return path.slice(1);
      }
      if (!walkable(state, nx, ny)) continue;
      if (enemyAt(state, nx, ny)) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** The pass changes behind the climber: rockfall, fresh wolves, worse weather. */
function changeThePass(state) {
  if (state.changed) return;
  state.changed = true;
  state.returning = true;
  // Rockfall: block corridor tiles, but never strand the climber — every block
  // is checked against a live path from the climber back to the campfire.
  const shuffled = state.rng.shuffle(state.corridorTiles.filter((t) => state.tiles[t.y][t.x] === TILES.FLOOR));
  let blocked = 0;
  for (const tile of shuffled) {
    if (blocked >= 3) break;
    if (tile.x === state.player.x && tile.y === state.player.y) continue;
    state.tiles[tile.y][tile.x] = TILES.RUBBLE;
    const stillThere = findPath(state, state.camp.x, state.camp.y);
    if (stillThere === null) {
      state.tiles[tile.y][tile.x] = TILES.FLOOR;
    } else {
      blocked += 1;
    }
  }
  // Fresh wolves move into the middle regions.
  const rooms = state.rooms;
  for (const regionId of [6, 7, 8]) {
    const room = rooms[regionId - 1];
    let x;
    let y;
    let guard = 0;
    do {
      x = state.rng.int(room.x0, room.x1);
      y = state.rng.int(room.y0, room.y1);
      guard += 1;
    } while (state.tiles[y][x] !== TILES.FLOOR && guard < 200);
    const def = ENEMY_KINDS.wolf;
    state.enemies.push({ kind: 'wolf', glyph: def.glyph, name: def.name, hp: def.hp, maxHp: def.hp, x, y, alive: true });
  }
  pushLog(state, 'The mountain stirs! A rockfall blocks the old trail — the pass has changed.');
  pushLog(state, 'Fresh wolves howl in the dark. Get back to Base Camp alive.');
}

function completeQuest(state) {
  state.questDone = true;
  if (state.quest.id === 'relic') pushLog(state, 'You lift the Sun Relic. It burns warm through your gloves.');
  if (state.quest.id === 'curse') pushLog(state, 'The curse breaks like ice in spring. The shrine goes quiet.');
  if (state.quest.id === 'beast') pushLog(state, 'The Beast of the Peak is driven out. The summit is yours.');
  pushLog(state, 'Now get back to Base Camp, Region 1 — alive.');
  changeThePass(state);
}

function killEnemy(state, enemy) {
  enemy.alive = false;
  state.kills += 1;
  pushLog(state, `You slay the ${enemy.name}! (${state.kills} slain)`);
  if (enemy.kind === 'beast') completeQuest(state);
}

function hurtPlayer(state, amount, cause) {
  const taken = damageTaken(state, amount);
  state.player.hp -= taken;
  state.lastHit = { amount: taken, cause, turn: state.turns };
  pushLog(state, `${cause} hits you for ${taken} HP.`);
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.screen = SCREEN_DEAD;
    state.over = true;
    state.deathCause = cause;
    state.outcome = `Died to ${cause.toLowerCase()} on turn ${state.turns}.`;
    pushLog(state, 'You fall. The mountain keeps you.');
  }
}

function enemyAct(state, enemy) {
  const def = ENEMY_KINDS[enemy.kind];
  const d = dist(enemy, state.player);
  if (d === 1) {
    const raw = state.rng.roll(1, def.dmg[1] - def.dmg[0] + 1) + def.dmg[0] - 1;
    hurtPlayer(state, raw, `The ${enemy.name}`);
    return;
  }
  if (def.chase > 0 && d <= def.chase) {
    // Step closer, one tile, preferring the axis with the bigger gap.
    const dx = Math.sign(state.player.x - enemy.x);
    const dy = Math.sign(state.player.y - enemy.y);
    const tries = Math.abs(state.player.x - enemy.x) >= Math.abs(state.player.y - enemy.y)
      ? [[dx, 0], [0, dy], [-dx, 0], [0, -dy]]
      : [[0, dy], [dx, 0], [0, -dy], [-dx, 0]];
    for (const [mx, my] of tries) {
      const nx = enemy.x + mx;
      const ny = enemy.y + my;
      if (nx === state.player.x && ny === state.player.y) continue;
      if (state.tiles[ny] && state.tiles[ny][nx] !== TILES.WALL && state.tiles[ny][nx] !== TILES.PINE
        && state.tiles[ny][nx] !== TILES.VOID && state.tiles[ny][nx] !== TILES.RUBBLE
        && !enemyAt(state, nx, ny)) {
        enemy.x = nx;
        enemy.y = ny;
        return;
      }
    }
  } else if (state.rng.chance(0.3)) {
    const [mx, my] = state.rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const nx = enemy.x + mx;
    const ny = enemy.y + my;
    if (state.tiles[ny] && walkable(state, nx, ny) && !enemyAt(state, nx, ny)
      && !(nx === state.player.x && ny === state.player.y)) {
      enemy.x = nx;
      enemy.y = ny;
    }
  }
}

/** After the climber acts: enemies move, the blizzard bites, the win is checked. */
function endTurn(state) {
  state.turns += 1;
  if (state.over) return;
  for (const enemy of state.enemies) {
    if (!enemy.alive || state.over) continue;
    enemyAct(state, enemy);
  }
  if (state.over) return;
  const region = regionAt(state.player.x, state.player.y);
  if (region === 4 && !hasGear(state, 'cloak')) {
    state.player.hp -= BLIZZARD_DAMAGE;
    pushLog(state, `The blizzard bites! (-${BLIZZARD_DAMAGE} HP)`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.screen = SCREEN_DEAD;
      state.over = true;
      state.deathCause = 'The blizzard';
      state.outcome = `Froze in the snowfield on turn ${state.turns}.`;
      pushLog(state, 'The cold takes you. The mountain keeps you.');
      return;
    }
  }
  if (state.questDone && state.player.x === state.camp.x && state.player.y === state.camp.y) {
    state.screen = SCREEN_WIN;
    state.over = true;
    state.outcome = `Quest complete in ${state.turns} turns, ${state.kills} creatures slain.`;
    pushLog(state, 'You made it home. The mountain lets you go — this time.');
  }
}

function bumpAttack(state, enemy) {
  const dmg = playerDamage(state, state.rng);
  enemy.hp -= dmg;
  state.lastHit = { amount: dmg, cause: 'player', turn: state.turns };
  pushLog(state, `You strike the ${enemy.name} for ${dmg} damage.`);
  if (enemy.hp <= 0) killEnemy(state, enemy);
  endTurn(state);
}

/** One keyboard action. Returns a short note for the juice layer, or null. */
export function act(state, action) {
  if (state.over) return null;
  const p = state.player;
  if (action.type === 'wait') {
    pushLog(state, 'You catch your breath.');
    endTurn(state);
    return { kind: 'wait' };
  }
  if (action.type === 'move') {
    // Overburdened climbers move every other turn.
    if (packWeight(state) > PACK_LIMIT_WEIGHT) {
      state.slowTurn = !state.slowTurn;
      if (state.slowTurn) {
        if (state.log[state.log.length - 1] !== 'Your pack is too heavy — you move slowly.') {
          pushLog(state, 'Your pack is too heavy — you move slowly.');
        }
        endTurn(state);
        return { kind: 'slow' };
      }
    }
    const nx = p.x + action.dx;
    const ny = p.y + action.dy;
    const foe = enemyAt(state, nx, ny);
    if (foe) {
      bumpAttack(state, foe);
      return { kind: 'attack', x: nx, y: ny };
    }
    if (!walkable(state, nx, ny)) {
      const t = state.tiles[ny]?.[nx];
      if (t === TILES.BRIDGE) pushLog(state, 'The rope bridge sways — you need a Climbing Rope to cross.');
      else if (t === TILES.VOID) pushLog(state, 'A black drop. No crossing here.');
      else if (t === TILES.RUBBLE) pushLog(state, 'Rubble from the rockfall blocks the way.');
      else pushLog(state, 'No passage that way.');
      return { kind: 'bump' };
    }
    p.x = nx;
    p.y = ny;
    const item = itemAt(state, nx, ny);
    if (item) {
      item.taken = true;
      state.pack.push({ id: item.id });
      const def = GEAR[item.id];
      pushLog(state, `Picked up ${def.name}. ${def.blurb}`);
      if (item.id === 'relic') completeQuest(state);
      endTurn(state);
      return { kind: 'pickup', x: nx, y: ny, item: item.id };
    }
    endTurn(state);
    return { kind: 'move', x: nx, y: ny };
  }
  if (action.type === 'herb') {
    const herb = state.pack.find((i) => i.id === 'herb');
    if (!herb) {
      pushLog(state, 'You carry no Healing Herb.');
      return { kind: 'bump' };
    }
    if (p.hp >= p.maxHp) {
      pushLog(state, 'You are already hale and whole.');
      return { kind: 'bump' };
    }
    state.pack.splice(state.pack.indexOf(herb), 1);
    p.hp = Math.min(p.maxHp, p.hp + HERB_HEAL);
    pushLog(state, `You chew a Healing Herb. +${HERB_HEAL} HP.`);
    endTurn(state);
    return { kind: 'heal' };
  }
  if (action.type === 'throw') {
    const stone = state.pack.find((i) => i.id === 'stone');
    if (!stone) {
      pushLog(state, 'You carry no Throwing Stone.');
      return { kind: 'bump' };
    }
    const target = state.enemies.find((e) => e.alive
      && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= STONE_RANGE
      && (e.x === p.x || e.y === p.y));
    if (!target) {
      pushLog(state, 'No foe in a straight line within 3 tiles to stone.');
      return { kind: 'bump' };
    }
    state.pack.splice(state.pack.indexOf(stone), 1);
    target.hp -= STONE_DAMAGE;
    pushLog(state, `You hurl a stone at the ${target.name} for ${STONE_DAMAGE} damage — and it cannot reply.`);
    if (target.hp <= 0) killEnemy(state, target);
    endTurn(state);
    return { kind: 'throw', x: target.x, y: target.y };
  }
  if (action.type === 'interact') {
    // Break the curse at the summit shrine, or rest at the campfire.
    const nearShrine = state.quest.id === 'curse'
      && Math.abs(p.x - state.cairn.x) + Math.abs(p.y - state.cairn.y) <= 1;
    if (nearShrine && !state.questDone) {
      completeQuest(state);
      endTurn(state);
      return { kind: 'quest' };
    }
    if (p.x === state.camp.x && p.y === state.camp.y) {
      p.hp = Math.min(p.maxHp, p.hp + 4);
      pushLog(state, 'You rest by the campfire. +4 HP.');
      endTurn(state);
      return { kind: 'heal' };
    }
    pushLog(state, 'Nothing here answers your call.');
    return { kind: 'bump' };
  }
  return null;
}

/** The climber's current region number (1..9). */
export function currentRegion(state) {
  return regionAt(state.player.x, state.player.y);
}

/** True when a foe stands next to the climber — the encounter choice shows. */
export function adjacentFoe(state) {
  const p = state.player;
  return state.enemies.find((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1) ?? null;
}
