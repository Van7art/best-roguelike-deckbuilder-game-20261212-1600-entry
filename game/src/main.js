// main.js — game state, room flow, input and the render loop for
// Lanterns of the Hollow Deep. Screens: title → map → combat / rest / shop /
// event → card reward → map … → boss → victory or defeat. Also stages the
// deterministic ?shot=cover|map|reward|boss screenshots from real game
// states, so the storefront pictures show the actual game.
'use strict';

const G = {
  screen: 'title',
  returnScreen: 'map',
  seed: 1,
  rng: makeRng(1),
  map: null,
  currentNodeId: null,
  available: [],
  depth: -1,
  player: { hp: 78, maxHp: 78, block: 0, str: 0, vuln: 0, weak: 0, poison: 0, flash: 0 },
  deck: [],
  relics: [],
  gold: 0,
  combat: null,
  reward: null,
  shop: null,
  event: null,
  overlay: null,      // { kind: 'deck' | 'upgrade' | 'remove' }
  paused: false,
  log: '',
  stats: null,
  mouse: { x: -100, y: -100 },
  hits: [],
  tooltip: null,
  floaters: [],
  particles: [],
  flyers: [],
  shakeMag: 0,
  shakeT: 0,
  time: 0,
  shot: null,
};

function freshStats() {
  return { roomsCleared: 0, enemiesSlain: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0 };
}

function logMsg(message) {
  G.log = message;
  const el = document.getElementById('status');
  if (el) el.textContent = message;
}

function addFloater(x, y, text, color, size) {
  G.floaters.push({ x, y, text, color, size: size || 24, t: 0, life: 1.25 });
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = (0.3 + Math.random() * 0.7) * (speed || 160);
    G.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 60,
      t: 0, life: 0.45 + Math.random() * 0.5,
      color, r: 2 + Math.random() * 3.4,
    });
  }
}

function shake(magnitude) {
  G.shakeMag = Math.max(G.shakeMag, magnitude);
  G.shakeT = 0.32;
}

/** Start a brand-new run with the given seed and show the map. */
function newRun(seed) {
  G.seed = seed >>> 0;
  G.rng = makeRng(G.seed);
  G.map = generateMap(G.rng);
  G.currentNodeId = null;
  G.available = G.map.rows[0].map((n) => n.id);
  G.depth = -1;
  G.player = { hp: 78, maxHp: 78, block: 0, str: 0, vuln: 0, weak: 0, poison: 0, flash: 0 };
  G.deck = STARTER_DECK.map((id) => makeCard(id));
  G.relics = [];
  G.gold = 60;
  G.combat = null;
  G.reward = null;
  G.shop = null;
  G.event = null;
  G.overlay = null;
  G.paused = false;
  G.stats = freshStats();
  G.floaters = [];
  G.particles = [];
  G.flyers = [];
  G.screen = 'map';
  logMsg('Choose your first chamber, keeper.');
}

/** Enter the chosen map chamber. */
function enterNode(node) {
  node.visited = true;
  G.currentNodeId = node.id;
  G.depth = node.row;
  G.available = [];
  Sound.select();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    G.screen = 'combat';
    startCombat(node.type, node.row);
  } else if (node.type === 'rest') {
    G.screen = 'rest';
    logMsg('A rest site. Heal, or forge a stronger card.');
  } else if (node.type === 'shop') {
    G.shop = makeShop();
    G.screen = 'shop';
    logMsg('The Moth Merchant spreads her wares.');
  } else if (node.type === 'event') {
    G.event = makeEvent();
    G.screen = 'event';
    logMsg('Something glimmers in the dark…');
  }
}

/** Room finished: back to the map with the next choices lit. */
function completeRoom() {
  const node = G.map.nodes[G.currentNodeId];
  G.stats.roomsCleared++;
  G.available = node ? node.children.slice() : [];
  G.combat = null;
  G.reward = null;
  G.shop = null;
  G.event = null;
  G.overlay = null;
  G.screen = 'map';
  logMsg('Choose your next chamber.');
}

function gainGold(amount) {
  G.gold += amount;
  G.stats.goldEarned += amount;
  Sound.coin();
}

/** Grant a random unowned relic (or a specific one); returns its id. */
function gainRelic(specificId) {
  const unowned = RELIC_POOL.filter((id) => !G.relics.includes(id));
  if (!unowned.length) {
    gainGold(60);
    return null;
  }
  const id = specificId && unowned.includes(specificId) ? specificId : G.rng.pick(unowned);
  G.relics.push(id);
  if (id === 'ember-heart') {
    G.player.maxHp += 10;
    G.player.hp += 10;
  }
  Sound.buff();
  return id;
}

