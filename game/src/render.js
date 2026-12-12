// render.js — all screens of Lanterns of the Hollow Deep on one 1280×720
// canvas: title, branching map, combat (hand, energy, intents, piles,
// mini-map strip), card rewards, rest site, shop, events, deck overlay,
// pause, victory and defeat. Rendering also registers click hit-regions.
'use strict';

const VIEW_W = 1280;
const VIEW_H = 720;

function txt(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || PAL.cream;
  ctx.fillText(str, x, y);
}

function txtShadow(ctx, str, x, y, size, color, align, weight) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  txt(ctx, str, x, y, size, color, align, weight);
  ctx.restore();
}

/** Wrap text to a pixel width; returns lines (honours explicit \n). */
function wrapLines(ctx, str, maxWidth, size, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px Georgia, serif';
  const lines = [];
  for (const paragraph of String(str).split('\n')) {
    const words = paragraph.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

function mouseIn(x, y, w, h) {
  return G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
}

/** A clickable button; registers its hit-region for main.js. */
function button(ctx, x, y, w, h, label, action, data, opts) {
  const o = opts || {};
  const hover = !o.disabled && mouseIn(x, y, w, h);
  ctx.save();
  if (o.glow || hover) {
    ctx.shadowColor = o.glowColor || 'rgba(255,179,71,0.8)';
    ctx.shadowBlur = hover ? 22 : 14;
  }
  rr(ctx, x, y, w, h, o.radius || 12);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (o.disabled) { grad.addColorStop(0, '#2a3054'); grad.addColorStop(1, '#1c2142'); }
  else if (o.primary) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#e07f2e'); }
  else if (o.teal) { grad.addColorStop(0, '#17a58c'); grad.addColorStop(1, '#0e7a66'); }
  else { grad.addColorStop(0, hover ? '#333d78' : '#252d5e'); grad.addColorStop(1, '#1b2148'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = o.disabled ? PAL.faint : (o.primary ? '#ffe1ae' : PAL.teal);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  txt(ctx, label, x + w / 2, y + h / 2 + 1, o.size || 20,
    o.disabled ? PAL.faint : (o.primary ? '#2a1602' : PAL.cream));
  if (!o.disabled && action) G.hits.push({ x, y, w, h, action, data });
  return hover;
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(18,23,54,' + (alpha === undefined ? 0.92 : alpha) + ')';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45,226,196,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** Top HUD shared by map/combat/room screens: HP, gold, depth, relics. */
function drawHud(ctx) {
  ctx.fillStyle = 'rgba(10,14,36,0.88)';
  ctx.fillRect(0, 0, VIEW_W, 54);
  ctx.fillStyle = 'rgba(45,226,196,0.5)';
  ctx.fillRect(0, 54, VIEW_W, 2);
  const p = G.player;
  drawIcon(ctx, 'heart', 30, 27, 30, PAL.coral);
  // HP bar.
  rr(ctx, 52, 15, 158, 24, 8);
  ctx.fillStyle = '#2a1430'; ctx.fill();
  const frac = Math.max(0, p.hp / p.maxHp);
  if (frac > 0) {
    rr(ctx, 52, 15, Math.max(16, 158 * frac), 24, 8);
    ctx.fillStyle = frac > 0.35 ? '#e14b6b' : '#ff3860'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,246,229,0.5)'; ctx.lineWidth = 1.5;
  rr(ctx, 52, 15, 158, 24, 8); ctx.stroke();
  txt(ctx, p.hp + ' / ' + p.maxHp, 131, 28, 18, PAL.cream);
  if (p.block > 0) {
    drawIcon(ctx, 'shield', 232, 27, 28, PAL.teal);
    txt(ctx, String(p.block), 254, 28, 19, PAL.teal, 'left');
  }
  drawIcon(ctx, 'coin', 292, 27, 28, PAL.gold);
  txt(ctx, String(G.gold), 312, 28, 19, PAL.gold, 'left');
  txt(ctx, 'Depth ' + Math.max(1, G.depth + 1) + ' / ' + MAP_ROWS, 372, 28, 18, PAL.muted, 'left');
  // Relics row with hover tooltips.
  let rx = 512;
  for (const id of G.relics) {
    const def = RELIC_DEFS[id];
    circle(ctx, rx, 27, 19, 'rgba(37,45,94,0.95)');
    ctx.strokeStyle = def.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(rx, 27, 19, 0, Math.PI * 2); ctx.stroke();
    drawIcon(ctx, def.icon, rx, 27, 27, def.color);
    if (mouseIn(rx - 19, 8, 38, 38)) {
      G.tooltip = { title: def.name, body: def.text };
    }
    rx += 44;
  }
  button(ctx, 966, 9, 104, 37, 'Deck ' + G.deck.length + ' [D]', 'deck', null, { size: 16 });
  button(ctx, 1078, 9, 82, 37, 'Map [M]', 'map', null, { size: 16 });
  button(ctx, 1168, 9, 98, 37, Sound.muted ? 'Sound OFF' : 'Sound ON', 'sound', null, { size: 15 });
}

/** Status chips (Strength/Vulnerable/Weak/Poison) centred at x, top y. */
function drawStatusChips(ctx, unit, x, y) {
  const chips = [];
  if (unit.str) chips.push(['STR ' + unit.str, PAL.coral]);
  if (unit.vuln) chips.push(['VULN ' + unit.vuln, PAL.pink]);
  if (unit.weak) chips.push(['WEAK ' + unit.weak, '#b388ff']);
  if (unit.poison) chips.push(['POISON ' + unit.poison, '#95d5b2']);
  if (!chips.length) return;
  ctx.font = 'bold 14px Georgia, serif';
  let total = 0;
  const widths = chips.map(([label]) => {
    const w = ctx.measureText(label).width + 16;
    total += w + 6;
    return w;
  });
  let cx = x - total / 2;
  chips.forEach(([label, color], i) => {
    rr(ctx, cx, y, widths[i], 21, 10);
    ctx.fillStyle = 'rgba(10,14,36,0.88)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
    txt(ctx, label, cx + widths[i] / 2, y + 11, 14, color);
    cx += widths[i] + 6;
  });
}

/** One card face. opts: {dim, selected, glow, number} */
function drawCardFace(ctx, inst, x, y, w, h, opts) {
  const o = opts || {};
  const st = cardStats(inst);
  const def = CARD_DEFS[inst.id];
  const k = w / 150;
  const rarityColor = RARITY_COLORS[def.rarity];
  ctx.save();
  if (o.glow || o.selected) {
    ctx.shadowColor = o.selected ? 'rgba(255,209,102,0.95)' : 'rgba(45,226,196,0.75)';
    ctx.shadowBlur = 24;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 5;
  }
  rr(ctx, x, y, w, h, 13 * k);
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  if (st.type === 'attack') { body.addColorStop(0, '#3d2148'); body.addColorStop(1, '#241536'); }
  else if (st.type === 'power') { body.addColorStop(0, '#4a2c14'); body.addColorStop(1, '#2c1a0c'); }
  else { body.addColorStop(0, '#123a44'); body.addColorStop(1, '#0c2630'); }
  ctx.fillStyle = body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = o.selected ? PAL.gold : rarityColor;
  ctx.lineWidth = (o.selected ? 4.5 : 3.2) * k;
  ctx.stroke();
  // Inner frame.
  rr(ctx, x + 6 * k, y + 6 * k, w - 12 * k, h - 12 * k, 9 * k);
  ctx.strokeStyle = 'rgba(255,246,229,0.22)';
  ctx.lineWidth = 1.4 * k;
  ctx.stroke();

  // Name (up to two lines, clear of the cost orb).
  const nameSize = (cardName(inst).length > 12 ? 14.5 : 16.5) * k;
  const nameLines = wrapLines(ctx, cardName(inst), w - 66 * k, nameSize);
  nameLines.slice(0, 2).forEach((line, i) => {
    txt(ctx, line, x + w / 2 + 12 * k, y + (20 + i * 17) * k, nameSize, PAL.cream);
  });
  // Type + rarity.
  const typeLabel = st.type.toUpperCase() + ' · ' + def.rarity.toUpperCase();
  txt(ctx, typeLabel, x + w / 2, y + 52 * k, 11.5 * k, rarityColor);
  // Art window.
  const ax = x + 13 * k, ay = y + 62 * k, aw = w - 26 * k, ah = 58 * k;
  rr(ctx, ax, ay, aw, ah, 8 * k);
  const artGrad = ctx.createRadialGradient(x + w / 2, ay + ah / 2, 4, x + w / 2, ay + ah / 2, aw * 0.62);
  artGrad.addColorStop(0, 'rgba(255,209,102,0.30)');
  artGrad.addColorStop(1, 'rgba(10,14,36,0.65)');
  ctx.fillStyle = artGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,229,0.3)';
  ctx.lineWidth = 1.3 * k;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = rarityColor;
  ctx.shadowBlur = 12 * k;
  drawIcon(ctx, def.icon, x + w / 2, ay + ah / 2, 46 * k, rarityColor);
  ctx.restore();
  // Rules text.
  const textLines = wrapLines(ctx, st.text, w - 22 * k, 15 * k);
  textLines.slice(0, 4).forEach((line, i) => {
    txt(ctx, line, x + w / 2, y + (140 + i * 19) * k, 15 * k, PAL.cream, 'center', 'normal');
  });
  if (st.exhaust && !/Exhaust/.test(st.text)) {
    txt(ctx, 'Exhaust', x + w / 2, y + h - 14 * k, 12.5 * k, PAL.muted, 'center', 'italic');
  }
  // Cost orb.
  const costAffordable = o.affordable !== false;
  circle(ctx, x + 17 * k, y + 17 * k, 17 * k, costAffordable ? PAL.amber : '#8a3b3b');
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2.2 * k;
  ctx.beginPath(); ctx.arc(x + 17 * k, y + 17 * k, 17 * k, 0, Math.PI * 2); ctx.stroke();
  txt(ctx, String(st.cost), x + 17 * k, y + 18 * k, 21 * k, costAffordable ? '#2a1602' : PAL.cream);
  // Keyboard number chip.
  if (o.number) {
    circle(ctx, x + w - 14 * k, y + 14 * k, 12 * k, 'rgba(10,14,36,0.9)');
    ctx.strokeStyle = PAL.muted; ctx.lineWidth = 1.4 * k;
    ctx.beginPath(); ctx.arc(x + w - 14 * k, y + 14 * k, 12 * k, 0, Math.PI * 2); ctx.stroke();
    txt(ctx, String(o.number), x + w - 14 * k, y + 15 * k, 14 * k, PAL.cream);
  }
  if (o.dim) {
    rr(ctx, x, y, w, h, 13 * k);
    ctx.fillStyle = 'rgba(8,10,28,0.55)';
    ctx.fill();
  }
  ctx.restore();
}

/** A face-down pile (draw / discard / exhaust) with its count. */
function drawPile(ctx, x, y, count, label, color) {
  ctx.save();
  rr(ctx, x + 4, y + 4, 62, 88, 9);
  ctx.fillStyle = 'rgba(10,14,36,0.6)'; ctx.fill();
  rr(ctx, x, y, 62, 88, 9);
  const grad = ctx.createLinearGradient(0, y, 0, y + 88);
  grad.addColorStop(0, '#252d5e'); grad.addColorStop(1, '#141b42');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.stroke();
  drawIcon(ctx, 'lantern', x + 31, y + 38, 40, color);
  circle(ctx, x + 54, y + 8, 15, PAL.amber);
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + 54, y + 8, 15, 0, Math.PI * 2); ctx.stroke();
  txt(ctx, String(count), x + 54, y + 9, 17, '#2a1602');
  txtShadow(ctx, label, x + 31, y + 104, 15, PAL.muted);
  ctx.restore();
}

/** Mini-map strip for the combat HUD (left column). */
function drawMiniMap(ctx, t) {
  const x0 = 14, y0 = 66, w = 114, h = 392;
  panel(ctx, x0, y0, w, h, 0.78);
  txt(ctx, 'MAP', x0 + w / 2, y0 + 17, 16, PAL.teal);
  txt(ctx, 'Depth ' + Math.max(1, G.depth + 1), x0 + w / 2, y0 + 36, 13, PAL.muted);
  const nodeXY = (node) => ({
    x: x0 + w / 2 + (node.x - 0.5) * 78,
    y: y0 + h - 30 - node.row * ((h - 96) / (MAP_ROWS - 1)),
  });
  ctx.strokeStyle = 'rgba(168,178,216,0.4)';
  ctx.lineWidth = 2;
  for (const node of G.map.nodes) {
    const a = nodeXY(node);
    for (const childId of node.children) {
      const b = nodeXY(G.map.nodes[childId]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (const node of G.map.nodes) {
    const p = nodeXY(node);
    const info = NODE_TYPES[node.type];
    const isCurrent = G.currentNodeId === node.id;
    const r = node.type === 'boss' ? 12 : 9.5;
    circle(ctx, p.x, p.y, r, node.visited || isCurrent ? info.color : 'rgba(27,33,72,0.95)');
    ctx.strokeStyle = isCurrent ? PAL.gold : info.color;
    ctx.lineWidth = isCurrent ? 3.2 : 1.8;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + (isCurrent ? 2 + Math.sin(t * 5) * 1.6 : 0), 0, Math.PI * 2); ctx.stroke();
    drawIcon(ctx, info.icon, p.x, p.y, r * 1.45, node.visited || isCurrent ? '#101736' : info.color);
  }
}

/** Intent bubble above an enemy: icon + exact numbers. */
function drawIntent(ctx, enemy, x, topY) {
  const it = enemy.intent;
  if (!it) return;
  const label = intentLabel(enemy);
  let icon = 'sword', color = PAL.coral;
  if (it.kind === 'defend') { icon = 'shield'; color = PAL.teal; }
  else if (it.kind === 'buff') { icon = 'buff'; color = PAL.amber; }
  else if (it.kind === 'debuff') { icon = 'debuff'; color = '#b388ff'; }
  else if (it.kind === 'attackDebuff') { icon = 'sword'; color = PAL.pink; }
  ctx.font = 'bold 19px Georgia, serif';
  const w = ctx.measureText(label).width + 58;
  const bx = x - w / 2, by = topY - 46;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 8;
  rr(ctx, bx, by, w, 38, 19);
  ctx.fillStyle = 'rgba(10,14,36,0.92)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Little tail pointing at the enemy.
  poly(ctx, [[x - 8, by + 37], [x + 8, by + 37], [x, by + 48]], 'rgba(10,14,36,0.92)');
  drawIcon(ctx, icon, bx + 24, by + 19, 27, color);
  txt(ctx, label, bx + 44 + ctx.measureText(label).width / 2, by + 20, 19, PAL.cream);
  ctx.restore();
  if (mouseIn(bx, by, w, 38)) {
    const tips = {
      attack: 'It will attack you for this much. Block or kill it first!',
      attackDebuff: 'It will attack and weaken you.',
      defend: 'It will gain Block. Poison and Piercing Ray ignore Block.',
      buff: 'It will gain Strength — its attacks will hit harder.',
      debuff: 'It will weaken you: Weak cuts your damage, Vulnerable raises damage taken.',
    };
    G.tooltip = { title: enemy.name + ' — ' + label, body: tips[it.kind] || '' };
  }
}

/** Combat screen: arena, keeper, enemies, piles, energy, fanned hand. */
function drawCombat(ctx, t) {
  const C = G.combat;
  drawBackground(ctx, t, C.nodeType === 'boss' ? 'boss' : 'cave');
  drawMiniMap(ctx, t);
  const player = G.player;

  // Enemies (dead ones fade and sink).
  C.enemies.forEach((enemy, i) => {
    const pos = enemyPos(i, C.enemies.length, enemy);
    const scale = enemyScale(enemy, C.enemies.length);
    const lungeX = enemy.lunge > 0 ? -Math.sin((0.38 - enemy.lunge) / 0.38 * Math.PI) * 46 : 0;
    if (enemy.dead) {
      if (enemy.deathT < 0.8) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - enemy.deathT / 0.8);
        drawEnemy(ctx, enemy, pos.x, pos.ground + enemy.deathT * 26, scale, t);
        ctx.restore();
      }
      return;
    }
    const selected = C.selectedUid !== null;
    const hovered = selected && mouseIn(pos.x - 78 * scale, pos.ground - 190 * scale, 156 * scale, 200 * scale);
    if (selected) {
      ctx.save();
      ctx.strokeStyle = hovered ? PAL.gold : 'rgba(255,107,107,0.75)';
      ctx.lineWidth = hovered ? 4 : 2.6;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.ground - 82 * scale, 82 * scale, 96 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawEnemy(ctx, enemy, pos.x + lungeX, pos.ground, scale, t);
    const topY = pos.ground - 178 * scale;
    drawIntent(ctx, enemy, pos.x, Math.max(118, topY));
    // Name + HP bar + block + statuses.
    txtShadow(ctx, enemy.name, pos.x, pos.ground + 15, 18, PAL.cream);
    const barW = ENEMY_DEFS[enemy.type].boss ? 250 : 168;
    rr(ctx, pos.x - barW / 2, pos.ground + 26, barW, 20, 9);
    ctx.fillStyle = '#2a1430'; ctx.fill();
    const frac = Math.max(0, enemy.hp / enemy.maxHp);
    if (frac > 0) {
      rr(ctx, pos.x - barW / 2, pos.ground + 26, Math.max(18, barW * frac), 20, 9);
      ctx.fillStyle = frac > 0.35 ? '#e14b6b' : '#ff3860'; ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,246,229,0.55)'; ctx.lineWidth = 1.6;
    rr(ctx, pos.x - barW / 2, pos.ground + 26, barW, 20, 9); ctx.stroke();
    txt(ctx, enemy.hp + ' / ' + enemy.maxHp, pos.x, pos.ground + 37, 16, PAL.cream);
    if (enemy.block > 0) {
      circle(ctx, pos.x - barW / 2 - 4, pos.ground + 36, 16, PAL.tealDark);
      ctx.strokeStyle = PAL.teal; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pos.x - barW / 2 - 4, pos.ground + 36, 16, 0, Math.PI * 2); ctx.stroke();
      txt(ctx, String(enemy.block), pos.x - barW / 2 - 4, pos.ground + 37, 16, PAL.cream);
    }
    drawStatusChips(ctx, enemy, pos.x, pos.ground + 47);
    G.hits.push({
      x: pos.x - 82 * scale, y: pos.ground - 196 * scale,
      w: 164 * scale, h: 210 * scale, action: 'enemy', data: enemy,
    });
  });

  // The lantern-keeper.
  drawKeeper(ctx, PLAYER_POS.x, PLAYER_POS.ground, 1.12, t, player.flash || 0);
  txtShadow(ctx, 'Lantern Keeper', PLAYER_POS.x, PLAYER_POS.ground + 15, 18, PAL.cream);
  rr(ctx, PLAYER_POS.x - 100, PLAYER_POS.ground + 26, 200, 21, 9);
  ctx.fillStyle = '#2a1430'; ctx.fill();
  const pFrac = Math.max(0, player.hp / player.maxHp);
  if (pFrac > 0) {
    rr(ctx, PLAYER_POS.x - 100, PLAYER_POS.ground + 26, Math.max(18, 200 * pFrac), 21, 9);
    ctx.fillStyle = pFrac > 0.35 ? '#e14b6b' : '#ff3860'; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,246,229,0.55)'; ctx.lineWidth = 1.6;
  rr(ctx, PLAYER_POS.x - 100, PLAYER_POS.ground + 26, 200, 21, 9); ctx.stroke();
  txt(ctx, player.hp + ' / ' + player.maxHp + ' HP', PLAYER_POS.x, PLAYER_POS.ground + 37, 16, PAL.cream);
  if (player.block > 0) {
    circle(ctx, PLAYER_POS.x - 104, PLAYER_POS.ground + 36, 17, PAL.tealDark);
    ctx.strokeStyle = PAL.teal; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(PLAYER_POS.x - 104, PLAYER_POS.ground + 36, 17, 0, Math.PI * 2); ctx.stroke();
    drawIcon(ctx, 'shield', PLAYER_POS.x - 104, PLAYER_POS.ground + 30, 17, PAL.cream);
    txt(ctx, String(player.block), PLAYER_POS.x - 104, PLAYER_POS.ground + 44, 14, PAL.cream);
  }
  drawStatusChips(ctx, player, PLAYER_POS.x, PLAYER_POS.ground + 47);
  if (C.powers.plated || C.powers.aura || C.powers.drawPlus) {
    const parts = [];
    if (C.powers.plated) parts.push('Plated ' + C.powers.plated);
    if (C.powers.aura) parts.push('Aura ' + C.powers.aura);
    if (C.powers.drawPlus) parts.push('Draw +' + C.powers.drawPlus);
    txtShadow(ctx, 'Powers: ' + parts.join(' · '), PLAYER_POS.x, PLAYER_POS.ground - 196, 16, PAL.gold);
  }

  // Turn banner / prompt.
  const prompt = C.phase === 'won' ? 'Victory!'
    : C.phase === 'lost' ? 'The lantern goes dark…'
    : C.phase === 'enemy' ? 'Enemy turn…'
    : C.selectedUid !== null ? 'Choose a target  (Esc to cancel)'
    : 'Turn ' + C.turn + ' — click a card, then a target';
  panel(ctx, 440, 64, 400, 38, 0.72);
  txt(ctx, prompt, 640, 84, 19, C.selectedUid !== null ? PAL.gold : PAL.cream);
  if (G.log) txtShadow(ctx, G.log, 640, 122, 17, PAL.muted);

  drawHud(ctx);

  // Piles.
  drawPile(ctx, 28, 486, C.drawPile.length, 'DRAW', PAL.teal);
  drawPile(ctx, 1190, 486, C.discard.length, 'DISCARD', PAL.amber);
  if (C.exhaustPile.length) {
    txtShadow(ctx, 'Exhausted: ' + C.exhaustPile.length, 1221, 612, 14, PAL.faint);
  }

  // Energy orb.
  const ex = 92, ey = 646;
  ctx.save();
  ctx.shadowColor = 'rgba(255,179,71,0.85)';
  ctx.shadowBlur = 26;
  const orb = ctx.createRadialGradient(ex - 14, ey - 16, 6, ex, ey, 52);
  orb.addColorStop(0, '#ffe1ae'); orb.addColorStop(0.55, '#ffb347'); orb.addColorStop(1, '#c96a1e');
  circle(ctx, ex, ey, 50, orb);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, 50, 0, Math.PI * 2); ctx.stroke();
  txt(ctx, C.energy + '/' + C.maxEnergy, ex, ey - 8, 40, '#2a1602');
  txt(ctx, 'ENERGY', ex, ey + 24, 15, '#5c3a14');
  ctx.restore();

  // End turn.
  button(ctx, 1052, 636, 200, 60, 'END TURN  [E]', 'endTurn', null, {
    primary: C.phase === 'player', disabled: C.phase !== 'player', size: 22, glow: C.phase === 'player',
  });

  drawHand(ctx, t);
}

/** The fanned hand of cards along the bottom. */
function drawHand(ctx, t) {
  const C = G.combat;
  const n = C.hand.length;
  if (!n) {
    if (C.phase === 'player') txtShadow(ctx, 'No cards in hand — End Turn [E]', 640, 622, 21, PAL.muted);
    return;
  }
  const cardW = 152, cardH = 200;
  const spacing = n === 1 ? 0 : Math.min(140, 800 / (n - 1));
  const totalW = spacing * (n - 1);
  // Determine hovered card (topmost = last drawn wins, so scan in reverse).
  let hoverIndex = -1;
  const rects = C.hand.map((inst, i) => {
    const cx = 640 - totalW / 2 + i * spacing;
    const arc = Math.abs(i - (n - 1) / 2) * 6;
    return { cx, top: 714 - cardH + arc, rot: (i - (n - 1) / 2) * 0.042 };
  });
  for (let i = n - 1; i >= 0; i--) {
    const r = rects[i];
    if (mouseIn(r.cx - cardW / 2, r.top, cardW, cardH)) { hoverIndex = i; break; }
  }
  C.hoverUid = hoverIndex >= 0 ? C.hand[hoverIndex].uid : null;
  const order = C.hand.map((_, i) => i).sort((a, b) => {
    const rank = (i) => (i === hoverIndex ? 2 : C.hand[i].uid === C.selectedUid ? 1 : 0);
    return rank(a) - rank(b);
  });
  for (const i of order) {
    const inst = C.hand[i];
    const st = cardStats(inst);
    const selected = inst.uid === C.selectedUid;
    const hovered = i === hoverIndex;
    const lift = selected ? 44 : hovered ? 36 : 0;
    const scale = selected || hovered ? 1.09 : 1;
    const r = rects[i];
    ctx.save();
    ctx.translate(r.cx, r.top + cardH - lift);
    ctx.rotate(selected || hovered ? 0 : r.rot);
    ctx.scale(scale, scale);
    drawCardFace(ctx, inst, -cardW / 2, -cardH, cardW, cardH, {
      selected,
      glow: hovered && !selected,
      number: i + 1 <= 9 ? i + 1 : null,
      affordable: st.cost <= C.energy,
      dim: C.phase !== 'player' || st.cost > C.energy,
    });
    ctx.restore();
    G.hits.push({
      x: r.cx - cardW / 2, y: r.top - lift, w: cardW, h: cardH,
      action: 'card', data: inst, z: selected || hovered ? 5 : 1,
    });
  }
}

/** Title screen with how-to-play. */
function drawTitle(ctx, t) {
  drawBackground(ctx, t, 'cave');
  // Hero tableau: keeper facing two spirits.
  drawKeeper(ctx, 252, 470, 1.5, t, 0);
  const moth = { type: 'glow-moth', flash: 0, bobPhase: 1 };
  const crab = { type: 'crystal-crab', flash: 0, bobPhase: 3 };
  drawEnemy(ctx, moth, 1006, 446, 1.05, t);
  drawEnemy(ctx, crab, 1148, 462, 1.05, t);
  txtShadow(ctx, 'LANTERNS', 640, 104, 76, PAL.gold);
  txtShadow(ctx, 'of the Hollow Deep', 640, 162, 44, PAL.teal);
  txtShadow(ctx, 'A roguelike deckbuilder — carry the last light down, or the dark keeps it.',
    640, 204, 20, PAL.cream, 'center', 'italic');

  panel(ctx, 330, 232, 620, 252, 0.9);
  txt(ctx, 'HOW TO PLAY', 640, 258, 23, PAL.amber);
  const lines = [
    'Descend 15 chambers on the branching map. The Hollow Warden waits at the bottom.',
    'Each turn you have 3 Energy and draw 5 cards. Click a card, then click its target.',
    'Enemy intent bubbles show exactly what they will do — block, burst, or debuff first.',
    'Vulnerable: +50% damage taken · Weak: −25% dealt · Poison ticks each turn.',
    'Win fights to draft new cards, earn gold and find relics. Rest to heal or upgrade.',
    'Elites guard relics. Shops sell power. Death ends the run — the seed starts a new one.',
  ];
  lines.forEach((line, i) => {
    txt(ctx, line, 640, 292 + i * 30, 16.8, PAL.cream, 'center', 'normal');
  });
  button(ctx, 490, 512, 300, 64, '▶  START THE DESCENT', 'start', null,
    { primary: true, size: 24, glow: true });
  txtShadow(ctx, 'Mouse: click cards & targets · Keys: 1–9 play card · E end turn · M map · D deck · Esc pause',
    640, 612, 17, PAL.muted);
  txtShadow(ctx, 'Run seed: ' + G.seed + '   (same seed = same cave)', 640, 644, 16, PAL.faint);
  button(ctx, 1146, 16, 118, 40, Sound.muted ? 'Sound OFF' : 'Sound ON', 'sound', null, { size: 15 });
}

/** Full branching map screen. */
function drawMapScreen(ctx, t) {
  drawBackground(ctx, t, 'cave');
  drawHud(ctx);
  txtShadow(ctx, 'THE DESCENT', 560, 88, 34, PAL.gold);
  txtShadow(ctx, G.available.length
    ? 'Choose your next chamber — the Warden waits at the bottom.'
    : 'Your path so far.',
  560, 120, 18, PAL.cream, 'center', 'italic');
  const nodeXY = (node) => ({
    x: 170 + node.x * 780,
    y: 648 - node.row * ((648 - 156) / (MAP_ROWS - 1)),
  });
  // Paths.
  for (const node of G.map.nodes) {
    const a = nodeXY(node);
    for (const childId of node.children) {
      const child = G.map.nodes[childId];
      const b = nodeXY(child);
      const onPath = node.visited && child.visited;
      const isChoice = G.currentNodeId === node.id && G.available.includes(childId);
      ctx.strokeStyle = isChoice ? 'rgba(255,209,102,0.95)'
        : onPath ? 'rgba(45,226,196,0.85)' : 'rgba(168,178,216,0.32)';
      ctx.lineWidth = isChoice || onPath ? 4 : 2.4;
      ctx.setLineDash(isChoice ? [8, 6] : []);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Chambers.
  for (const node of G.map.nodes) {
    const p = nodeXY(node);
    const info = NODE_TYPES[node.type];
    const isCurrent = G.currentNodeId === node.id;
    const isAvailable = G.available.includes(node.id);
    const r = node.type === 'boss' ? 30 : 21;
    ctx.save();
    if (isAvailable) {
      ctx.shadowColor = 'rgba(255,209,102,0.9)';
      ctx.shadowBlur = 18 + Math.sin(t * 5) * 7;
    }
    circle(ctx, p.x, p.y, r, node.visited || isAvailable ? info.color : 'rgba(27,33,72,0.95)');
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isCurrent ? PAL.gold : isAvailable ? '#fff3c4' : info.color;
    ctx.lineWidth = isCurrent || isAvailable ? 3.6 : 2.2;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    if (isAvailable) {
      ctx.strokeStyle = 'rgba(255,209,102,0.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 + Math.sin(t * 5) * 2.4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    drawIcon(ctx, info.icon, p.x, p.y, r * 1.35,
      node.visited || isAvailable ? '#101736' : info.color);
    if (isCurrent) {
      drawIcon(ctx, 'lantern', p.x, p.y - r - 17, 30, PAL.gold);
      txtShadow(ctx, 'YOU', p.x - r - 8, p.y, 15, PAL.gold, 'right');
    } else if (node.type === 'boss') {
      txtShadow(ctx, info.label, p.x + r + 10, p.y, 16, PAL.coral, 'left');
    }
    if (mouseIn(p.x - r, p.y - r, r * 2, r * 2)) {
      const tips = {
        battle: 'Fight cave spirits. Win gold and draft a card.',
        elite: 'A mighty spirit. Win a relic — if you survive.',
        rest: 'Heal 30% of Max HP, or upgrade a card.',
        shop: 'Spend gold on cards, a relic, healing or card removal.',
        event: 'Something glimmers in the dark…',
        boss: 'The Hollow Warden, keeper of every stolen light. End the run here — one way or another.',
      };
      G.tooltip = { title: info.label + ' · Depth ' + (node.row + 1), body: tips[node.type] };
    }
    if (isAvailable) {
      G.hits.push({ x: p.x - r - 4, y: p.y - r - 4, w: (r + 4) * 2, h: (r + 4) * 2, action: 'node', data: node });
    }
  }
  // Legend.
  panel(ctx, 1024, 150, 232, 348, 0.88);
  txt(ctx, 'LEGEND', 1140, 178, 20, PAL.amber);
  Object.keys(NODE_TYPES).forEach((key, i) => {
    const info = NODE_TYPES[key];
    const y = 216 + i * 44;
    circle(ctx, 1062, y, 17, info.color);
    drawIcon(ctx, info.icon, 1062, y, 24, '#101736');
    txt(ctx, info.label, 1092, y, 18, PAL.cream, 'left');
  });
  txt(ctx, 'Seed ' + G.seed, 1140, 462, 15, PAL.faint);
  if (G.screen === 'mapView') {
    button(ctx, 1040, 540, 200, 52, '← BACK [Esc]', 'closeOverlay', null, { size: 19 });
  }
}

/** Card reward after victory: pick 1 of 3 or skip. */
function drawReward(ctx, t) {
  drawBackground(ctx, t, 'cave');
  drawHud(ctx);
  const R = G.reward;
  txtShadow(ctx, R.elite ? 'ELITE VANQUISHED!' : 'VICTORY!', 640, 104, 48, PAL.gold);
  let sub = 'You found ' + R.gold + ' gold.';
  if (R.relic) sub += '  Relic gained: ' + RELIC_DEFS[R.relic].name + '!';
  txtShadow(ctx, sub, 640, 146, 21, PAL.cream);
  if (R.relic) {
    const def = RELIC_DEFS[R.relic];
    circle(ctx, 640, 196, 27, 'rgba(37,45,94,0.95)');
    ctx.strokeStyle = def.color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(640, 196, 27, 0, Math.PI * 2); ctx.stroke();
    drawIcon(ctx, def.icon, 640, 196, 38, def.color);
    txtShadow(ctx, def.text, 640, 240, 17, PAL.muted, 'center', 'italic');
  }
  txtShadow(ctx, 'Choose a card to add to your deck:', 640, R.relic ? 278 : 196, 22, PAL.teal);
  const cardW = 196, cardH = 262;
  const top = R.relic ? 302 : 222;
  R.cards.forEach((inst, i) => {
    const x = 640 - cardW * 1.5 - 36 + i * (cardW + 36);
    const hovered = mouseIn(x, top, cardW, cardH);
    ctx.save();
    if (hovered) { ctx.translate(x + cardW / 2, top + cardH / 2); ctx.scale(1.05, 1.05); ctx.translate(-x - cardW / 2, -top - cardH / 2); }
    drawCardFace(ctx, inst, x, top, cardW, cardH, { glow: hovered, number: i + 1 });
    ctx.restore();
    G.hits.push({ x, y: top, w: cardW, h: cardH, action: 'rewardCard', data: inst });
  });
  button(ctx, 530, top + cardH + 26, 220, 54, 'SKIP CARD', 'rewardSkip', null, { size: 20 });
}

/** Rest site: heal or upgrade. */
function drawRest(ctx, t) {
  drawBackground(ctx, t, 'cave');
  drawHud(ctx);
  txtShadow(ctx, 'REST SITE', 640, 102, 44, PAL.gold);
  txtShadow(ctx, 'A warm hollow in the rock. Your lantern steadies; so do you.',
    640, 142, 19, PAL.cream, 'center', 'italic');
  drawIcon(ctx, 'campfire', 640, 252, 150, PAL.amber);
  drawKeeper(ctx, 420, 392, 1.05, t, 0);
  const healAmount = Math.floor(G.player.maxHp * 0.3);
  panel(ctx, 250, 428, 360, 176, 0.92);
  drawIcon(ctx, 'heart', 430, 472, 52, '#95d5b2');
  txt(ctx, 'Rest & Heal', 430, 516, 25, PAL.cream);
  txt(ctx, 'Restore ' + healAmount + ' HP (30% of Max).', 430, 546, 17, PAL.muted, 'center', 'normal');
  button(ctx, 320, 562, 220, 40, '', 'restHeal', null, { teal: true });
  txt(ctx, 'HEAL +' + healAmount + ' HP', 430, 583, 18, PAL.cream);
  panel(ctx, 670, 428, 360, 176, 0.92);
  drawIcon(ctx, 'pick', 850, 472, 52, PAL.amber);
  txt(ctx, 'Forge & Upgrade', 850, 516, 25, PAL.cream);
  txt(ctx, 'Upgrade one card in your deck (+).', 850, 546, 17, PAL.muted, 'center', 'normal');
  button(ctx, 740, 562, 220, 40, '', 'restUpgrade', null, { teal: true });
  txt(ctx, 'CHOOSE A CARD', 850, 583, 18, PAL.cream);
  button(ctx, 555, 632, 170, 48, 'LEAVE', 'leaveRoom', null, { size: 18 });
}

/** Shop: cards, a relic, healing and card removal for gold. */
function drawShop(ctx, t) {
  drawBackground(ctx, t, 'cave');
  drawHud(ctx);
  const S = G.shop;
  txtShadow(ctx, "THE MOTH MERCHANT'S STALL", 640, 96, 38, PAL.gold);
  txtShadow(ctx, '“Shiny cards for shiny coins, keeper. No refunds in the deep.”',
    640, 132, 18, PAL.cream, 'center', 'italic');
  const moth = { type: 'glow-moth', flash: 0, bobPhase: 2 };
  drawEnemy(ctx, moth, 150, 336, 1.05, t);
  drawIcon(ctx, 'coin', 1064, 168, 34, PAL.gold);
  txt(ctx, 'Your gold: ' + G.gold, 1090, 169, 20, PAL.gold, 'left');
  if (S.message) txtShadow(ctx, S.message, 640, 162, 18, PAL.teal);

  const cardW = 168, cardH = 224, top = 190;
  S.cards.forEach((item, i) => {
    const x = 300 + i * (cardW + 42);
    if (item.sold) {
      panel(ctx, x, top, cardW, cardH, 0.6);
      txt(ctx, 'SOLD', x + cardW / 2, top + cardH / 2, 26, PAL.faint);
    } else {
      const hovered = mouseIn(x, top, cardW, cardH);
      drawCardFace(ctx, item.inst, x, top, cardW, cardH, { glow: hovered });
      G.hits.push({ x, y: top, w: cardW, h: cardH, action: 'shopCard', data: item });
    }
    button(ctx, x + 14, top + cardH + 14, cardW - 28, 44,
      item.sold ? '—' : 'BUY · ' + item.price + 'g',
      item.sold ? null : 'shopCard', item,
      { size: 18, primary: !item.sold && G.gold >= item.price, disabled: item.sold || G.gold < item.price });
  });

  // Side services.
  const sx = 300, sy = 492;
  const services = [];
  if (S.relic) services.push({
    icon: RELIC_DEFS[S.relic.id].icon, color: RELIC_DEFS[S.relic.id].color,
    title: RELIC_DEFS[S.relic.id].name, body: RELIC_DEFS[S.relic.id].text,
    price: S.relic.price, sold: S.relic.sold, action: 'shopRelic', data: S.relic,
  });
  services.push({
    icon: 'heart', color: '#95d5b2', title: 'Warm Broth', body: 'Heal 22 HP right now.',
    price: S.healPrice, sold: S.healSold, action: 'shopHeal', data: null,
  });
  services.push({
    icon: 'shatter', color: PAL.coral, title: 'Forget a Card', body: 'Remove one card from your deck.',
    price: S.removePrice, sold: S.removeSold, action: 'shopRemove', data: null,
  });
  services.forEach((svc, i) => {
    const x = sx + i * 252;
    panel(ctx, x, sy, 236, 132, 0.92);
    drawIcon(ctx, svc.icon, x + 34, sy + 36, 44, svc.color);
    txt(ctx, svc.title, x + 64, sy + 30, 19, PAL.cream, 'left');
    const bodyLines = wrapLines(ctx, svc.body, 204, 14.5, 'normal');
    bodyLines.slice(0, 2).forEach((line, j) => {
      txt(ctx, line, x + 16, sy + 62 + j * 19, 14.5, PAL.muted, 'left', 'normal');
    });
    button(ctx, x + 16, sy + 92, 204, 34,
      svc.sold ? 'SOLD' : 'BUY · ' + svc.price + 'g',
      svc.sold ? null : svc.action, svc.data,
      { size: 16, primary: !svc.sold && G.gold >= svc.price, disabled: svc.sold || G.gold < svc.price });
  });
  button(ctx, 1052, 540, 180, 56, 'LEAVE →', 'leaveRoom', null, { size: 20, teal: true });
  drawKeeper(ctx, 1140, 470, 0.92, t, 0);
}

/** Random event with choices, then a result. */
function drawEvent(ctx, t) {
  drawBackground(ctx, t, 'cave');
  drawHud(ctx);
  const E = G.event;
  panel(ctx, 290, 120, 700, 470, 0.93);
  drawIcon(ctx, E.icon, 640, 196, 84, PAL.teal);
  txt(ctx, E.title, 640, 262, 34, PAL.gold);
  const lines = wrapLines(ctx, E.result || E.text, 600, 20, 'normal');
  lines.forEach((line, i) => {
    txt(ctx, line, 640, 308 + i * 29, 20, PAL.cream, 'center', 'normal');
  });
  if (E.result) {
    button(ctx, 515, 500, 250, 56, 'CONTINUE →', 'leaveRoom', null, { primary: true, size: 20 });
  } else {
    E.choices.forEach((choice, i) => {
      button(ctx, 390, 452 + i * 66, 500, 54, choice.label, 'eventChoice', choice, { size: 19 });
    });
  }
}

/** Victory / defeat screen with run statistics. */
function drawEnd(ctx, t, victory) {
  drawBackground(ctx, t, victory ? 'cave' : 'boss');
  if (victory) {
    drawKeeper(ctx, 640, 330, 1.35, t, 0);
    txtShadow(ctx, 'THE LIGHT RETURNS!', 640, 110, 52, PAL.gold);
    txtShadow(ctx, 'The Hollow Warden shatters. Every stolen lantern flares back to life.',
      640, 156, 20, PAL.cream, 'center', 'italic');
  } else {
    drawIcon(ctx, 'lantern', 640, 250, 130, PAL.faint);
    txtShadow(ctx, 'THE LANTERN GOES DARK', 640, 110, 50, PAL.coral);
    txtShadow(ctx, 'The deep keeps your light… this time. Another keeper will descend.',
      640, 156, 20, PAL.cream, 'center', 'italic');
  }
  const s = G.stats;
  const rows = [
    ['Depth reached', Math.max(1, G.depth + 1) + ' / ' + MAP_ROWS],
    ['Chambers cleared', s.roomsCleared],
    ['Spirits defeated', s.enemiesSlain],
    ['Cards played', s.cardsPlayed],
    ['Damage dealt', s.damageDealt],
    ['Gold earned', s.goldEarned],
    ['Deck size', G.deck.length + ' cards'],
    ['Relics found', G.relics.length],
    ['Run seed', G.seed],
  ];
  panel(ctx, 440, 372, 400, 238, 0.92);
  rows.forEach(([label, value], i) => {
    const y = 398 + i * 24;
    txt(ctx, label, 472, y, 17, PAL.muted, 'left', 'normal');
    txt(ctx, String(value), 808, y, 17, PAL.cream, 'right');
  });
  button(ctx, 440, 632, 250, 56, '↻ NEW RUN [R]', 'newRun', null, { primary: true, size: 21, glow: true });
  button(ctx, 710, 632, 180, 56, 'TITLE', 'title', null, { size: 19 });
}

/** Deck viewer / card picker overlay (upgrade, removal). */
function drawCardGridOverlay(ctx, t) {
  ctx.fillStyle = 'rgba(6,8,24,0.9)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mode = G.overlay ? G.overlay.kind : 'deck';
  const titles = {
    deck: 'YOUR DECK (' + G.deck.length + ' cards)',
    upgrade: 'CHOOSE A CARD TO UPGRADE',
    remove: 'CHOOSE A CARD TO REMOVE',
  };
  txtShadow(ctx, titles[mode] || titles.deck, 640, 52, 32, PAL.gold);
  if (mode === 'upgrade') txtShadow(ctx, 'Upgraded cards gain stronger numbers. Already-upgraded cards cannot be forged again.', 640, 86, 16, PAL.muted);
  if (mode === 'remove') txtShadow(ctx, 'A leaner deck draws its best cards more often.', 640, 86, 16, PAL.muted);
  const cards = G.deck.slice().sort((a, b) => {
    const order = { rare: 0, uncommon: 1, common: 2, starter: 3 };
    return order[CARD_DEFS[a.id].rarity] - order[CARD_DEFS[b.id].rarity] ||
      CARD_DEFS[a.id].name.localeCompare(CARD_DEFS[b.id].name);
  });
  const cols = 8;
  const rows = Math.ceil(cards.length / cols);
  const cardW = rows > 3 ? 112 : 128;
  const cardH = Math.round(cardW * 1.34);
  const gapX = 12, gapY = 12;
  const totalW = cols * cardW + (cols - 1) * gapX;
  const startX = 640 - totalW / 2;
  const startY = 108;
  cards.forEach((inst, i) => {
    const x = startX + (i % cols) * (cardW + gapX);
    const y = startY + Math.floor(i / cols) * (cardH + gapY);
    const disabled = mode === 'upgrade' && inst.up;
    const hovered = !disabled && mode !== 'deck' && mouseIn(x, y, cardW, cardH);
    drawCardFace(ctx, inst, x, y, cardW, cardH, { dim: disabled, glow: hovered });
    if (mode !== 'deck' && !disabled) {
      G.hits.push({ x, y, w: cardW, h: cardH, action: 'gridCard', data: inst });
    }
  });
  button(ctx, 565, 648, 150, 48, 'CLOSE [Esc]', 'closeOverlay', null, { size: 17 });
}

/** Pause overlay. */
function drawPause(ctx, t) {
  ctx.fillStyle = 'rgba(6,8,24,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 440, 170, 400, 380, 0.95);
  drawIcon(ctx, 'lantern', 640, 238, 74, PAL.amber);
  txt(ctx, 'PAUSED', 640, 300, 38, PAL.gold);
  txt(ctx, 'The cave holds its breath.', 640, 334, 17, PAL.muted, 'center', 'italic');
  button(ctx, 515, 362, 250, 54, 'RESUME [Esc]', 'resume', null, { primary: true, size: 20 });
  button(ctx, 515, 428, 250, 54, 'RESTART RUN', 'newRun', null, { size: 19 });
  button(ctx, 515, 494, 250, 54, 'QUIT TO TITLE', 'title', null, { size: 19 });
}

/** Hover tooltip drawn last, near the mouse. */
function drawTooltip(ctx) {
  if (!G.tooltip) return;
  const { title, body } = G.tooltip;
  const w = 320;
  const bodyLines = wrapLines(ctx, body, w - 28, 15.5, 'normal');
  const h = 44 + bodyLines.length * 21;
  let x = G.mouse.x + 18;
  let y = G.mouse.y + 18;
  if (x + w > VIEW_W - 8) x = G.mouse.x - w - 14;
  if (y + h > VIEW_H - 8) y = G.mouse.y - h - 14;
  panel(ctx, x, y, w, h, 0.96);
  txt(ctx, title, x + 14, y + 22, 17, PAL.gold, 'left');
  bodyLines.forEach((line, i) => {
    txt(ctx, line, x + 14, y + 50 + i * 21, 15.5, PAL.cream, 'left', 'normal');
  });
}
