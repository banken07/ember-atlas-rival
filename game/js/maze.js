'use strict';
/* EMBER ATLAS II — pure maze logic. Shared by the browser game and the Node
   audit sim: seeded generation (3 algorithms), sequential key/gate placement,
   state-space solver. No DOM, no randomness outside the seeded RNG. */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

const DISTRICTS = [
  { name: 'Kiln Rows', w: 15, h: 10, gates: 1, wardens: 1, embers: 10 },
  { name: 'Ashen Market', w: 17, h: 11, gates: 1, wardens: 1, embers: 10 },
  { name: 'Cinder Vaults', w: 19, h: 12, gates: 2, wardens: 2, embers: 11 },
  { name: 'Warden\'s Margin', w: 20, h: 13, gates: 2, wardens: 2, embers: 12 },
  { name: 'Portal Reefs', w: 21, h: 14, gates: 2, wardens: 2, embers: 12 },
  { name: 'Obsidian Choir', w: 23, h: 14, gates: 2, wardens: 3, embers: 13 },
  { name: 'Ember Steps', w: 24, h: 15, gates: 3, wardens: 3, embers: 13 },
  { name: 'Glass Furnace', w: 25, h: 16, gates: 3, wardens: 3, embers: 14 },
  { name: 'Thorn Kilns', w: 27, h: 17, gates: 3, wardens: 3, embers: 14 },
  { name: 'Ashen Library', w: 29, h: 18, gates: 3, wardens: 4, embers: 15 },
  { name: 'The Long Dark', w: 31, h: 20, gates: 3, wardens: 4, embers: 16 },
  { name: 'Gatekeeper Heart', w: 33, h: 22, gates: 3, wardens: 4, embers: 16 },
]; // embers total = 156

const ALGORITHMS = ['backtracker', 'prim', 'wilson'];

function blankCells(w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    cells.push({ x, y, n: true, e: true, s: true, w: true });
  return cells;
}
const idx = (w, x, y) => y * w + x;
const inBounds = (w, h, x, y) => x >= 0 && y >= 0 && x < w && y < h;

function carve(cells, w, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  for (const d of DIRS) if (d.dx === dx && d.dy === dy) {
    cells[idx(w, a.x, a.y)][d.wall] = false;
    cells[idx(w, b.x, b.y)][d.opp] = false;
  }
}

function genBacktracker(w, h, rng) {
  const cells = blankCells(w, h), seen = new Set([0]), stack = [cells[0]];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const next = DIRS.map(d => ({ x: cur.x + d.dx, y: cur.y + d.dy }))
      .filter(p => inBounds(w, h, p.x, p.y) && !seen.has(idx(w, p.x, p.y)));
    if (!next.length) { stack.pop(); continue; }
    const pick = next[Math.floor(rng() * next.length)];
    carve(cells, w, cur, pick);
    seen.add(idx(w, pick.x, pick.y));
    stack.push(cells[idx(w, pick.x, pick.y)]);
  }
  return cells;
}

function genPrim(w, h, rng) {
  const cells = blankCells(w, h), inMaze = new Set([0]);
  let frontier = [];
  const addFrontier = (c) => {
    for (const d of DIRS) {
      const p = { x: c.x + d.dx, y: c.y + d.dy };
      if (inBounds(w, h, p.x, p.y) && !inMaze.has(idx(w, p.x, p.y))) frontier.push(p);
    }
  };
  addFrontier(cells[0]);
  while (frontier.length) {
    const i = Math.floor(rng() * frontier.length);
    const cell = frontier[i];
    frontier = frontier.filter(p => !(p.x === cell.x && p.y === cell.y));
    if (inMaze.has(idx(w, cell.x, cell.y))) continue;
    const neighbours = DIRS.map(d => ({ x: cell.x + d.dx, y: cell.y + d.dy }))
      .filter(p => inBounds(w, h, p.x, p.y) && inMaze.has(idx(w, p.x, p.y)));
    if (!neighbours.length) continue;
    carve(cells, w, cell, neighbours[Math.floor(rng() * neighbours.length)]);
    inMaze.add(idx(w, cell.x, cell.y));
    addFrontier(cell);
  }
  return cells;
}