function gainCard(id, upgraded) {
  G.deck.push(makeCard(id, upgraded));
}

/** Combat victory: gold, a card draft, a relic from elites, or the ending. */
function onCombatWon() {
  const node = G.map.nodes[G.currentNodeId];
  // The lantern rekindles a little after every victory.
  healPlayer(3);
  if (hasRelic('spore-cap')) healPlayer(4);
  if (node && node.type === 'boss') {
    G.stats.roomsCleared++;
    G.screen = 'victory';
    Sound.victory();
    burst(640, 300, PAL.gold, 90, 340);
    burst(640, 300, PAL.teal, 60, 260);
    logMsg('The Hollow Warden is defeated. The light returns!');
    return;
  }
  const elite = node && node.type === 'elite';
  const gold = elite ? G.rng.int(38, 58) : G.rng.int(18, 34);
  gainGold(gold);
  const cards = [];
  const seen = new Set();
  while (cards.length < 3) {
    const id = rollRewardCard(G.rng, elite ? 0.14 : 0);
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push(makeCard(id));
  }
  G.reward = {
    gold,
    elite,
    cards,
    relic: elite ? gainRelic() : null,
  };
  G.screen = 'reward';
  logMsg('Victory! Choose a card for your deck.');
}

function onCombatLost() {
  G.screen = 'defeat';
  Sound.defeat();
  logMsg('The lantern goes dark.');
}

/** Shop stock, priced with the Gilded Key discount when owned. */
function makeShop() {
  const discount = hasRelic('gilded-key') ? 0.75 : 1;
  const price = (base) => Math.max(5, Math.round(base * discount));
  const cards = [];
  const seen = new Set();
  while (cards.length < 3) {
    const id = rollRewardCard(G.rng, 0.08);
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push({ inst: makeCard(id), price: price(cardPrice(id)), sold: false });
  }
  const unowned = RELIC_POOL.filter((id) => !G.relics.includes(id));
  return {
    cards,
    relic: unowned.length ? { id: G.rng.pick(unowned), price: price(160), sold: false } : null,
    healPrice: price(40),
    healSold: false,
    removePrice: price(60),
    removeSold: false,
    message: '',
  };
}

/** One of four hand-written cave events with real choices. */
function makeEvent() {
  const rng = G.rng;
  const events = [
    {
      icon: 'lantern',
      title: 'The Glimmering Shrine',
      text: 'A shrine of fused crystals hums with stored light. Offerings of old coins glitter at its base, and the air feels kind.',
      choices: [
        { label: 'Pray at the shrine (heal 14 HP)', run: () => { healPlayer(14); return 'Warm light washes over you. The aches of the descent fade.'; } },
        { label: 'Pry out a crystal (gain 65 gold, take 6 damage)', run: () => {
          gainGold(65);
          G.player.hp = Math.max(1, G.player.hp - 6);
          return 'The crystal comes free with a shriek of stone — and a shower of sharp shards. Still, gold is gold.';
        } },
        { label: 'Leave it be', run: () => 'Some lights are best left burning where they are.' },
      ],
    },
    {
      icon: 'wing',
      title: 'A Wandering Moth',
      text: 'A moth the size of a cat circles your lantern, dusting the dark with gold. It seems… friendly. And knowledgeable.',
      choices: [
        { label: 'Feed it 25 gold dust (upgrade a random card)', run: () => {
          if (G.gold < 25) return 'You have no gold to spare. The moth drifts away, disappointed.';
          G.gold -= 25;
          const candidates = G.deck.filter((c) => !c.up);
          if (candidates.length) {
            const card = rng.pick(candidates);
            card.up = true;
            return 'The moth brushes a wing across your deck. ' + cardName(card) + ' glows brighter now.';
          }
          gainGold(40);
          return 'Your deck already shines. The moth shakes loose 40 gold instead.';
        } },
        { label: 'Follow its flutter (gain a random card)', run: () => {
          const id = rollRewardCard(rng, 0.1);
          gainCard(id);
          return 'It leads you to a fallen keeper\'s pack. Inside: ' + CARD_DEFS[id].name + ', added to your deck.';
        } },
        { label: 'Shoo it away', run: () => 'It spirals up into the dark, taking its secrets with it.' },
      ],
    },
    {
      icon: 'coin',
      title: 'The Sunken Cache',
      text: 'Half-buried in black sand: a strongbox banded in brass, its lock long rusted. Something inside shifts when you nudge it.',
      choices: [
        { label: 'Force it open (gain 55–95 gold, maybe a trap)', run: () => {
          const gold = rng.int(55, 95);
          gainGold(gold);
          if (rng.chance(0.45)) {
            G.player.hp = Math.max(1, G.player.hp - 8);
            return 'Gold! ' + gold + ' of it — and a spring-loaded dart for your trouble. Worth it. Probably.';
          }
          return 'The lid sighs open on ' + gold + ' gold and nothing worse than dust.';
        } },
        { label: 'Walk on by', run: () => 'The deep keeps its secrets, and you keep your skin.' },
      ],
    },
    {
      icon: 'eye',
      title: 'The Whispering Statue',
      text: 'A keeper carved in obsidian, lantern raised, mouth open mid-word. If you press your ear close, the stone is still speaking.',
      choices: [
        { label: 'Listen closely (gain a relic, lose 7 Max HP)', run: () => {
          G.player.maxHp = Math.max(30, G.player.maxHp - 7);
          G.player.hp = Math.min(G.player.hp, G.player.maxHp);
          const id = gainRelic();
          return id
            ? 'The whisper costs you a memory you will not miss. It leaves you the ' + RELIC_DEFS[id].name + '.'
            : 'The whisper fades. You feel lighter, and poorer in ways gold cannot fix.';
        } },
        { label: 'Rest in its shadow (heal 10 HP)', run: () => { healPlayer(10); return 'For a little while, the dark cannot find you here.'; } },
        { label: 'Leave the statue to its whispering', run: () => 'Some words are load-bearing. You move on.' },
      ],
    },
  ];
  return rng.pick(events);
}

