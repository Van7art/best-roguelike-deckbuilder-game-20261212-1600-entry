// enemies.js — the spirits of the Hollow Deep: 8 regular cave creatures,
// 2 elites and the final boss, the Hollow Warden. Each has a move list;
// combat.js rolls an intent from it every turn and shows it in a bubble so
// the player can plan around exactly what is coming.
'use strict';

// Move kinds: attack {dmg,hits}, defend {block}, buff {str},
// debuff {weak,vuln} applied to the player, attackDebuff (both).
const ENEMY_DEFS = {
  'glow-moth': { name: 'Glow Moth', hp: 24, scale: 1.0, hue: '#ffd166',
    moves: [
      { kind: 'attack', dmg: 6, weight: 3 },
      { kind: 'debuff', weak: 1, weight: 1 },
      { kind: 'attack', dmg: 4, hits: 2, weight: 2 },
    ] },
  'crystal-crab': { name: 'Crystal Crab', hp: 33, scale: 1.05, hue: '#2de2c4',
    moves: [
      { kind: 'defend', block: 9, weight: 2 },
      { kind: 'attack', dmg: 8, weight: 3 },
      { kind: 'attack', dmg: 5, weight: 2 },
    ] },
  'umbral-bat': { name: 'Umbral Bat', hp: 20, scale: 0.95, hue: '#b388ff',
    moves: [
      { kind: 'attack', dmg: 3, hits: 3, weight: 3 },
      { kind: 'attack', dmg: 7, weight: 2 },
      { kind: 'buff', str: 1, weight: 1 },
    ] },
  'drip-slime': { name: 'Drip Slime', hp: 29, scale: 1.0, hue: '#95d5b2',
    moves: [
      { kind: 'attack', dmg: 5, weight: 3 },
      { kind: 'debuff', vuln: 1, weight: 2 },
      { kind: 'attack', dmg: 9, weight: 1 },
    ] },
  'sporecap': { name: 'Sporecap', hp: 27, scale: 1.0, hue: '#ff8fa3',
    moves: [
      { kind: 'debuff', weak: 1, vuln: 1, weight: 2 },
      { kind: 'attack', dmg: 6, weight: 3 },
      { kind: 'buff', str: 1, weight: 1 },
    ] },
  'hollow-acolyte': { name: 'Hollow Acolyte', hp: 31, scale: 1.05, hue: '#ff6b6b',
    moves: [
      { kind: 'buff', str: 1, weight: 2 },
      { kind: 'attack', dmg: 8, weight: 3 },
      { kind: 'attackDebuff', dmg: 5, weak: 1, weight: 2 },
    ] },
  'crystal-serpent': { name: 'Crystal Serpent', hp: 38, scale: 1.1, hue: '#7bdff2',
    moves: [
      { kind: 'attack', dmg: 10, weight: 3 },
      { kind: 'attack', dmg: 5, hits: 2, weight: 2 },
      { kind: 'defend', block: 8, weight: 1 },
    ] },
  'stone-golem': { name: 'Stone Golem', hp: 50, scale: 1.2, hue: '#ffb347',
    moves: [
      { kind: 'attack', dmg: 12, weight: 3 },
      { kind: 'defend', block: 12, weight: 2 },
      { kind: 'buff', str: 1, weight: 1 },
    ] },
  // ---- Elites -------------------------------------------------------------
  'gilded-golem': { name: 'Gilded Golem', hp: 92, scale: 1.45, hue: '#ffe66d', elite: true,
    moves: [
      { kind: 'attack', dmg: 14, weight: 3 },
      { kind: 'defend', block: 16, weight: 2 },
      { kind: 'buff', str: 2, weight: 1 },
      { kind: 'attack', dmg: 7, hits: 2, weight: 2 },
    ] },
  'matriarch': { name: 'Bat Matriarch', hp: 78, scale: 1.35, hue: '#e0aaff', elite: true,
    moves: [
      { kind: 'attack', dmg: 4, hits: 4, weight: 3 },
      { kind: 'debuff', weak: 2, weight: 1 },
      { kind: 'buff', str: 2, weight: 1 },
      { kind: 'attack', dmg: 13, weight: 2 },
    ] },
  // ---- Boss ---------------------------------------------------------------
  'hollow-warden': { name: 'The Hollow Warden', hp: 158, scale: 1.9, hue: '#ff6b6b', boss: true,
    moves: [
      { kind: 'attack', dmg: 15, weight: 3 },
      { kind: 'attack', dmg: 7, hits: 3, weight: 2 },
      { kind: 'buff', str: 2, weight: 1 },
      { kind: 'debuff', weak: 1, vuln: 1, weight: 1 },
      { kind: 'defend', block: 18, weight: 1 },
    ] },
};

