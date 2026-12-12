// cards.js — the card pool and relics of Lanterns of the Hollow Deep.
// 30 distinct cards (3 starter, 10 common, 12 uncommon, 5 rare) across the
// attack / skill / power types, plus 8 passive relics. Effects are plain
// data fields (dmg, block, draw, vuln, ...) resolved generically by
// combat.js; `up` holds the upgraded overrides a rest site can forge.
'use strict';

const CARD_DEFS = {
  // ---- Starter deck -------------------------------------------------------
  'strike': { name: 'Lantern Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'sword',
    dmg: 6, text: 'Deal 6 damage.', up: { dmg: 9, text: 'Deal 9 damage.' } },
  'guard': { name: 'Crystal Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'self', icon: 'shield',
    block: 5, text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
  'flare': { name: 'Flare', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'flame',
    dmg: 8, text: 'Deal 8 damage.', up: { dmg: 11, text: 'Deal 11 damage.' } },

  // ---- Common -------------------------------------------------------------
  'ember-slash': { name: 'Ember Slash', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'ember',
    dmg: 7, text: 'Deal 7 damage.', up: { dmg: 10, text: 'Deal 10 damage.' } },
  'twin-sparks': { name: 'Twin Sparks', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'sparks',
    dmg: 4, hits: 2, text: 'Deal 4 damage twice.', up: { dmg: 5, text: 'Deal 5 damage twice.' } },
  'cinder-burst': { name: 'Cinder Burst', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', icon: 'cinder',
    dmg: 3, draw: 1, text: 'Deal 3 damage.\nDraw 1 card.', up: { dmg: 5, text: 'Deal 5 damage.\nDraw 1 card.' } },
  'venom-drip': { name: 'Venom Drip', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'venom',
    dmg: 4, poison: 3, text: 'Deal 4 damage.\nApply 3 Poison.', up: { dmg: 6, poison: 4, text: 'Deal 6 damage.\nApply 4 Poison.' } },
  'chill-gust': { name: 'Chill Gust', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'gust',
    dmg: 5, weak: 1, text: 'Deal 5 damage.\nApply 1 Weak.', up: { dmg: 7, weak: 2, text: 'Deal 7 damage.\nApply 2 Weak.' } },
  'aegis-veil': { name: 'Aegis Veil', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'aegis',
    block: 8, text: 'Gain 8 Block.', up: { block: 11, text: 'Gain 11 Block.' } },
  'deep-breath': { name: 'Deep Breath', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'breath',
    draw: 2, text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },
  'mirror-shard': { name: 'Mirror Shard', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'mirror',
    block: 5, draw: 1, text: 'Gain 5 Block.\nDraw 1 card.', up: { block: 7, text: 'Gain 7 Block.\nDraw 1 card.' } },
  'blinding-flash': { name: 'Blinding Flash', cost: 1, type: 'skill', rarity: 'common', target: 'enemy', icon: 'flash',
    weak: 2, vuln: 1, text: 'Apply 2 Weak and\n1 Vulnerable.', up: { weak: 3, vuln: 2, text: 'Apply 3 Weak and\n2 Vulnerable.' } },
  'oil-slick': { name: 'Oil Slick', cost: 1, type: 'skill', rarity: 'common', target: 'all', icon: 'oil',
    poison: 3, text: 'Apply 3 Poison\nto ALL enemies.', up: { poison: 5, text: 'Apply 5 Poison\nto ALL enemies.' } },

  // ---- Uncommon -----------------------------------------------------------
  'shatter': { name: 'Shatter', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'shatter',
    dmg: 13, vuln: 2, text: 'Deal 13 damage.\nApply 2 Vulnerable.', up: { dmg: 16, vuln: 3, text: 'Deal 16 damage.\nApply 3 Vulnerable.' } },
  'piercing-ray': { name: 'Piercing Ray', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'ray',
    dmg: 7, pierce: true, text: 'Deal 7 damage.\nIgnores Block.', up: { dmg: 10, text: 'Deal 10 damage.\nIgnores Block.' } },
  'flame-wave': { name: 'Flame Wave', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', icon: 'wave',
    dmg: 9, text: 'Deal 9 damage\nto ALL enemies.', up: { dmg: 12, text: 'Deal 12 damage\nto ALL enemies.' } },
  'heavy-pick': { name: 'Heavy Pick', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'pick',
    dmg: 17, text: 'Deal 17 damage.', up: { dmg: 22, text: 'Deal 22 damage.' } },
  'leech-light': { name: 'Leech Light', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'leech',
    dmg: 6, healOnHit: 3, text: 'Deal 6 damage.\nHeal 3 HP.', up: { dmg: 8, healOnHit: 4, text: 'Deal 8 damage.\nHeal 4 HP.' } },
  'ricochet': { name: 'Ricochet', cost: 1, type: 'attack', rarity: 'uncommon', target: 'random', icon: 'ricochet',
    dmg: 5, hits: 3, text: 'Deal 5 damage to a\nrandom enemy 3 times.', up: { dmg: 6, hits: 4, text: 'Deal 6 damage to a\nrandom enemy 4 times.' } },
  'rekindle': { name: 'Rekindle', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'rekindle',
    energy: 2, exhaust: true, text: 'Gain 2 Energy.\nExhaust.', up: { energy: 3, text: 'Gain 3 Energy.\nExhaust.' } },
  'smoke-veil': { name: 'Smoke Veil', cost: 1, type: 'skill', rarity: 'uncommon', target: 'all', icon: 'smoke',
    block: 6, weak: 1, text: 'Gain 6 Block.\nApply 1 Weak to ALL.', up: { block: 9, weak: 2, text: 'Gain 9 Block.\nApply 2 Weak to ALL.' } },
  'mend': { name: 'Mend', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'mend',
    heal: 6, exhaust: true, text: 'Heal 6 HP.\nExhaust.', up: { heal: 9, text: 'Heal 9 HP.\nExhaust.' } },
  'stone-skin': { name: 'Stone Skin', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'stone',
    block: 15, text: 'Gain 15 Block.', up: { block: 19, text: 'Gain 19 Block.' } },
  'second-wind': { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'wind',
    draw: 2, block: 4, text: 'Draw 2 cards.\nGain 4 Block.', up: { draw: 3, block: 6, text: 'Draw 3 cards.\nGain 6 Block.' } },
  'eternal-flame': { name: 'Eternal Flame', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', icon: 'eternal',
    power: 'strength', str: 1, text: 'Gain 1 Strength.', up: { str: 2, text: 'Gain 2 Strength.' } },

  // ---- Rare ---------------------------------------------------------------
  'lantern-nova': { name: 'Lantern Nova', cost: 3, type: 'attack', rarity: 'rare', target: 'all', icon: 'nova',
    dmg: 20, exhaust: true, text: 'Deal 20 damage to ALL.\nExhaust.', up: { dmg: 26, text: 'Deal 26 damage to ALL.\nExhaust.' } },
  'execution-glow': { name: 'Execution Glow', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', icon: 'execution',
    dmg: 12, bonusVuln: 8, text: 'Deal 12 damage.\n+8 if Vulnerable.', up: { dmg: 15, bonusVuln: 11, text: 'Deal 15 damage.\n+11 if Vulnerable.' } },
  'crystal-heart': { name: 'Crystal Heart', cost: 2, type: 'power', rarity: 'rare', target: 'self', icon: 'heart',
    power: 'plated', plated: 3, text: 'At the start of your\nturn, gain 3 Block.', up: { plated: 4, text: 'At the start of your\nturn, gain 4 Block.' } },
  'ember-aura': { name: 'Ember Aura', cost: 2, type: 'power', rarity: 'rare', target: 'self', icon: 'aura',
    power: 'aura', aura: 3, text: 'At the start of your\nturn, burn ALL for 3.', up: { aura: 4, text: 'At the start of your\nturn, burn ALL for 4.' } },
  'lantern-blessing': { name: "Lantern's Blessing", cost: 1, type: 'power', rarity: 'rare', target: 'self', icon: 'blessing',
    power: 'drawPlus', text: 'Draw 1 extra card\neach turn.', up: { cost: 0, text: 'Draw 1 extra card\neach turn.' } },
};

/** Card ids offered as rewards / shop stock (everything but starters). */
const REWARD_POOL = Object.keys(CARD_DEFS).filter((id) => CARD_DEFS[id].rarity !== 'starter');

/** The 10-card starter deck: 5 strikes, 4 guards, 1 flare. */
const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard', 'flare'];

const RARITY_COLORS = {
  starter: '#8fb8c9',
  common: '#2de2c4',
  uncommon: '#ffb347',
  rare: '#ff6b6b',
};

let nextCardUid = 1;

/** A card instance living in a deck / hand / pile. */
function makeCard(id, upgraded) {
  return { uid: nextCardUid++, id, up: !!upgraded };
}

/** Effective stats of an instance (base def merged with upgrade overrides). */
function cardStats(inst) {
  const def = CARD_DEFS[inst.id];
  if (!inst.up) return def;
  return Object.assign({}, def, def.up || {});
}

function cardName(inst) {
  return CARD_DEFS[inst.id].name + (inst.up ? '+' : '');
}

/** Roll one reward card id with rarity weights (elite/boss skew rarer). */
function rollRewardCard(rng, luck) {
  const roll = rng.next() + (luck || 0);
  let rarity = 'common';
  if (roll > 0.93) rarity = 'rare';
  else if (roll > 0.62) rarity = 'uncommon';
  const pool = REWARD_POOL.filter((id) => CARD_DEFS[id].rarity === rarity);
  return rng.pick(pool.length ? pool : REWARD_POOL);
}

/** Shop price in gold for a card id. */
function cardPrice(id) {
  const rarity = CARD_DEFS[id].rarity;
  if (rarity === 'rare') return 150;
  if (rarity === 'uncommon') return 85;
  return 50;
}

// ---- Relics: passive treasures, 8 kinds -----------------------------------
const RELIC_DEFS = {
  'ember-heart': { name: 'Ember Heart', icon: 'heart', color: '#ff6b6b',
    text: '+10 Max HP when found.' },
  'crystal-lens': { name: 'Crystal Lens', icon: 'lens', color: '#2de2c4',
    text: 'Draw 1 extra card on the first turn of each combat.' },
  'moth-wing': { name: 'Moth Wing', icon: 'wing', color: '#ffd166',
    text: 'Start each combat with 7 Block.' },
  'stone-idol': { name: 'Stone Idol', icon: 'idol', color: '#ffb347',
    text: 'Start each combat with 1 Strength.' },
  'deep-bell': { name: 'Deep Bell', icon: 'bell', color: '#7bdff2',
    text: 'Gain 1 extra Energy on the first turn of each combat.' },
  'spore-cap': { name: 'Spore Cap', icon: 'cap', color: '#95d5b2',
    text: 'Heal 4 HP after each combat victory.' },
  'gilded-key': { name: 'Gilded Key', icon: 'key', color: '#ffe66d',
    text: 'Shop prices are 25% lower.' },
  'warden-eye': { name: "Warden's Eye", icon: 'eye', color: '#ff8fa3',
    text: 'Enemies start combat with 1 Vulnerable.' },
};
const RELIC_POOL = Object.keys(RELIC_DEFS);
