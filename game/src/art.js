// art.js — every visual in Lanterns of the Hollow Deep is drawn in code.
// Deep indigo cave, teal crystal light, amber lantern glow, coral accents.
// No images, no fonts, no libraries: gradients, polygons and glow shadows.
'use strict';

const PAL = {
  ink: '#0a0e24',
  deep: '#121736',
  panel: '#1b2148',
  panelLight: '#252d5e',
  teal: '#2de2c4',
  tealDark: '#12836f',
  amber: '#ffb347',
  gold: '#ffd166',
  coral: '#ff6b6b',
  pink: '#ff8fa3',
  cream: '#fff6e5',
  muted: '#a8b2d8',
  faint: '#6b76a8',
};

/** Rounded-rectangle path. */
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function ellipse(ctx, x, y, rx, ry, fill, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

/** Deterministic decoration layout (same cave every frame, no flicker). */
const CAVE_DECOR = (() => {
  const rng = makeRng(20261212);
  const crystals = [];
  for (let i = 0; i < 26; i++) {
    crystals.push({ x: rng.next() * 1280, y: 470 + rng.next() * 60, h: 26 + rng.next() * 90,
      w: 8 + rng.next() * 16, lean: (rng.next() - 0.5) * 22, teal: rng.chance(0.72), back: rng.chance(0.55) });
  }
  const stalactites = [];
  for (let i = 0; i < 22; i++) {
    stalactites.push({ x: rng.next() * 1280, w: 26 + rng.next() * 60, h: 40 + rng.next() * 130 });
  }
  const motes = [];
  for (let i = 0; i < 46; i++) {
    motes.push({ x: rng.next() * 1280, y: rng.next() * 720, r: 1 + rng.next() * 2.4, ph: rng.next() * 6.28 });
  }
  const rocks = [];
  for (let i = 0; i < 18; i++) rocks.push({ x: rng.next() * 1280, y: 448 + rng.next() * 26, w: 30 + rng.next() * 80 });
  return { crystals, stalactites, motes, rocks };
})();

/** The crystal cave backdrop. mood: 'cave' | 'boss' (redder, darker). */
function drawBackground(ctx, t, mood) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  if (mood === 'boss') {
    grad.addColorStop(0, '#1a0f2e'); grad.addColorStop(0.55, '#241238'); grad.addColorStop(1, '#120a24');
  } else {
    grad.addColorStop(0, '#0d1233'); grad.addColorStop(0.55, '#16204d'); grad.addColorStop(1, '#0a0e24');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);

  // Distant glowing archway at the heart of the cave.
  const archGlow = ctx.createRadialGradient(640, 330, 40, 640, 330, 520);
  archGlow.addColorStop(0, mood === 'boss' ? 'rgba(255,80,90,0.20)' : 'rgba(45,226,196,0.16)');
  archGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = archGlow;
  ctx.fillRect(0, 0, 1280, 720);

  // Stalactites.
  ctx.fillStyle = '#0c1030';
  for (const s of CAVE_DECOR.stalactites) {
    poly(ctx, [[s.x - s.w / 2, 0], [s.x + s.w / 2, 0], [s.x, s.h]], '#0c1030');
  }
  // Back crystals (dim).
  for (const c of CAVE_DECOR.crystals) if (c.back) drawCrystal(ctx, c, 0.35, t);
  // Floor.
  const floor = ctx.createLinearGradient(0, 440, 0, 720);
  floor.addColorStop(0, '#1c2452'); floor.addColorStop(0.25, '#141b42'); floor.addColorStop(1, '#0a0e24');
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.moveTo(0, 452);
  for (let x = 0; x <= 1280; x += 80) ctx.lineTo(x, 448 + Math.sin(x * 0.011) * 7);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(45,226,196,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 80) {
    const y = 448 + Math.sin(x * 0.011) * 7;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  for (const r of CAVE_DECOR.rocks) ellipse(ctx, r.x, r.y + 14, r.w / 2, 9, 'rgba(10,14,36,0.55)');
  // Front crystals (bright, gently pulsing).
  for (const c of CAVE_DECOR.crystals) if (!c.back) drawCrystal(ctx, c, 0.9, t);
  // Drifting light motes.
  for (const m of CAVE_DECOR.motes) {
    const y = m.y + Math.sin(t * 0.7 + m.ph) * 9;
    const a = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.6 + m.ph));
    ctx.fillStyle = 'rgba(255,209,102,' + a.toFixed(3) + ')';
    circle(ctx, m.x, y, m.r, ctx.fillStyle);
  }
}

