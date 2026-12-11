// gear.js — every item the pass can hold: what it is, what it does, what it weighs.
// Gear is the game's decision layer: the cloak opens the snowfield, the rope opens
// the bridge, the torch opens the dark cave, and the sword and shield together are
// too heavy to carry at full speed — so the climber must choose.
export const GEAR = {
  cloak: {
    id: 'cloak', name: 'Warm Cloak', glyph: 'c', weight: 2,
    blurb: 'Wool, thick as a blanket. The blizzard cannot bite through it.',
  },
  rope: {
    id: 'rope', name: 'Climbing Rope', glyph: 'o', weight: 2,
    blurb: 'Fifty feet of hemp. The swaying bridge trusts it, and so do you.',
  },
  torch: {
    id: 'torch', name: 'Torch', glyph: 'i', weight: 1,
    blurb: 'Pine pitch and rag. It turns the dark cave into a hallway.',
  },
  sword: {
    id: 'sword', name: 'Iron Sword', glyph: '/', weight: 2,
    blurb: '+3 damage. An old blade, still honest.',
  },
  shield: {
    id: 'shield', name: 'Sturdy Shield', glyph: ']', weight: 2,
    blurb: 'Blocks 2 damage from every hit. Heavy, but so is dying.',
  },
  herb: {
    id: 'herb', name: 'Healing Herb', glyph: '+', weight: 0,
    blurb: 'Chew it, press H, regain 10 HP. Bitter. Worth it.',
  },
  stone: {
    id: 'stone', name: 'Throwing Stone', glyph: '.', weight: 0,
    blurb: 'Press T to hurl one at a foe up to 3 tiles away (2 damage, no reply).',
  },
  relic: {
    id: 'relic', name: 'Sun Relic', glyph: '%', weight: 1,
    blurb: 'Warm as noon. The reason you climbed at all.',
  },
};

export const HERB_HEAL = 10;
export const STONE_DAMAGE = 2;
export const STONE_RANGE = 3;
export const SWORD_BONUS = 3;
export const SHIELD_BLOCK = 2;

/** True while the climber carries `id`. */
export function hasGear(state, id) {
  return state.pack.some((item) => item.id === id);
}

/** Total carried weight, for the overburdened rule. */
export function packWeight(state) {
  return state.pack.reduce((sum, item) => sum + (GEAR[item.id]?.weight ?? 0), 0);
}

/** Damage the climber deals with a bump attack. */
export function playerDamage(state, rng) {
  const base = rng.roll(1, 4) + 2; // 3..6
  return base + (hasGear(state, 'sword') ? SWORD_BONUS : 0);
}

/** Damage the climber takes from a hit of `raw` size. */
export function damageTaken(state, raw) {
  return Math.max(1, raw - (hasGear(state, 'shield') ? SHIELD_BLOCK : 0));
}
