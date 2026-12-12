// combat.js — turn-based card combat for Lanterns of the Hollow Deep.
// Energy, hand/draw/discard/exhaust piles, block, Strength / Vulnerable /
// Weak / Poison, enemy intents, powers and relic hooks. Enemy turns run as
// a timed action queue so lunges, damage numbers and particles can play.
'use strict';

const PLAYER_POS = { x: 262, ground: 444 };

/** Screen position of enemy i of n (shared by logic, art and hit-tests). */
function enemyPos(index, count, enemy) {
  const layouts = { 1: [888], 2: [782, 1032], 3: [706, 892, 1082] };
  const xs = layouts[Math.min(3, Math.max(1, count))] || layouts[3];
  return { x: xs[index] || 1082, ground: 444 };
}

function enemyScale(enemy, count) {
  const def = ENEMY_DEFS[enemy.type];
  if (def.boss) return 1.34;
  let s = def.scale * 0.92;
  if (count >= 3) s *= 0.9;
  return s;
}

/** Begin a fight for a map node ('battle' | 'elite' | 'boss'). */
function startCombat(nodeType, depth) {
  const rng = G.rng;
  const player = G.player;
  player.block = 0;
  player.str = 0;
  player.vuln = 0;
  player.weak = 0;
  player.poison = 0;
  const enemies = buildEncounter(rng, depth, nodeType);
  G.combat = {
    nodeType,
    depth,
    enemies,
    drawPile: rng.shuffle(G.deck.map((c) => makeCard(c.id, c.up))),
    hand: [],
    discard: [],
    exhaustPile: [],
    energy: 0,
    maxEnergy: 3,
    turn: 0,
    phase: 'player',
    queue: [],
    timer: 0,
    selectedUid: null,
    hoverUid: null,
    powers: { plated: 0, aura: 0, drawPlus: 0 },
    bossEnraged: false,
    finished: false,
  };
  // Relic hooks at combat start.
  if (hasRelic('moth-wing')) player.block += 7;
  if (hasRelic('stone-idol')) player.str += 1;
  if (hasRelic('warden-eye')) for (const e of enemies) e.vuln += 1;
  for (const e of enemies) rollIntent(e, rng);
  if (nodeType === 'boss') Sound.bossRoar();
  if (nodeType === 'elite') logMsg('An elite spirit bars the way!');
  beginPlayerTurn(true);
}

function hasRelic(id) {
  return G.relics.includes(id);
}

/** Start of the player's turn: block resets, powers tick, energy, draw. */
function beginPlayerTurn(first) {
  const C = G.combat;
  const player = G.player;
  C.turn++;
  C.phase = 'player';
  C.selectedUid = null;
  if (!first) player.block = 0;
  if (C.powers.plated > 0) {
    player.block += C.powers.plated;
    addFloater(PLAYER_POS.x, 300, '+' + C.powers.plated + ' Block', PAL.teal, 24);
  }
  if (C.powers.aura > 0) {
    for (const e of aliveEnemies()) damageEnemy(e, C.powers.aura, { pierce: true, silent: true });
    logMsg('Ember Aura burns the cave spirits.');
    if (checkCombatEnd()) return;
  }
  C.energy = C.maxEnergy + (first && hasRelic('deep-bell') ? 1 : 0);
  let draw = 5 + C.powers.drawPlus;
  if (first && hasRelic('crystal-lens')) draw += 1;
  drawCards(draw);
  logMsg(first ? 'The spirits stir… Play your cards!' : 'Your turn — turn ' + C.turn + '.');
}

function aliveEnemies() {
  return G.combat.enemies.filter((e) => !e.dead);
}

function drawCards(n) {
  const C = G.combat;
  for (let i = 0; i < n; i++) {
    if (C.hand.length >= 10) return;
    if (!C.drawPile.length) {
      if (!C.discard.length) return;
      C.drawPile = G.rng.shuffle(C.discard);
      C.discard = [];
      logMsg('Discard pile shuffled into the draw pile.');
    }
    C.hand.push(C.drawPile.pop());
    Sound.draw();
  }
}

/** Can this card be played right now (ignoring target choice)? */
function canPlay(inst) {
  const C = G.combat;
  return C && C.phase === 'player' && !C.queue.length && cardStats(inst).cost <= C.energy;
}