function drawCrystal(ctx, c, alpha, t) {
  const pulse = 0.85 + 0.15 * Math.sin(t * 1.8 + c.x * 0.05);
  const base = c.teal ? '45,226,196' : '255,179,71';
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(' + base + ',0.8)';
  ctx.shadowBlur = 16 * pulse;
  poly(ctx, [
    [c.x - c.w / 2, c.y], [c.x + c.lean, c.y - c.h], [c.x + c.w / 2, c.y],
  ], 'rgba(' + base + ',0.75)');
  poly(ctx, [
    [c.x, c.y], [c.x + c.lean, c.y - c.h], [c.x + c.w / 2, c.y],
  ], 'rgba(255,255,255,0.28)');
  ctx.restore();
}

/** The lantern-keeper: hooded teal cloak, coral scarf, glowing lantern. */
function drawKeeper(ctx, x, y, s, t, flash) {
  const bob = Math.sin(t * 2.1) * 3 * s;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  // Ground shadow.
  ellipse(ctx, 0, 6 - bob / s, 52, 11, 'rgba(0,0,0,0.4)');
  // Cloak body.
  const cloak = ctx.createLinearGradient(0, -150, 0, 0);
  cloak.addColorStop(0, '#17a58c'); cloak.addColorStop(1, '#0b5f52');
  poly(ctx, [[-38, 0], [-30, -96], [-14, -128], [16, -128], [32, -92], [40, 0], [18, -8], [0, 0], [-18, -8]], null);
  ctx.fillStyle = cloak; ctx.fill();
  ctx.strokeStyle = 'rgba(45,226,196,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Belt + pouch.
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(-29, -58, 60, 9);
  rr(ctx, 12, -52, 20, 24, 5); ctx.fillStyle = '#a86a2f'; ctx.fill();
  circle(ctx, 22, -40, 4, PAL.gold);
  // Hood and shadowed face.
  circle(ctx, 1, -132, 30, '#0e7a66');
  ctx.strokeStyle = 'rgba(45,226,196,0.8)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(1, -132, 30, 0, Math.PI * 2); ctx.stroke();
  circle(ctx, 3, -130, 21, '#101736');
  // Glowing eyes.
  const blink = (t % 3.7) > 3.55 ? 0.15 : 1;
  ellipse(ctx, -4, -132, 3.4, 4.4 * blink, PAL.gold);
  ellipse(ctx, 11, -132, 3.4, 4.4 * blink, PAL.gold);
  // Coral scarf.
  poly(ctx, [[-20, -108], [24, -108], [18, -92], [-14, -92]], PAL.coral);
  poly(ctx, [[14, -96], [34, -70 + Math.sin(t * 3) * 4], [20, -64], [6, -88]], '#e14b4b');
  // Arm reaching to the lantern staff.
  ctx.strokeStyle = '#0b5f52'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(24, -92); ctx.lineTo(52, -74); ctx.stroke();
  // Staff.
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(56, 2); ctx.lineTo(56, -138); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(56, -138); ctx.quadraticCurveTo(56, -152, 70, -150); ctx.stroke();
  // Lantern with a big warm glow.
  const flicker = 0.9 + 0.1 * Math.sin(t * 9) + 0.05 * Math.sin(t * 23);
  const glow = ctx.createRadialGradient(70, -128, 4, 70, -128, 92 * flicker);
  glow.addColorStop(0, 'rgba(255,209,102,0.55)');
  glow.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = glow;
  circle(ctx, 70, -128, 92 * flicker, glow);
  rr(ctx, 56, -146, 28, 36, 6);
  ctx.fillStyle = 'rgba(255,209,102,0.92)'; ctx.fill();
  ctx.strokeStyle = '#5c3a14'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(70, -146); ctx.lineTo(70, -110); ctx.stroke();
  ellipse(ctx, 70, -128, 6, 10 * flicker, '#fff3c4');
  poly(ctx, [[52, -146], [88, -146], [70, -158]], '#5c3a14');
  // Boots.
  ctx.fillStyle = '#3a2a18';
  rr(ctx, -34, -8, 26, 10, 4); ctx.fill();
  rr(ctx, 10, -8, 26, 10, 4); ctx.fill();
  if (flash > 0) {
    ctx.globalAlpha = Math.min(0.75, flash * 2.4);
    ellipse(ctx, 6, -80, 56, 84, '#ffffff');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---- Enemy sprites ---------------------------------------------------------
/** Draw an enemy sprite centred at (x, groundY), scaled by s. */
function drawEnemy(ctx, enemy, x, groundY, s, t) {
  const bob = Math.sin(t * 2.4 + enemy.bobPhase) * 4 * s;
  ctx.save();
  ctx.translate(x, groundY + bob);
  ctx.scale(s, s);
  ellipse(ctx, 0, 6 - bob / s, 54, 11, 'rgba(0,0,0,0.42)');
  const draw = ENEMY_DRAW[enemy.type] || ENEMY_DRAW['glow-moth'];
  draw(ctx, t, enemy);
  if (enemy.flash > 0) {
    ctx.globalAlpha = Math.min(0.8, enemy.flash * 2.6);
    ellipse(ctx, 0, -66, 58, 70, '#ffffff');
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function enemyEyes(ctx, x1, x2, y, r, color) {
  circle(ctx, x1, y, r, color || '#fff6e5');
  circle(ctx, x2, y, r, color || '#fff6e5');
  circle(ctx, x1, y + 1, r * 0.45, '#101736');
  circle(ctx, x2, y + 1, r * 0.45, '#101736');
}

const ENEMY_DRAW = {
  'glow-moth': (ctx, t) => {
    const flap = Math.sin(t * 10) * 0.35;
    ctx.save();
    ctx.rotate(-0.5 - flap);
    ellipse(ctx, -44, -92, 46, 24, 'rgba(255,209,102,0.85)', -0.4);
    ellipse(ctx, -38, -62, 34, 17, 'rgba(255,179,71,0.7)', 0.3);
    ctx.restore();
    ctx.save();
    ctx.rotate(0.5 + flap);
    ellipse(ctx, 44, -92, 46, 24, 'rgba(255,209,102,0.85)', 0.4);
    ellipse(ctx, 38, -62, 34, 17, 'rgba(255,179,71,0.7)', -0.3);
    ctx.restore();
    ellipse(ctx, 0, -70, 22, 42, '#8a5a2b');
    ellipse(ctx, 0, -66, 14, 32, '#c98d45');
    circle(ctx, 0, -112, 19, '#a86a2f');
    ctx.strokeStyle = '#5c3a14'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -128); ctx.quadraticCurveTo(-26, -152, -38, -148); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -128); ctx.quadraticCurveTo(26, -152, 38, -148); ctx.stroke();
    circle(ctx, -38, -148, 5, PAL.gold); circle(ctx, 38, -148, 5, PAL.gold);
    enemyEyes(ctx, -8, 8, -114, 6, '#ffe66d');
  },
  'crystal-crab': (ctx, t) => {
    ctx.strokeStyle = '#0e7a66'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-34, -34 + i * 10); ctx.lineTo(-62, -14 + i * 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(34, -34 + i * 10); ctx.lineTo(62, -14 + i * 8); ctx.stroke();
    }
    // Claws.
    for (const side of [-1, 1]) {
      const snap = Math.sin(t * 3.2 + side) * 5;
      circle(ctx, side * 56, -64 + snap, 20, '#17a58c');
      poly(ctx, [[side * 44, -78 + snap], [side * 76, -92 + snap], [side * 62, -60 + snap]], '#2de2c4');
    }
    ellipse(ctx, 0, -52, 52, 38, '#12836f');
    ellipse(ctx, 0, -62, 44, 30, '#17a58c');
    for (let i = -2; i <= 2; i++) {
      poly(ctx, [[i * 17 - 8, -82], [i * 17, -112 - (2 - Math.abs(i)) * 12], [i * 17 + 8, -82]], 'rgba(45,226,196,0.9)');
    }
    ctx.strokeStyle = '#0b5f52'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-14, -84); ctx.lineTo(-18, -104); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -84); ctx.lineTo(18, -104); ctx.stroke();
    enemyEyes(ctx, -18, 18, -108, 7);
  },
  'umbral-bat': (ctx, t) => drawBat(ctx, t, '#5b4a8a', '#7a63b8', false),
  'matriarch': (ctx, t) => drawBat(ctx, t, '#6d3b8a', '#9d5fc0', true),
  'drip-slime': (ctx, t) => {
    const squash = 1 + Math.sin(t * 3.4) * 0.06;
    ctx.save(); ctx.scale(2 - squash, squash);
    ctx.beginPath();
    ctx.moveTo(-46, 0);
    ctx.quadraticCurveTo(-52, -66, 0, -78);
    ctx.quadraticCurveTo(52, -66, 46, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(82,199,138,0.88)'; ctx.fill();
    ctx.strokeStyle = '#2d9d68'; ctx.lineWidth = 3; ctx.stroke();
    ellipse(ctx, -16, -52, 14, 9, 'rgba(255,255,255,0.4)', -0.5);
    circle(ctx, 18, -30, 8, 'rgba(255,255,255,0.35)');
    circle(ctx, -24, -22, 6, 'rgba(255,255,255,0.3)');
    ctx.restore();
    enemyEyes(ctx, -14, 14, -44, 7);
    ctx.strokeStyle = '#14532d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -26, 10, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // Drip from the top.
    const dripY = -84 + ((t * 26) % 26);
    circle(ctx, 10, dripY, 4, 'rgba(149,213,178,0.9)');
  },
  'sporecap': (ctx, t) => {
    rr(ctx, -20, -64, 40, 64, 16); ctx.fillStyle = '#f1e3c8'; ctx.fill();
    ctx.strokeStyle = '#c9b18a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -58, 56, Math.PI, 0);
    ctx.quadraticCurveTo(30, -38, 0, -44);
    ctx.quadraticCurveTo(-30, -38, -56, -58);
    ctx.closePath();
    ctx.fillStyle = '#e14b6b'; ctx.fill();
    ctx.strokeStyle = '#a12c47'; ctx.lineWidth = 3; ctx.stroke();
    circle(ctx, -30, -86, 9, '#ffd6de'); circle(ctx, 8, -100, 11, '#ffd6de');
    circle(ctx, 34, -76, 7, '#ffd6de'); circle(ctx, -6, -72, 6, '#ffd6de');
    enemyEyes(ctx, -10, 10, -34, 6);
    ctx.strokeStyle = '#7a5a35'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -16, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const px = -44 + i * 22 + Math.sin(t * 2 + i * 2.1) * 5;
      const py = -104 - ((t * 14 + i * 17) % 34);
      circle(ctx, px, py, 3, 'rgba(255,143,163,0.75)');
    }
  },
  'hollow-acolyte': (ctx, t) => {
    const robe = ctx.createLinearGradient(0, -140, 0, 0);
    robe.addColorStop(0, '#8a2f3d'); robe.addColorStop(1, '#4a1622');
    poly(ctx, [[-38, 0], [-26, -92], [-12, -122], [14, -122], [28, -90], [40, 0], [16, -8], [0, 0], [-18, -8]], null);
    ctx.fillStyle = robe; ctx.fill();
    ctx.strokeStyle = 'rgba(255,107,107,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    circle(ctx, 1, -126, 28, '#5c1f2b');
    ellipse(ctx, 1, -124, 17, 20, '#f1e3c8');
    ellipse(ctx, -6, -128, 3.6, 5.5, '#101736');
    ellipse(ctx, 8, -128, 3.6, 5.5, '#101736');
    ellipse(ctx, 1, -110, 4, 6, '#101736');
    // Candle of cold blue flame.
    ctx.strokeStyle = '#4a1622'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(24, -84); ctx.lineTo(46, -66); ctx.stroke();
    rr(ctx, 40, -84, 13, 24, 3); ctx.fillStyle = '#f1e3c8'; ctx.fill();
    const fl = 0.9 + 0.15 * Math.sin(t * 11);
    ellipse(ctx, 46, -92, 6, 11 * fl, '#7bdff2');
    ellipse(ctx, 46, -90, 3, 6 * fl, '#e8fbff');
    circle(ctx, 46, -92, 26, 'rgba(123,223,242,0.16)');
  },
  'crystal-serpent': (ctx, t) => {
    ctx.strokeStyle = '#12836f'; ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-52, -8);
    ctx.quadraticCurveTo(40, -4, 30, -34);
    ctx.quadraticCurveTo(20, -60, -16, -58);
    ctx.quadraticCurveTo(-44, -56, -30, -84);
    ctx.stroke();
    ctx.strokeStyle = '#17a58c'; ctx.lineWidth = 19;
    ctx.beginPath();
    ctx.moveTo(-52, -10);
    ctx.quadraticCurveTo(38, -6, 28, -34);
    ctx.quadraticCurveTo(18, -58, -16, -56);
    ctx.quadraticCurveTo(-42, -54, -30, -84);
    ctx.stroke();
    // Crystal crest along the back.
    for (let i = 0; i < 4; i++) {
      const cx = -38 + i * 20, cy = -34 - i * 13;
      poly(ctx, [[cx - 7, cy], [cx, cy - 26], [cx + 7, cy]], 'rgba(123,223,242,0.92)');
    }
    const sway = Math.sin(t * 2.6) * 5;
    ellipse(ctx, -26 + sway, -98, 24, 17, '#17a58c', -0.25);
    poly(ctx, [[-48 + sway, -104], [-66 + sway, -94], [-46 + sway, -88]], '#12836f');
    enemyEyes(ctx, -34 + sway, -14 + sway, -104, 5.5, '#ffe66d');
    ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    const tongue = 8 + Math.sin(t * 6) * 4;
    ctx.beginPath();
    ctx.moveTo(-62 + sway, -94); ctx.lineTo(-62 - tongue + sway, -92);
    ctx.moveTo(-62 - tongue + sway, -92); ctx.lineTo(-68 - tongue + sway, -98);
    ctx.moveTo(-62 - tongue + sway, -92); ctx.lineTo(-68 - tongue + sway, -86);
    ctx.stroke();
  },
  'stone-golem': (ctx, t) => drawGolem(ctx, t, '#5a6285', '#454c6e', PAL.amber, false),
  'gilded-golem': (ctx, t) => drawGolem(ctx, t, '#c9982f', '#9a721f', '#ffe66d', true),
  'hollow-warden': (ctx, t) => drawWarden(ctx, t),
};