function genWilson(w, h, rng) {
  const cells = blankCells(w, h), inMaze = new Set([idx(w, w - 1, h - 1)]);
  const total = w * h;
  while (inMaze.size < total) {
    let start = null;
    for (let i = 0; i < total; i++) if (!inMaze.has(i)) { start = cells[i]; break; }
    const walk = [start], posInWalk = new Map([[idx(w, start.x, start.y), 0]]);
    let cur = start;
    while (!inMaze.has(idx(w, cur.x, cur.y))) {
      const opts = DIRS.map(d => ({ x: cur.x + d.dx, y: cur.y + d.dy }))
        .filter(p => inBounds(w, h, p.x, p.y));
      const next = opts[Math.floor(rng() * opts.length)];
      const ni = idx(w, next.x, next.y);
      if (posInWalk.has(ni)) {
        const cut = posInWalk.get(ni);
        for (let i = walk.length - 1; i > cut; i--) posInWalk.delete(idx(w, walk[i].x, walk[i].y));
        walk.length = cut + 1;
      } else {
        walk.push(next); posInWalk.set(ni, walk.length - 1);
      }
      cur = next;
    }
    for (let i = 0; i + 1 < walk.length; i++) carve(cells, w, walk[i], walk[i + 1]);
    if (walk.length) carve(cells, w, walk[walk.length - 1], cur);
    for (const p of walk) inMaze.add(idx(w, p.x, p.y));
  }
  return cells;
}

const GENERATORS = { backtracker: genBacktracker, prim: genPrim, wilson: genWilson };

function neighbours(cells, w, h, p, blocked) {
  const c = cells[idx(w, p.x, p.y)], out = [];
  for (const d of DIRS) {
    if (c[d.wall]) continue;
    const q = { x: p.x + d.dx, y: p.y + d.dy };
    if (!inBounds(w, h, q.x, q.y)) continue;
    if (blocked && blocked.has(idx(w, q.x, q.y))) continue;
    out.push(q);
  }
  return out;
}