// ---- Input -----------------------------------------------------------------
function handleAction(action, data) {
  Sound.unlocked = true;
  Sound.ensure();
  switch (action) {
    case 'sound':
      Sound.toggleMute();
      if (!Sound.muted) Sound.click();
      break;
    case 'start':
      Sound.click();
      newRun(G.seed);
      break;
    case 'newRun':
      Sound.click();
      newRun(randomSeed());
      break;
    case 'title':
      G.screen = 'title';
      G.paused = false;
      G.overlay = null;
      G.seed = randomSeed();
      break;
    case 'node':
      if (G.available.includes(data.id)) enterNode(data);
      break;
    case 'card': {
      const C = G.combat;
      if (!C || C.phase !== 'player') break;
      if (C.selectedUid === data.uid) { C.selectedUid = null; break; }
      if (!canPlay(data)) {
        logMsg('Not enough Energy for ' + cardName(data) + '.');
        Sound.hurt();
        break;
      }
      if (needsTarget(data)) {
        C.selectedUid = data.uid;
        Sound.select();
        logMsg('Choose a target for ' + cardName(data) + '.');
      } else {
        playCard(data, null);
      }
      break;
    }
    case 'enemy': {
      const C = G.combat;
      if (!C || C.selectedUid === null) break;
      const inst = C.hand.find((c) => c.uid === C.selectedUid);
      if (inst) playCard(inst, data);
      break;
    }
    case 'endTurn':
      Sound.click();
      endTurn();
      break;
    case 'rewardCard':
      gainCard(data.id, data.up);
      Sound.buff();
      logMsg(cardName(data) + ' added to your deck.');
      completeRoom();
      break;
    case 'rewardSkip':
      Sound.click();
      completeRoom();
      break;
    case 'restHeal':
      healPlayer(Math.floor(G.player.maxHp * 0.3));
      completeRoom();
      break;
    case 'restUpgrade':
      if (G.deck.some((c) => !c.up)) G.overlay = { kind: 'upgrade' };
      else logMsg('Every card is already upgraded.');
      break;
    case 'shopCard':
      if (!data.sold && G.gold >= data.price) {
        G.gold -= data.price;
        data.sold = true;
        gainCard(data.inst.id, data.inst.up);
        G.shop.message = cardName(data.inst) + ' added to your deck.';
        Sound.coin();
      }
      break;
    case 'shopRelic':
      if (data && !data.sold && G.gold >= data.price) {
        G.gold -= data.price;
        data.sold = true;
        gainRelic(data.id);
        G.shop.message = RELIC_DEFS[data.id].name + ' is yours.';
        Sound.coin();
      }
      break;
    case 'shopHeal':
      if (!G.shop.healSold && G.gold >= G.shop.healPrice) {
        G.gold -= G.shop.healPrice;
        G.shop.healSold = true;
        healPlayer(22);
        G.shop.message = 'Warm broth. Almost like home.';
      }
      break;
    case 'shopRemove':
      if (!G.shop.removeSold && G.gold >= G.shop.removePrice) G.overlay = { kind: 'remove' };
      break;
    case 'gridCard': {
      if (!G.overlay) break;
      if (G.overlay.kind === 'upgrade') {
        data.up = true;
        Sound.buff();
        logMsg(cardName(data) + ' forged stronger.');
        G.overlay = null;
        completeRoom();
      } else if (G.overlay.kind === 'remove') {
        G.deck = G.deck.filter((c) => c.uid !== data.uid);
        G.gold -= G.shop.removePrice;
        G.shop.removeSold = true;
        G.shop.message = cardName(data) + ' forgotten.';
        Sound.coin();
        G.overlay = null;
      }
      break;
    }
    case 'eventChoice':
      G.event.result = data.run();
      Sound.select();
      break;
    case 'leaveRoom':
      Sound.click();
      completeRoom();
      break;
    case 'deck':
      G.overlay = G.overlay ? null : { kind: 'deck' };
      Sound.click();
      break;
    case 'map':
      if (G.screen === 'mapView') G.screen = G.returnScreen;
      else if (['combat', 'reward', 'rest', 'shop', 'event'].includes(G.screen)) {
        G.returnScreen = G.screen;
        G.screen = 'mapView';
      }
      Sound.click();
      break;
    case 'closeOverlay':
      if (G.overlay) G.overlay = null;
      else if (G.screen === 'mapView') G.screen = G.returnScreen;
      break;
    case 'resume':
      G.paused = false;
      break;
    default:
      break;
  }
}