function needsTarget(inst) {
  return cardStats(inst).target === 'enemy';
}

/**
 * Play a card from hand. `target` is an enemy instance for targeted cards.
 * Returns true when the card was actually played.
 */
function playCard(inst, target) {
  const C = G.combat;
  const player = G.player;
  if (!canPlay(inst)) return false;
  const st = cardStats(inst);
  if (st.target === 'enemy' && (!target || target.dead)) return false;
  const handIndex = C.hand.indexOf(inst);
  if (handIndex < 0) return false;
  C.hand.splice(handIndex, 1);
  C.energy -= st.cost;
  C.selectedUid = null;
  G.stats.cardsPlayed++;
  Sound.playCard();
  // Card-flight ghost from the hand toward its destination.
  const dest = target && !target.dead
    ? enemyPos(C.enemies.indexOf(target), C.enemies.length, target)
    : PLAYER_POS;
  G.flyers.push({
    inst, t: 0, dur: 0.34,
    x0: 640, y0: 560, x1: dest.x, y1: dest.ground - 110,
  });

  if (st.block) {
    player.block += st.block;
    addFloater(PLAYER_POS.x, 292, '+' + st.block + ' Block', PAL.teal, 26);
    Sound.block();
    burst(PLAYER_POS.x, 350, PAL.teal, 12, 130);
  }
  if (st.energy) {
    C.energy += st.energy;
    addFloater(PLAYER_POS.x + 60, 300, '+' + st.energy + ' Energy', PAL.gold, 26);
  }
  if (st.heal) healPlayer(st.heal);
  if (st.str) {
    player.str += st.str;
    addFloater(PLAYER_POS.x, 268, '+' + st.str + ' Strength', PAL.coral, 26);
    Sound.buff();
  }
  if (st.power === 'plated') C.powers.plated += st.plated || 0;
  if (st.power === 'aura') C.powers.aura += st.aura || 0;
  if (st.power === 'drawPlus') C.powers.drawPlus += 1;
  if (st.power) logMsg(cardName(inst) + ' is now in effect.');

  // Offensive part: damage and/or statuses against the chosen scope.
  const targets = st.target === 'all' ? aliveEnemies()
    : st.target === 'enemy' ? [target]
    : st.target === 'random' ? []
    : [];
  const hits = st.hits || 1;
  if (st.dmg || st.vuln || st.weak || st.poison) {
    if (st.target === 'random') {
      for (let h = 0; h < hits; h++) {
        const pool = aliveEnemies();
        if (!pool.length) break;
        strikeEnemy(G.rng.pick(pool), st);
      }
    } else {
      for (const e of targets) {
        for (let h = 0; h < hits; h++) {
          if (!e.dead && st.dmg) strikeEnemy(e, st);
        }
        if (!e.dead) applyCardStatuses(e, st);
      }
    }
    if (st.healOnHit && targets.length) healPlayer(st.healOnHit);
  }
  if (st.draw) drawCards(st.draw);

  if (st.exhaust || st.type === 'power') C.exhaustPile.push(inst);
  else C.discard.push(inst);
  checkCombatEnd();
  return true;
}