function drawBat(ctx, t, dark, light, crowned) {
  const flap = Math.sin(t * 7.5) * 14;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, -84);
    ctx.quadraticCurveTo(side * 58, -118 - flap, side * 86, -96 - flap);
    ctx.quadraticCurveTo(side * 66, -84 - flap * 0.5, side * 70, -62);
    ctx.quadraticCurveTo(side * 50, -74, side * 44, -50);
    ctx.quadraticCurveTo(side * 28, -64, side * 18, -52);
    ctx.closePath();
    ctx.fillStyle = dark; ctx.fill();
    ctx.strokeStyle = light; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ellipse(ctx, 0, -70, 26, 36, light);
  ellipse(ctx, 0, -58, 16, 24, dark);
  poly(ctx, [[-20, -104], [-14, -132], [-4, -108]], dark);
  poly(ctx, [[20, -104], [14, -132], [4, -108]], dark);
  circle(ctx, 0, -102, 21, light);
  enemyEyes(ctx, -8, 8, -106, 6, '#ff6b6b');
  poly(ctx, [[-8, -90], [-4, -90], [-6, -80]], '#fff6e5');
  poly(ctx, [[4, -90], [8, -90], [6, -80]], '#fff6e5');
  if (crowned) {
    poly(ctx, [[-16, -120], [-16, -138], [-7, -126], [0, -142], [7, -126], [16, -138], [16, -120]], PAL.gold);
    circle(ctx, 0, -126, 4, PAL.coral);
  }
}