const NORMAL_ENEMIES = ['glow-moth', 'crystal-crab', 'umbral-bat', 'drip-slime',
  'sporecap', 'hollow-acolyte', 'crystal-serpent', 'stone-golem'];
const ELITE_ENEMIES = ['gilded-golem', 'matriarch'];

/** Fresh enemy instance scaled a little by depth (map row). */
function makeEnemy(type, rng, depth) {
  const def = ENEMY_DEFS[type];
  const growth = def.boss ? 0 : Math.round(depth * (def.elite ? 1.0 : 1.1));
  const hp = def.hp + growth + rng.int(0, 4);
  return {
    type,
    name: def.name,
    hp,
    maxHp: hp,
    block: 0,
    str: 0,
    vuln: 0,
    weak: 0,
    poison: 0,
    intent: null,
    lastMoveKind: '',
    flash: 0,       // white hit-flash timer
    lunge: 0,       // attack lunge timer
    bobPhase: rng.next() * Math.PI * 2,
    dead: false,
    deathT: 0,
  };
}

/** Roll the enemy's next intent (avoid buffing twice in a row). */
function rollIntent(enemy, rng) {
  const def = ENEMY_DEFS[enemy.type];
  let moves = def.moves;
  if (enemy.lastMoveKind === 'buff' || enemy.lastMoveKind === 'defend') {
    const filtered = moves.filter((m) => m.kind !== enemy.lastMoveKind);
    if (filtered.length) moves = filtered;
  }
  const move = rng.weighted(moves.map((m) => [m, m.weight || 1]));
  enemy.intent = Object.assign({}, move);
  return enemy.intent;
}

/**
 * Build an encounter for a map node. Early rows are gentle singles/pairs,
 * deeper rows bring trios and the heavy creatures; elites fight alone (or
 * with a minion deep down) and the boss waits at the very bottom.
 */
function buildEncounter(rng, depth, kind) {
  if (kind === 'boss') {
    return [makeEnemy('hollow-warden', rng, depth)];
  }
  if (kind === 'elite') {
    const list = [makeEnemy(rng.pick(ELITE_ENEMIES), rng, depth)];
    if (depth >= 9 && rng.chance(0.5)) list.push(makeEnemy(rng.pick(['glow-moth', 'umbral-bat']), rng, depth));
    return list;
  }
  const early = ['glow-moth', 'umbral-bat', 'drip-slime', 'crystal-crab'];
  const mid = early.concat(['sporecap', 'hollow-acolyte']);
  const late = mid.concat(['crystal-serpent', 'stone-golem']);
  const pool = depth <= 2 ? early : depth <= 6 ? mid : late;
  let count = 1;
  if (depth >= 1) count = rng.weighted([[1, 3], [2, 4], [3, depth >= 5 ? 1.2 : 0]]);
  if (depth === 0) count = rng.weighted([[1, 3], [2, 2]]);
  const list = [];
  for (let i = 0; i < count; i++) list.push(makeEnemy(rng.pick(pool), rng, depth));
  return list;
}

/** Human-readable intent for the bubble + tooltip, e.g. "Attack 9×2". */
function intentLabel(enemy) {
  const it = enemy.intent;
  if (!it) return '?';
  if (it.kind === 'attack' || it.kind === 'attackDebuff') {
    const per = Math.max(0, it.dmg + enemy.str);
    const shown = enemy.weak > 0 ? Math.floor(per * 0.75) : per;
    return 'Attack ' + shown + (it.hits > 1 ? '×' + it.hits : '');
  }
  if (it.kind === 'defend') return 'Defend ' + it.block;
  if (it.kind === 'buff') return 'Buff +' + it.str + ' Str';
  if (it.kind === 'debuff') return 'Debuff';
  return it.kind;
}