/** One hit of a card against one enemy, with Strength/Weak/Vulnerable. */
function strikeEnemy(enemy, st) {
  let dmg = st.dmg + G.player.str;
  if (st.bonusVuln && enemy.vuln > 0) dmg += st.bonusVuln;
  if (G.player.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  damageEnemy(enemy, Math.max(0, dmg), { pierce: !!st.pierce });
}

function applyCardStatuses(enemy, st) {
  const pos = enemyPos(G.combat.enemies.indexOf(enemy), G.combat.enemies.length, enemy);
  if (st.vuln) {
    enemy.vuln += st.vuln;
    addFloater(pos.x, pos.ground - 210, '+' + st.vuln + ' Vulnerable', PAL.pink, 21);
  }
  if (st.weak) {
    enemy.weak += st.weak;
    addFloater(pos.x, pos.ground - 184, '+' + st.weak + ' Weak', '#b388ff', 21);
  }
  if (st.poison) {
    enemy.poison += st.poison;
    addFloater(pos.x, pos.ground - 236, '+' + st.poison + ' Poison', '#95d5b2', 21);
    Sound.poison();
  }
}

/** Raw damage to an enemy (block absorbs unless pierce). */
function damageEnemy(enemy, amount, opts) {
  if (enemy.dead || amount <= 0) return;
  const C = G.combat;
  const pos = enemyPos(C.enemies.indexOf(enemy), C.enemies.length, enemy);
  let remaining = amount;
  if (!opts || !opts.pierce) {
    const absorbed = Math.min(enemy.block, remaining);
    enemy.block -= absorbed;
    remaining -= absorbed;
    if (absorbed > 0) addFloater(pos.x - 34, pos.ground - 168, 'Blocked ' + absorbed, PAL.muted, 19);
  }
  enemy.hp -= remaining;
  enemy.flash = 0.32;
  G.stats.damageDealt += remaining;
  addFloater(pos.x + (G.rng.next() - 0.5) * 30, pos.ground - 196, '-' + remaining, PAL.cream, remaining >= 14 ? 38 : 30);
  burst(pos.x, pos.ground - 92, ENEMY_DEFS[enemy.type].hue, remaining >= 14 ? 22 : 13, 190);
  if (!opts || !opts.silent) {
    if (remaining >= 14) { Sound.bigHit(); shake(7); } else Sound.hit();
  }
  // The Warden enrages once, halfway down.
  if (ENEMY_DEFS[enemy.type].boss && !C.bossEnraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    C.bossEnraged = true;
    enemy.str += 2;
    addFloater(pos.x, pos.ground - 300, 'THE WARDEN ENRAGES! +2 Str', PAL.coral, 30);
    Sound.bossRoar();
    shake(10);
  }
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    enemy.dead = true;
    enemy.deathT = 0.0001;
    G.stats.enemiesSlain++;
    Sound.death();
    burst(pos.x, pos.ground - 90, PAL.gold, 30, 260);
    addFloater(pos.x, pos.ground - 230, enemy.name + ' defeated!', PAL.gold, 24);
  }
}

/** Raw damage to the player (block absorbs). */
function damagePlayer(amount, sourceName) {
  const player = G.player;
  if (amount <= 0) return;
  const absorbed = Math.min(player.block, amount);
  player.block -= absorbed;
  const remaining = amount - absorbed;
  if (absorbed > 0) addFloater(PLAYER_POS.x - 40, 330, 'Blocked ' + absorbed, PAL.muted, 19);
  if (remaining > 0) {
    player.hp -= remaining;
    player.flash = 0.35;
    addFloater(PLAYER_POS.x, 286, '-' + remaining, PAL.coral, remaining >= 12 ? 38 : 30);
    burst(PLAYER_POS.x, 356, PAL.coral, 14, 180);
    Sound.hurt();
    shake(remaining >= 12 ? 8 : 4);
  } else {
    Sound.block();
  }
  if (player.hp <= 0) {
    player.hp = 0;
    checkCombatEnd();
  }
}

function healPlayer(amount) {
  const player = G.player;
  const healed = Math.min(amount, player.maxHp - player.hp);
  if (healed <= 0) return;
  player.hp += healed;
  addFloater(PLAYER_POS.x, 262, '+' + healed + ' HP', '#95d5b2', 27);
  burst(PLAYER_POS.x, 340, '#95d5b2', 12, 110);
  Sound.heal();
}

/** End the player's turn; queue every living enemy's action. */
function endTurn() {
  const C = G.combat;
  if (!C || C.phase !== 'player' || C.queue.length) return;
  C.phase = 'enemy';
  C.selectedUid = null;
  // Unplayed cards are discarded.
  while (C.hand.length) C.discard.push(C.hand.pop());
  // Player debuffs have done their work for this turn.
  if (G.player.vuln > 0) G.player.vuln--;
  if (G.player.weak > 0) G.player.weak--;
  logMsg('The spirits move…');

  for (const enemy of C.enemies) {
    if (enemy.dead) continue;
    C.queue.push({ delay: 0.42, fn: () => enemyActs(enemy) });
  }
  C.queue.push({
    delay: 0.35,
    fn: () => {
      // Enemy debuffs tick down after they have mattered.
      for (const e of C.enemies) {
        if (e.vuln > 0) e.vuln--;
        if (e.weak > 0) e.weak--;
      }
      if (!checkCombatEnd()) beginPlayerTurn(false);
    },
  });
  C.timer = 0.25;
}

