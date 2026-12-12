// mapgen.js — the branching descent map of Lanterns of the Hollow Deep.
// 15 rows of chambers (row 0 at the cave mouth, the boss alone on row 14).
// Each chamber links to one or two chambers in the next row; the player
// picks a path down, trading battles, elites, rests, shops and events.
'use strict';

const MAP_ROWS = 15;
const NODE_TYPES = {
  battle: { label: 'Battle', icon: 'swords', color: '#ff6b6b' },
  elite: { label: 'Elite', icon: 'skull', color: '#ffe66d' },
  rest: { label: 'Rest Site', icon: 'campfire', color: '#95d5b2' },
  shop: { label: 'Shop', icon: 'coin', color: '#ffd166' },
  event: { label: 'Mystery', icon: 'question', color: '#7bdff2' },
  boss: { label: 'THE WARDEN', icon: 'crown', color: '#ff3860' },
};

/** Generate a full map. Returns { rows: [[node...]], nodes: [all] }. */
function generateMap(rng) {
  const rows = [];
  const nodes = [];
  let nextId = 0;
  for (let row = 0; row < MAP_ROWS; row++) {
    const count = row === MAP_ROWS - 1 ? 1 : rng.int(3, 4);
    const rowNodes = [];
    for (let col = 0; col < count; col++) {
      // Spread columns across the width with a little jitter.
      const frac = count === 1 ? 0.5 : col / (count - 1);
      const node = {
        id: nextId++,
        row,
        col,
        x: 0.14 + frac * 0.72 + (count === 1 ? 0 : (rng.next() - 0.5) * 0.1),
        type: 'battle',
        children: [],
        visited: false,
      };
      rowNodes.push(node);
      nodes.push(node);
    }
    rowNodes.sort((a, b) => a.x - b.x);
    rowNodes.forEach((n, i) => { n.col = i; });
    rows.push(rowNodes);
  }

  assignNodeTypes(rng, rows);
  linkRows(rng, rows);
  return { rows, nodes };
}

/** Choose chamber types with guaranteed rests/shops/elites along the way. */
function assignNodeTypes(rng, rows) {
  for (let row = 1; row < MAP_ROWS - 1; row++) {
    for (const node of rows[row]) {
      node.type = rng.weighted([
        ['battle', 46],
        ['event', 16],
        ['rest', row >= 3 ? 13 : 4],
        ['shop', row >= 2 ? 11 : 0],
        ['elite', row >= 4 ? 13 : 0],
      ]);
    }
  }
  // Fixed beats: gentle start, a breather before the boss, the boss itself.
  for (const node of rows[0]) node.type = 'battle';
  for (const node of rows[MAP_ROWS - 2]) node.type = 'rest';
  rows[MAP_ROWS - 1][0].type = 'boss';
  // No two elites side by side in one row — soften extras to battles.
  for (const rowNodes of rows) {
    let elites = 0;
    for (const node of rowNodes) {
      if (node.type === 'elite' && ++elites > 1) node.type = 'battle';
    }
  }
  // Guarantee a minimum spread so every run offers real choices.
  guaranteeType(rng, rows, 'shop', 2, 2, MAP_ROWS - 3);
  guaranteeType(rng, rows, 'elite', 2, 4, MAP_ROWS - 3);
  guaranteeType(rng, rows, 'rest', 3, 3, MAP_ROWS - 3);
  guaranteeType(rng, rows, 'event', 3, 1, MAP_ROWS - 3);
}

/** Convert random battle nodes until at least `min` of `type` exist. */
function guaranteeType(rng, rows, type, min, fromRow, toRow) {
  let have = 0;
  for (const rowNodes of rows) for (const n of rowNodes) if (n.type === type) have++;
  let guard = 0;
  while (have < min && guard++ < 200) {
    const row = rng.int(fromRow, toRow);
    const candidates = rows[row].filter((n) => n.type === 'battle');
    if (!candidates.length) continue;
    rng.pick(candidates).type = type;
    have++;
  }
}

/** Link each node to 1–2 nearest nodes below; every node stays reachable. */
function linkRows(rng, rows) {
  for (let row = 0; row < MAP_ROWS - 1; row++) {
    const here = rows[row];
    const below = rows[row + 1];
    for (const node of here) {
      const sorted = below.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.children.push(sorted[0].id);
      // A second, diverging path about half the time (never crossing far).
      if (sorted.length > 1 && rng.chance(0.55) && Math.abs(sorted[1].x - node.x) < 0.42) {
        node.children.push(sorted[1].id);
      }
    }
    // Any chamber below with no way in gets adopted by its nearest parent.
    for (const child of below) {
      const hasParent = here.some((n) => n.children.includes(child.id));
      if (!hasParent) {
        const parent = here.slice().sort((a, b) => Math.abs(a.x - child.x) - Math.abs(b.x - child.x))[0];
        parent.children.push(child.id);
      }
    }
    for (const node of here) node.children = Array.from(new Set(node.children));
  }
}