function drawGolem(ctx, t, main, dark, core, gilded) {
  const breathe = Math.sin(t * 1.8) * 2;
  // Legs.
  rr(ctx, -36, -34, 28, 34, 6); ctx.fillStyle = dark; ctx.fill();
  rr(ctx, 8, -34, 28, 34, 6); ctx.fill();
  // Arms: huge fists resting near the ground.
  for (const side of [-1, 1]) {
    rr(ctx, side > 0 ? 40 : -72, -104 + breathe, 32, 72, 10);
    ctx.fillStyle = main; ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke();
    rr(ctx, side > 0 ? 36 : -76, -44 + breathe, 40, 34, 9);
    ctx.fillStyle = dark; ctx.fill();
  }
  // Torso.
  rr(ctx, -46, -124 + breathe, 92, 96, 14);
  ctx.fillStyle = main; ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(10,14,36,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-46, -92 + breathe); ctx.lineTo(46, -92 + breathe); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-20, -124 + breathe); ctx.lineTo(-14, -92 + breathe); ctx.stroke();
  // Glowing core.
  const pulse = 0.9 + 0.1 * Math.sin(t * 4);
  circle(ctx, 0, -78 + breathe, 26 * pulse, 'rgba(255,179,71,0.22)');
  poly(ctx, [[0, -100 + breathe], [15, -78 + breathe], [0, -56 + breathe], [-15, -78 + breathe]], core);
  poly(ctx, [[0, -100 + breathe], [15, -78 + breathe], [0, -78 + breathe]], 'rgba(255,255,255,0.45)');
  // Head with a single lantern eye.
  rr(ctx, -24, -158 + breathe, 48, 38, 9);
  ctx.fillStyle = dark; ctx.fill();
  ctx.strokeStyle = main; ctx.lineWidth = 3; ctx.stroke();
  circle(ctx, 0, -140 + breathe, 9, core);
  circle(ctx, 0, -140 + breathe, 4, '#fff6e5');
  if (gilded) {
    for (let i = -1; i <= 1; i++) {
      poly(ctx, [[i * 26 - 8, -124 + breathe], [i * 26, -148 + breathe], [i * 26 + 8, -124 + breathe]], 'rgba(255,230,109,0.9)');
    }
  } else {
    poly(ctx, [[-30, -124 + breathe], [-22, -146 + breathe], [-12, -124 + breathe]], 'rgba(45,226,196,0.85)');
    poly(ctx, [[30, -124 + breathe], [22, -146 + breathe], [12, -124 + breathe]], 'rgba(45,226,196,0.85)');
  }
}