function onKeyDown(event) {
  const key = event.key;
  if (key === ' ' || key === 'Spacebar') event.preventDefault();
  Sound.unlocked = true;
  Sound.ensure();
  if (key === 'Escape') {
    if (G.overlay) { G.overlay = null; return; }
    if (G.screen === 'mapView') { G.screen = G.returnScreen; return; }
    if (G.combat && G.combat.selectedUid !== null) { G.combat.selectedUid = null; return; }
    if (['combat', 'map', 'reward', 'rest', 'shop', 'event'].includes(G.screen)) {
      G.paused = !G.paused;
    }
    return;
  }
  if (G.paused) return;
  const lower = key.toLowerCase();
  if (G.screen === 'title' && (key === 'Enter' || key === ' ')) {
    handleAction('start');
    return;
  }
  if ((G.screen === 'victory' || G.screen === 'defeat') && lower === 'r') {
    handleAction('newRun');
    return;
  }
  if (lower === 'd' && G.screen !== 'title') { handleAction('deck'); return; }
  if (lower === 'm' && G.screen !== 'title') { handleAction('map'); return; }
  if (G.overlay || G.screen === 'mapView') {
    if (G.screen === 'reward' && ['1', '2', '3'].includes(key)) {
      const inst = G.reward.cards[Number(key) - 1];
      if (inst) handleAction('rewardCard', inst);
    }
    return;
  }
  if (G.screen === 'reward' && ['1', '2', '3'].includes(key)) {
    const inst = G.reward.cards[Number(key) - 1];
    if (inst) handleAction('rewardCard', inst);
    return;
  }
  if (G.screen !== 'combat' || !G.combat) return;
  if (lower === 'e' || key === ' ') {
    handleAction('endTurn');
    return;
  }
  if (/^[1-9]$/.test(key)) {
    const inst = G.combat.hand[Number(key) - 1];
    if (inst) handleAction('card', inst);
  }
}

