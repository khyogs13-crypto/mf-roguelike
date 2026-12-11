// config.js — the fixed numbers and names of When the Mountain Calls.
// One job: hold every tunable constant so the other files never hard-code one.
export const TILE = 16;
export const COLS = 59;
export const ROWS = 40;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const MAP_X = 8;
export const MAP_Y = 44;
export const PANEL_X = 968;
export const PANEL_W = 304;
export const LOG_Y = 692;

export const FONT = '16px "Courier New", ui-monospace, monospace';
export const FONT_BIG = 'bold 28px "Courier New", ui-monospace, monospace';
export const FONT_SMALL = '13px "Courier New", ui-monospace, monospace';

// The nine regions of the pass, in ascent order (1 is the camp, 9 the summit).
export const REGIONS = [
  { id: 1, name: 'Base Camp', theme: 'camp', blurb: 'Tents, a fire, the smell of pine.' },
  { id: 2, name: 'Pine Forest', theme: 'forest', blurb: 'Tall pines crowd the trail.' },
  { id: 3, name: 'Rocky Trail', theme: 'rock', blurb: 'Loose scree underfoot.' },
  { id: 4, name: 'Snowfield', theme: 'snow', blurb: 'A blizzard howls across the drifts.' },
  { id: 5, name: 'Chasm Crossing', theme: 'chasm', blurb: 'A rope bridge over the drop.' },
  { id: 6, name: 'Dark Cave', theme: 'cave', blurb: 'Black as a closed eye.' },
  { id: 7, name: 'Old Shrine', theme: 'shrine', blurb: 'Prayer flags, long faded.' },
  { id: 8, name: "Beast's Approach", theme: 'lair', blurb: 'Bones. Fresh ones.' },
  { id: 9, name: 'The Summit', theme: 'summit', blurb: 'The mountain calls. Answer it.' },
];

export const QUESTS = [
  { id: 'relic', verb: 'Recover the relic', noun: 'Sun Relic', short: 'RELIC' },
  { id: 'curse', verb: 'Break the curse', noun: 'Cursed Shrine', short: 'CURSE' },
  { id: 'beast', verb: 'Drive out the beast', noun: 'Beast of the Peak', short: 'BEAST' },
];

// Tile glyphs. '#' rock wall, '.' trail, ',' grass, 'T' pine, '*' snowdrift,
// '~' icy stream, '=' rope bridge, ' ' chasm void, 'r' rubble, 'H' shrine,
// 'C' campfire, '^' summit cairn.
export const TILES = {
  WALL: '#', FLOOR: '.', GRASS: ',', PINE: 'T', SNOW: '*', STREAM: '~',
  BRIDGE: '=', VOID: ' ', RUBBLE: 'r', SHRINE: 'H', CAMP: 'C', CAIRN: '^',
};

export const COLORS = {
  bg: '#0b0e14',
  panel: '#11151d',
  panelEdge: '#2a3242',
  text: '#d7dde8',
  dim: '#7d8aa0',
  gold: '#e8b93c',
  hp: '#e5534b',
  heal: '#58c472',
  player: '#ffd23f',
  enemy: '#ff7a59',
  boss: '#ff4d6d',
  item: '#4dd8ff',
  wall: '#5a6472',
  floor: '#8a94a6',
  grass: '#5f9e5f',
  pine: '#3f8f5f',
  snow: '#cfe6ff',
  stream: '#4da6ff',
  bridge: '#c98f4e',
  rubble: '#6b5d4f',
  shrine: '#c9a7ff',
  camp: '#ff9f43',
  cairn: '#e8e8e8',
  quest: '#ffd23f',
};

export const PLAYER_MAX_HP = 30;
export const PACK_LIMIT_WEIGHT = 5; // over this weight the climber moves slowly
export const BLIZZARD_DAMAGE = 1;
export const DARK_RADIUS = 3;
export const TORCH_RADIUS = 8;
export const VIEW_RADIUS = 999; // the pass is open ground: you see it all

export const CREDITS = 'Art: original ASCII — no external assets · A game built for make.fun';