function drawWarden(ctx, t) {
  const breathe = Math.sin(t * 1.4) * 2.5;
  // Tattered cloak of darkness.
  poly(ctx, [[-64, 0], [-52, -120], [-30, -168], [30, -168], [54, -118], [66, 0],
    [38, -16], [14, 0], [-12, -14], [-38, 0]], '#1c1440');
  ctx.strokeStyle = 'rgba(255,56,96,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  // Massive arms ending in cage-claws.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#2a1e56'; ctx.lineWidth = 30; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 44, -140 + breathe);
    ctx.quadraticCurveTo(side * 84, -100, side * 80, -52);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = '#3d2b78'; ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(side * 80 + i * 12, -48);
      ctx.quadraticCurveTo(side * 80 + i * 16, -24, side * 74 + i * 10, -8);
      ctx.stroke();
    }
  }
  // The great lantern cage in its chest — every stolen light.
  const flicker = 0.92 + 0.08 * Math.sin(t * 7);
  circle(ctx, 0, -104 + breathe, 58 * flicker, 'rgba(255,107,107,0.20)');
  rr(ctx, -34, -146 + breathe, 68, 84, 12);
  ctx.fillStyle = 'rgba(255,179,71,0.92)'; ctx.fill();
  ctx.strokeStyle = '#0a0e24'; ctx.lineWidth = 6; ctx.stroke();
  ctx.lineWidth = 5;
  for (const bx of [-17, 0, 17]) {
    ctx.beginPath(); ctx.moveTo(bx, -146 + breathe); ctx.lineTo(bx, -62 + breathe); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-34, -104 + breathe); ctx.lineTo(34, -104 + breathe); ctx.stroke();
  ellipse(ctx, 0, -104 + breathe, 13, 24 * flicker, '#fff3c4');
  // Horned mask head.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#e8ddc8'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 22, -188 + breathe);
    ctx.quadraticCurveTo(side * 58, -206 + breathe, side * 62, -168 + breathe);
    ctx.stroke();
  }
  ellipse(ctx, 0, -178 + breathe, 30, 36, '#f1e3c8');
  ctx.strokeStyle = '#8a7a55'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -178 + breathe, 30, 36, 0, 0, Math.PI * 2); ctx.stroke();
  ellipse(ctx, -12, -186 + breathe, 6, 10, '#ff3860');
  ellipse(ctx, 12, -186 + breathe, 6, 10, '#ff3860');
  ctx.strokeStyle = '#101736'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -156 + breathe);
  for (let i = 0; i <= 4; i++) ctx.lineTo(-14 + i * 7, -156 + breathe + (i % 2 ? 7 : 0));
  ctx.stroke();
  // Crown of crystals.
  for (let i = -2; i <= 2; i++) {
    poly(ctx, [[i * 13 - 6, -208 + breathe], [i * 13, -232 - (2 - Math.abs(i)) * 8 + breathe], [i * 13 + 6, -208 + breathe]],
      'rgba(255,56,96,0.9)');
  }
}