/* BFS shortest path; blocked = Set of cell indices that cannot be entered. */
function bfsPath(cells, w, h, from, to, blocked) {
  const prev = new Map([[idx(w, from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let k = idx(w, cur.x, cur.y);
      while (k !== null) { path.push({ x: k % w, y: Math.floor(k / w) }); k = prev.get(k); }
      return path.reverse();
    }
    for (const q of neighbours(cells, w, h, cur, blocked)) {
      const qi = idx(w, q.x, q.y);
      if (!prev.has(qi)) { prev.set(qi, idx(w, cur.x, cur.y)); queue.push(q); }
    }
  }
  return null;
}

function bfsRegion(cells, w, h, from, blocked) {
  const dist = new Map([[idx(w, from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift(), d = dist.get(idx(w, cur.x, cur.y));
    for (const q of neighbours(cells, w, h, cur, blocked)) {
      const qi = idx(w, q.x, q.y);
      if (!dist.has(qi)) { dist.set(qi, d + 1); queue.push(q); }
    }
  }
  return dist;
}

/* Build one district: perfect maze + sequential gates on the unique solution
   path + each key placed in the region reachable before its gate. Because the
   maze is perfect, blocking every gate cell makes the exit unreachable: the
   exit-without-key rate is structurally 0%, and the audit sim proves it. */
function buildDistrict(districtIndex, seed, algorithm) {
  const spec = DISTRICTS[districtIndex];
  const { w, h } = spec;
  const rng = mulberry32(seed);
  const cells = GENERATORS[algorithm](w, h, rng);
  const start = { x: 0, y: h - 1 }, exit = { x: w - 1, y: 0 };
  const solution = bfsPath(cells, w, h, start, exit, null);

  const gates = [];
  for (let i = 0; i < spec.gates; i++) {
    const frac = (i + 1) / (spec.gates + 1);
    let at = Math.floor(solution.length * frac);
    at = Math.max(2, Math.min(solution.length - 3, at));
    while (gates.some(g => g.x === solution[at].x && g.y === solution[at].y)) at++;
    gates.push({ x: solution[at].x, y: solution[at].y, open: false });
  }
  const gateSet = new Set(gates.map(g => idx(w, g.x, g.y)));

  const keys = [], used = new Set([idx(w, start.x, start.y), idx(w, exit.x, exit.y), ...gateSet]);
  for (let i = 0; i < spec.gates; i++) {
    const blocked = new Set(gates.slice(i).map(g => idx(w, g.x, g.y)));
    const region = bfsRegion(cells, w, h, start, blocked);
    let candidates = [...region.entries()]
      .filter(([ci]) => !used.has(ci))
      .sort((a, b) => b[1] - a[1]);
    if (!candidates.length) candidates = [...region.entries()].filter(([ci]) => !gateSet.has(ci));
    const pool = candidates.slice(0, Math.max(3, Math.floor(candidates.length / 4)));
    const pick = pool[Math.floor(rng() * pool.length)][0];
    const key = { x: pick % w, y: Math.floor(pick / w), taken: false };
    keys.push(key); used.add(pick);
  }

  const freeCells = () => {
    const out = [];
    for (let i = 0; i < w * h; i++) if (!used.has(i)) out.push(i);
    return out;
  };
  const scatter = (count) => {
    const out = [], free = freeCells();
    for (let i = 0; i < count && free.length; i++) {
      const j = Math.floor(rng() * free.length), ci = free.splice(j, 1)[0];
      used.add(ci); out.push({ x: ci % w, y: Math.floor(ci / w) });
    }
    return out;
  };

  const embers = scatter(spec.embers).map(p => ({ ...p, taken: false }));
  const portalsRaw = scatter(2);
  const portals = portalsRaw.length === 2
    ? [{ ...portalsRaw[0], pair: 1 }, { ...portalsRaw[1], pair: 0 }] : [];
  const traps = scatter(2 + Math.floor(districtIndex / 4));
  const flasks = scatter(2).map(p => ({ ...p, taken: false }));
  const checkpoints = scatter(2);
  const wardenSpawns = scatter(spec.wardens);

  const optimal = solveOptimal(cells, w, h, start, exit, gates, keys);
  const parMoves = Math.round(optimal * 1.3);
  return {
    index: districtIndex, name: spec.name, w, h, cells, start, exit,
    gates, keys, embers, portals, traps, flasks, checkpoints, wardenSpawns,
    solution, optimal, parMoves, parSeconds: Math.round(parMoves * 0.8),
    seed, algorithm,
  };
}

/* State-space BFS: position x gates-opened x key-in-hand. Keys are sequential:
   key i opens gate i, and key i sits before gate i, so this state is exact. */
function solveOptimal(cells, w, h, start, exit, gates, keys) {
  const gateAt = new Map(gates.map((g, i) => [idx(w, g.x, g.y), i]));
  const keyAt = new Map(keys.map((k, i) => [idx(w, k.x, k.y), i]));
  const seen = new Set();
  const queue = [{ x: start.x, y: start.y, opened: 0, key: false, d: 0 }];
  seen.add(`${start.x},${start.y},0,0`);
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === exit.x && cur.y === exit.y && cur.opened === gates.length) return cur.d;
    for (const q of neighbours(cells, w, h, cur, null)) {
      let { opened, key } = cur;
      const gi = gateAt.get(idx(w, q.x, q.y));
      if (gi !== undefined && gi >= opened) {
        if (gi === opened && key) { opened++; key = false; }
        else continue;
      }
      const ki = keyAt.get(idx(w, q.x, q.y));
      if (ki !== undefined && ki === opened && !key) key = true;
      const id = `${q.x},${q.y},${opened},${key ? 1 : 0}`;
      if (!seen.has(id)) { seen.add(id); queue.push({ x: q.x, y: q.y, opened, key, d: cur.d + 1 }); }
    }
  }
  return -1;
}

/* Exit reachable with every gate sealed (no keys at all)? Must be false. */
function exitWithoutKey(cells, w, h, start, exit, gates) {
  const blocked = new Set(gates.map(g => idx(w, g.x, g.y)));
  return bfsPath(cells, w, h, start, exit, blocked) !== null;
}

const MazeLib = {
  mulberry32, DIRS, DISTRICTS, ALGORITHMS, idx, inBounds, neighbours,
  bfsPath, bfsRegion, buildDistrict, solveOptimal, exitWithoutKey,
};
if (typeof module !== 'undefined' && module.exports) module.exports = MazeLib;
if (typeof window !== 'undefined') window.MazeLib = MazeLib;