/** One enemy's action: poison tick, then its telegraphed intent. */
function enemyActs(enemy) {
  const C = G.combat;
  if (enemy.dead || G.player.hp <= 0) return;
  enemy.block = 0;
  if (enemy.poison > 0) {
    const pos = enemyPos(C.enemies.indexOf(enemy), C.enemies.length, enemy);
    addFloater(pos.x, pos.ground - 240, 'Poison ' + enemy.poison, '#95d5b2', 22);
    Sound.poison();
    damageEnemy(enemy, enemy.poison, { pierce: true, silent: true });
    enemy.poison = Math.max(0, enemy.poison - 1);
    if (enemy.dead) { checkCombatEnd(); return; }
  }
  const it = enemy.intent;
  enemy.lastMoveKind = it ? it.kind : '';
  const pos = enemyPos(C.enemies.indexOf(enemy), C.enemies.length, enemy);
  if (it) {
    if (it.kind === 'attack' || it.kind === 'attackDebuff') {
      enemy.lunge = 0.38;
      const hits = it.hits || 1;
      for (let h = 0; h < hits; h++) {
        let dmg = Math.max(0, it.dmg + enemy.str);
        if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (G.player.vuln > 0) dmg = Math.floor(dmg * 1.5);
        damagePlayer(dmg, enemy.name);
        if (G.player.hp <= 0) return;
      }
      if (it.kind === 'attackDebuff') applyPlayerDebuff(it);
    } else if (it.kind === 'defend') {
      enemy.block += it.block;
      addFloater(pos.x, pos.ground - 210, '+' + it.block + ' Block', PAL.teal, 24);
      Sound.block();
      burst(pos.x, pos.ground - 90, PAL.teal, 10, 120);
    } else if (it.kind === 'buff') {
      enemy.str += it.str;
      addFloater(pos.x, pos.ground - 210, '+' + it.str + ' Strength', PAL.coral, 24);
      Sound.buff();
      burst(pos.x, pos.ground - 110, PAL.coral, 12, 130);
    } else if (it.kind === 'debuff') {
      applyPlayerDebuff(it);
      burst(PLAYER_POS.x, 340, '#b388ff', 14, 140);
    }
  }
  rollIntent(enemy, G.rng);
}

function applyPlayerDebuff(it) {
  if (it.weak) {
    G.player.weak += it.weak;
    addFloater(PLAYER_POS.x, 238, '+' + it.weak + ' Weak', '#b388ff', 24);
  }
  if (it.vuln) {
    G.player.vuln += it.vuln;
    addFloater(PLAYER_POS.x, 212, '+' + it.vuln + ' Vulnerable', PAL.pink, 24);
  }
  Sound.poison();
}

/** Detect victory/defeat; schedule the transition once. Returns true if over. */
function checkCombatEnd() {
  const C = G.combat;
  if (!C || C.finished) return !!(C && C.finished);
  if (G.player.hp <= 0) {
    C.finished = true;
    C.phase = 'lost';
    C.queue = [{ delay: 1.0, fn: () => onCombatLost() }];
    C.timer = 0.6;
    return true;
  }
  if (aliveEnemies().length === 0) {
    C.finished = true;
    C.phase = 'won';
    Sound.victory();
    C.queue = [{ delay: 1.0, fn: () => onCombatWon() }];
    C.timer = 0.55;
    return true;
  }
  return false;
}

/** Advance the enemy-turn action queue. */
function updateCombat(dt) {
  const C = G.combat;
  if (!C) return;
  for (const e of C.enemies) {
    if (e.flash > 0) e.flash -= dt;
    if (e.lunge > 0) e.lunge -= dt;
    if (e.dead && e.deathT > 0) e.deathT += dt;
  }
  if (G.player.flash > 0) G.player.flash -= dt;
  if (!C.queue.length) return;
  C.timer -= dt;
  if (C.timer <= 0) {
    const step = C.queue.shift();
    step.fn();
    C.timer = step.delay;
  }
}