// ---- Small icons (cards, relics, map nodes, intents) -----------------------
/** Draw a card/relic/node icon centred at (x,y) within roughly s×s. */
function drawIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 48, s / 48);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const flame = (cx, cy, h, col) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - h);
    ctx.quadraticCurveTo(cx + h * 0.55, cy - h * 0.25, cx + h * 0.34, cy + h * 0.3);
    ctx.quadraticCurveTo(cx + h * 0.18, cy + h * 0.62, cx, cy + h * 0.62);
    ctx.quadraticCurveTo(cx - h * 0.18, cy + h * 0.62, cx - h * 0.34, cy + h * 0.3);
    ctx.quadraticCurveTo(cx - h * 0.55, cy - h * 0.25, cx, cy - h);
    ctx.fillStyle = col; ctx.fill();
  };
  switch (icon) {
    case 'sword': case 'swords': {
      const drawSword = (rot, dx) => {
        ctx.save(); ctx.translate(dx, 0); ctx.rotate(rot);
        poly(ctx, [[0, -22], [5, -12], [3, 8], [-3, 8], [-5, -12]], color);
        ctx.fillRect(-10, 8, 20, 5);
        ctx.fillRect(-2.5, 13, 5, 9);
        circle(ctx, 0, 24, 4, color);
        ctx.restore();
      };
      if (icon === 'swords') { drawSword(-0.6, -6); drawSword(0.6, 6); } else drawSword(0.5, 0);
      break;
    }
    case 'shield': case 'aegis': case 'stone': {
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(17, -15); ctx.lineTo(17, 2);
      ctx.quadraticCurveTo(17, 16, 0, 24);
      ctx.quadraticCurveTo(-17, 16, -17, 2);
      ctx.lineTo(-17, -15); ctx.closePath();
      ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      if (icon === 'aegis') { circle(ctx, 0, 0, 6, color); }
      if (icon === 'stone') {
        ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(17, -4);
        ctx.moveTo(-6, -18); ctx.lineTo(-6, 14); ctx.stroke();
      }
      break;
    }
    case 'flame': case 'ember': case 'eternal': case 'aura': case 'rekindle': case 'cinder': {
      flame(0, 0, 24, color);
      flame(0, 6, 13, '#fff3c4');
      if (icon === 'eternal' || icon === 'aura') {
        ctx.beginPath(); ctx.arc(0, 2, 21, 0, Math.PI * 2);
        ctx.globalAlpha = 0.55; ctx.stroke(); ctx.globalAlpha = 1;
      }
      if (icon === 'cinder') { circle(ctx, -16, 14, 3.5, color); circle(ctx, 15, 10, 3, color); }
      break;
    }
    case 'sparks': case 'flash': case 'nova': case 'blessing': {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const len = icon === 'nova' ? 23 : 18;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        ctx.stroke();
      }
      circle(ctx, 0, 0, icon === 'blessing' ? 8 : 6, color);
      if (icon === 'blessing') { flame(0, -1, 9, '#fff3c4'); }
      break;
    }
    case 'venom': case 'oil': {
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.quadraticCurveTo(15, -2, 15, 8);
      ctx.quadraticCurveTo(15, 22, 0, 22);
      ctx.quadraticCurveTo(-15, 22, -15, 8);
      ctx.quadraticCurveTo(-15, -2, 0, -22);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      circle(ctx, -5, 10, 3.5, color); circle(ctx, 6, 15, 2.6, color);
      break;
    }
    case 'gust': case 'wind': case 'smoke': case 'breath': {
      for (let i = 0; i < 3; i++) {
        const yy = -12 + i * 12;
        ctx.beginPath();
        ctx.moveTo(-20, yy);
        ctx.quadraticCurveTo(2, yy - 7, 14 - i * 5, yy);
        ctx.quadraticCurveTo(22 - i * 5, yy + 5, 13 - i * 5, yy + 8);
        ctx.stroke();
      }
      break;
    }
    case 'mirror': {
      poly(ctx, [[0, -23], [15, 0], [0, 23], [-15, 0]], null);
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(0, 23); ctx.stroke();
      break;
    }
    case 'shatter': {
      poly(ctx, [[-4, -22], [14, -12], [6, 2], [18, 12], [2, 22], [-12, 10], [-18, -8]], null);
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, -22); ctx.lineTo(2, 0); ctx.lineTo(-12, 10);
      ctx.moveTo(2, 0); ctx.lineTo(18, 12); ctx.moveTo(2, 0); ctx.lineTo(14, -12);
      ctx.stroke();
      break;
    }
    case 'ray': {
      ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(16, -18); ctx.stroke();
      poly(ctx, [[8, -22], [22, -22], [22, -8]], color);
      circle(ctx, -16, 14, 5, color);
      break;
    }
    case 'wave': {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(-14 + i * 14, 12, 15 - i * 2, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }
      flame(0, -8, 15, color);
      break;
    }
    case 'pick': {
      ctx.beginPath(); ctx.arc(0, -6, 21, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 22); ctx.stroke();
      break;
    }
    case 'leech': case 'heart': case 'mend': {
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.quadraticCurveTo(-24, 2, -17, -12);
      ctx.quadraticCurveTo(-10, -23, 0, -12);
      ctx.quadraticCurveTo(10, -23, 17, -12);
      ctx.quadraticCurveTo(24, 2, 0, 20);
      ctx.fill();
      if (icon === 'mend') {
        ctx.strokeStyle = '#0a0e24'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 10); ctx.moveTo(-8, 1); ctx.lineTo(8, 1); ctx.stroke();
      }
      break;
    }
    case 'ricochet': {
      ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(-20, 16); ctx.lineTo(-4, -14); ctx.lineTo(12, 6); ctx.lineTo(20, -16); ctx.stroke();
      ctx.setLineDash([]);
      circle(ctx, -20, 16, 4, color); circle(ctx, 20, -16, 5, color);
      break;
    }
    case 'execution': {
      circle(ctx, 0, 0, 19, null); ctx.stroke();
      circle(ctx, 0, 0, 10, null); ctx.stroke();
      circle(ctx, 0, 0, 3.5, color);
      break;
    }
    case 'lens': case 'eye': {
      ctx.beginPath();
      ctx.moveTo(-22, 0); ctx.quadraticCurveTo(0, -18, 22, 0); ctx.quadraticCurveTo(0, 18, -22, 0);
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      circle(ctx, 0, 0, 7, color);
      break;
    }
    case 'wing': {
      ctx.beginPath();
      ctx.moveTo(-18, 16);
      ctx.quadraticCurveTo(-6, -20, 20, -20);
      ctx.quadraticCurveTo(10, -4, 16, 2);
      ctx.quadraticCurveTo(2, 2, 4, 12);
      ctx.quadraticCurveTo(-8, 10, -18, 16);
      ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      break;
    }
    case 'idol': {
      poly(ctx, [[-11, -22], [11, -22], [16, 20], [-16, 20]], null);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      poly(ctx, [[-11, -22], [0, -10], [11, -22]], color);
      circle(ctx, -6, 0, 3.4, color); circle(ctx, 6, 0, 3.4, color);
      ctx.beginPath(); ctx.moveTo(-7, 12); ctx.lineTo(7, 12); ctx.stroke();
      break;
    }
    case 'bell': {
      ctx.beginPath();
      ctx.moveTo(-15, 14); ctx.quadraticCurveTo(-15, -14, 0, -18);
      ctx.quadraticCurveTo(15, -14, 15, 14); ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      circle(ctx, 0, 20, 5, color); circle(ctx, 0, -21, 4, color);
      break;
    }
    case 'cap': {
      ctx.beginPath(); ctx.arc(0, 2, 21, Math.PI, 0); ctx.closePath();
      ctx.globalAlpha = 0.45; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      circle(ctx, -9, -9, 4, '#fff6e5'); circle(ctx, 8, -13, 5, '#fff6e5');
      rr(ctx, -7, 2, 14, 18, 5); ctx.fillStyle = '#f1e3c8'; ctx.fill();
      break;
    }
    case 'key': {
      circle(ctx, -10, -8, 10, null); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(18, 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(18, 6); ctx.moveTo(15, 15); ctx.lineTo(22, 11); ctx.stroke();
      break;
    }
    case 'campfire': {
      flame(0, -4, 19, color);
      flame(0, 1, 10, '#fff3c4');
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-17, 20); ctx.lineTo(15, 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17, 20); ctx.lineTo(-15, 12); ctx.stroke();
      break;
    }
    case 'coin': {
      circle(ctx, 0, 0, 19, null);
      ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.font = 'bold 24px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('G', 0, 2);
      break;
    }
    case 'question': {
      ctx.font = 'bold 40px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 2);
      break;
    }
    case 'skull': {
      circle(ctx, 0, -6, 16, null);
      ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      rr(ctx, -9, 6, 18, 13, 4); ctx.globalAlpha = 0.3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      circle(ctx, -6.5, -7, 4.6, '#0a0e24'); circle(ctx, 6.5, -7, 4.6, '#0a0e24');
      poly(ctx, [[0, -1], [3.5, 5], [-3.5, 5]], '#0a0e24');
      break;
    }
    case 'crown': {
      poly(ctx, [[-20, 14], [-20, -12], [-9, 0], [0, -18], [9, 0], [20, -12], [20, 14]], color);
      circle(ctx, 0, 5, 4.5, '#0a0e24');
      break;
    }
    case 'debuff': {
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, 12); ctx.stroke();
      poly(ctx, [[-11, 4], [11, 4], [0, 22]], color);
      break;
    }
    case 'buff': {
      ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -12); ctx.stroke();
      poly(ctx, [[-11, -4], [11, -4], [0, -22]], color);
      break;
    }
    case 'lantern': {
      rr(ctx, -13, -16, 26, 34, 6);
      ctx.globalAlpha = 0.4; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      flame(0, 0, 12, '#fff3c4');
      poly(ctx, [[-16, -16], [16, -16], [0, -26]], color);
      break;
    }
    default: {
      circle(ctx, 0, 0, 12, color);
    }
  }
  ctx.restore();
}