// ---- Screenshot staging (?shot=cover|map|reward|boss) ---------------------
/** Build a rich, deterministic mid-run state for storefront screenshots. */
function stageShot(name) {
  newRun(20261212);
  // A developed deck, relics, gold and a half-spent health bar.
  G.deck = ['strike', 'strike', 'guard', 'guard', 'flare', 'ember-slash', 'twin-sparks',
    'aegis-veil', 'shatter', 'flame-wave', 'venom-drip', 'deep-breath', 'mirror-shard',
    'eternal-flame', 'stone-skin', 'leech-light', 'blinding-flash', 'oil-slick']
    .map((id, i) => makeCard(id, i === 8 || i === 5));
  G.relics = ['ember-heart', 'moth-wing', 'crystal-lens', 'stone-idol'];
  G.player.maxHp = 88;
  G.player.hp = 61;
  G.gold = 147;
  G.stats = { roomsCleared: 6, enemiesSlain: 11, cardsPlayed: 34, damageDealt: 212, goldEarned: 168 };
  // Walk a visited path down to depth 7.
  let node = G.map.rows[0][1];
  for (let row = 0; row <= 6; row++) {
    node.visited = true;
    G.currentNodeId = node.id;
    G.depth = node.row;
    if (row < 6) node = G.map.nodes[node.children[0]];
  }
  G.available = node.children.slice();

  if (name === 'map') {
    G.screen = 'map';
    logMsg('Choose your next chamber — the Warden waits at the bottom.');
    return;
  }
  if (name === 'shop' || name === 'rest' || name === 'event' || name === 'deck') {
    if (name === 'shop') { G.shop = makeShop(); G.shop.message = 'Relics, broth and second chances.'; G.screen = 'shop'; }
    if (name === 'rest') { G.screen = 'rest'; }
    if (name === 'event') { G.event = makeEvent(); G.screen = 'event'; }
    if (name === 'deck') { G.screen = 'map'; G.overlay = { kind: 'deck' }; }
    return;
  }
  if (name === 'reward') {
    G.reward = {
      gold: 38,
      elite: true,
      relic: 'deep-bell',
      cards: [makeCard('lantern-nova'), makeCard('execution-glow'), makeCard('crystal-heart')],
    };
    G.relics.push('deep-bell');
    G.screen = 'reward';
    return;
  }
  if (name === 'boss') {
    // Advance the visited path to the rest site before the boss.
    let n2 = node;
    while (n2.row < 13) {
      n2 = G.map.nodes[n2.children[0]];
      n2.visited = true;
      G.currentNodeId = n2.id;
      G.depth = n2.row;
    }
    G.player.hp = 41;
    G.gold = 86;
    G.relics.push('deep-bell', 'warden-eye');
    G.deck.push(makeCard('lantern-nova'), makeCard('crystal-heart', true));
    const bossNode = G.map.rows[MAP_ROWS - 1][0];
    bossNode.visited = true;
    G.currentNodeId = bossNode.id;
    G.depth = bossNode.row;
    G.available = [];
    G.screen = 'combat';
    startCombat('boss', 14);
    const C = G.combat;
    const boss = C.enemies[0];
    boss.hp = 97;
    boss.vuln = 2;
    boss.poison = 4;
    boss.str = 2;
    boss.intent = { kind: 'attack', dmg: 15, weight: 1 };
    C.hand = [makeCard('lantern-nova'), makeCard('shatter', true), makeCard('aegis-veil'),
      makeCard('twin-sparks'), makeCard('rekindle')];
    C.energy = 3;
    C.turn = 6;
    G.player.block = 12;
    G.player.str = 2;
    logMsg('The Hollow Warden raises every stolen light against you!');
    return;
  }
  // cover: a lively mid-game fight against three spirits.
  G.screen = 'combat';
  startCombat('battle', 6);
  const C = G.combat;
  C.enemies = [
    makeEnemy('crystal-crab', G.rng, 6),
    makeEnemy('hollow-acolyte', G.rng, 6),
    makeEnemy('glow-moth', G.rng, 6),
  ];
  C.enemies[0].hp = 24; C.enemies[0].block = 9;
  C.enemies[0].intent = { kind: 'defend', block: 9, weight: 1 };
  C.enemies[1].hp = 31; C.enemies[1].vuln = 2; C.enemies[1].poison = 3; C.enemies[1].str = 2;
  C.enemies[1].intent = { kind: 'attack', dmg: 9, weight: 1 };
  C.enemies[2].hp = 18;
  C.enemies[2].intent = { kind: 'buff', str: 1, weight: 1 };
  C.hand = [makeCard('shatter', true), makeCard('flame-wave'), makeCard('aegis-veil'),
    makeCard('twin-sparks'), makeCard('eternal-flame')];
  C.drawPile = Array.from({ length: 12 }, () => makeCard('strike'));
  C.discard = Array.from({ length: 6 }, () => makeCard('guard'));
  C.energy = 3;
  C.turn = 3;
  G.player.block = 9;
  G.player.str = 1;
  logMsg('The Acolyte is Vulnerable — Shatter would hit for 25!');
}

// ---- Boot, loop, effects ---------------------------------------------------
function updateEffects(dt) {
  for (const f of G.floaters) { f.t += dt; f.y -= 42 * dt; }
  G.floaters = G.floaters.filter((f) => f.t < f.life);
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
  for (const flyer of G.flyers) flyer.t += dt;
  G.flyers = G.flyers.filter((f) => f.t < f.dur);
  if (G.shakeT > 0) {
    G.shakeT -= dt;
    if (G.shakeT <= 0) G.shakeMag = 0;
  }
}

function drawEffects(ctx) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    circle(ctx, p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  for (const flyer of G.flyers) {
    const k = flyer.t / flyer.dur;
    const x = flyer.x0 + (flyer.x1 - flyer.x0) * k;
    const y = flyer.y0 + (flyer.y1 - flyer.y0) * k - Math.sin(k * Math.PI) * 90;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((k - 0.5) * 0.7);
    ctx.globalAlpha = 1 - k * 0.35;
    const s = 1 - k * 0.45;
    drawCardFace(ctx, flyer.inst, -58 * s, -78 * s, 116 * s, 156 * s, {});
    ctx.restore();
  }
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - (f.t / f.life) * (f.t / f.life));
    txtShadow(ctx, f.text, f.x, f.y, f.size, f.color);
  }
  ctx.globalAlpha = 1;
}

function draw(ctx) {
  G.hits = [];
  G.tooltip = null;
  ctx.save();
  if (G.shakeMag > 0) {
    ctx.translate((Math.random() - 0.5) * G.shakeMag, (Math.random() - 0.5) * G.shakeMag);
  }
  const t = G.time;
  switch (G.screen) {
    case 'title': drawTitle(ctx, t); break;
    case 'map': drawMapScreen(ctx, t); break;
    case 'mapView': drawMapScreen(ctx, t); break;
    case 'combat': drawCombat(ctx, t); break;
    case 'reward': drawReward(ctx, t); break;
    case 'rest': drawRest(ctx, t); break;
    case 'shop': drawShop(ctx, t); break;
    case 'event': drawEvent(ctx, t); break;
    case 'victory': drawEnd(ctx, t, true); break;
    case 'defeat': drawEnd(ctx, t, false); break;
    default: drawTitle(ctx, t); break;
  }
  drawEffects(ctx);
  ctx.restore();
  if (G.overlay) drawCardGridOverlay(ctx, t);
  if (G.paused) drawPause(ctx, t);
  drawTooltip(ctx);
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  G.shot = params.get('shot');
  G.seed = seedFromUrl() || randomSeed();
  G.rng = makeRng(G.seed);
  G.stats = freshStats();
  G.map = generateMap(makeRng(G.seed));
  G.deck = STARTER_DECK.map((id) => makeCard(id));
  if (G.shot && ['cover', 'map', 'reward', 'boss', 'shop', 'rest', 'event', 'deck'].includes(G.shot)) {
    stageShot(G.shot);
  }

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
    canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * VIEW_W,
      y: (event.clientY - rect.top) / rect.height * VIEW_H,
    };
  }
  canvas.addEventListener('mousemove', (event) => { G.mouse = toGameCoords(event); });
  canvas.addEventListener('click', (event) => {
    G.mouse = toGameCoords(event);
    if (G.paused) {
      const hit = G.hits.slice().reverse().find((h) =>
        ['resume', 'newRun', 'title'].includes(h.action) &&
        G.mouse.x >= h.x && G.mouse.x <= h.x + h.w && G.mouse.y >= h.y && G.mouse.y <= h.y + h.h);
      if (hit) handleAction(hit.action, hit.data);
      return;
    }
    const candidates = G.hits
      .map((hit, index) => ({ hit, index }))
      .filter(({ hit }) => G.mouse.x >= hit.x && G.mouse.x <= hit.x + hit.w &&
        G.mouse.y >= hit.y && G.mouse.y <= hit.y + hit.h)
      .sort((a, b) => ((b.hit.z || 0) - (a.hit.z || 0)) || (b.index - a.index));
    if (candidates.length) {
      const { hit } = candidates[0];
      handleAction(hit.action, hit.data);
    } else if (G.combat && G.combat.selectedUid !== null && G.screen === 'combat') {
      G.combat.selectedUid = null;
    }
  });
  window.addEventListener('keydown', onKeyDown);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.paused) {
      G.time += dt;
      if (G.screen === 'combat') updateCombat(dt);
      updateEffects(dt);
    }
    draw(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', boot);
