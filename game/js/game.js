'use strict';
/* EMBER ATLAS II — Rival of the Ashen Maze. Game state and rules.
   12 districts x 3 difficulties x 3 algorithms, rival AI race, 36 quests,
   weather events, ghost replay, level editor, boss, 24 feats, 8 upgrades. */
(() => {
const M = window.MazeLib;
const SEEDS = [955433, 1015841, 1258386, 1595959, 1933532, 1700937,
  1682155, 1908862, 2088055, 3581802, 2786958, 2593958];
const DIFFS = {
  calm:     { label: 'Calm',     fog: 4.2, oilDrain: 0.7, wardenMs: 900, rivalMs: 620, hearts: 4 },
  standard: { label: 'Standard', fog: 3.5, oilDrain: 1.0, wardenMs: 700, rivalMs: 500, hearts: 3 },
  tempest:  { label: 'Tempest',  fog: 2.9, oilDrain: 1.35, wardenMs: 520, rivalMs: 400, hearts: 3 },
};
const UPGRADES = [
  { id: 'lantern', icon: '🏮', name: 'Lantern+', max: 3, cost: 5, desc: '+0.5 fog radius per level. See farther into the ash.' },
  { id: 'tank', icon: '🛢️', name: 'Oil Tank', max: 2, cost: 4, desc: '+30 max lantern oil per level.' },
  { id: 'boots', icon: '🥾', name: 'Swift Boots', max: 2, cost: 7, desc: '+15% par time and par bonus per level.' },
  { id: 'charm', icon: '🧿', name: 'Warden Charm', max: 2, cost: 5, desc: 'Longer grace after a warden catches you.' },
  { id: 'chartink', icon: '🗺️', name: 'Chart Ink', max: 2, cost: 4, desc: 'The chart inks one extra ring around your lantern.' },
  { id: 'magnet', icon: '🧲', name: 'Ember Magnet', max: 2, cost: 8, desc: 'Embers are worth +50% score per level.' },
  { id: 'heart', icon: '❤️', name: 'Heart Vessel', max: 2, cost: 6, desc: '+1 heart per level, every district.' },
  { id: 'portal', icon: '🌀', name: 'Portal Attunement', max: 1, cost: 6, desc: 'Portals cost no oil and leave a chart trail.' },
];
const FEATS = [
  ['firstkey', '🗝️', 'First Ember Key'], ['sealbreaker', '🚪', 'Seal Breaker'],
  ['dawn', '🌅', 'Dawn Reached'], ['untouched', '✨', 'Untouched'],
  ['parstar', '⭐', 'Par Star'], ['fullchart', '🗺️', 'Full Chart'],
  ['embersweep', '💎', 'Ember Sweep'], ['inkcurrent', '🌀', 'Ink Current'],
  ['scentlost', '👣', 'Scent Lost'], ['secondflame', '🔥', 'Second Flame'],
  ['flag', '🚩', 'Flag Planted'], ['equipped', '⬆️', 'Better Equipped'],
  ['fullkit', '🎒', 'Full Kit'], ['tempest', '🌪️', 'Tempest Walker'],
  ['nothread', '🧵', 'No Thread'], ['threeseals', '🔒', 'Three Seals'],
  ['halfsea', '⚓', 'Half the Sea'], ['heartsea', '🌋', 'Heart of the Ink Sea'],
  ['gatekeeper', '👹', 'Gatekeeper Felled'], ['daily', '📅', 'Daily Chartist'],
  ['endless', '♾️', 'Endless Ash'], ['algorithms', '🧮', 'Three Algorithms'],
  ['emberrich', '💰', 'Ember Rich'], ['rivalbeaten', '🏁', 'Rival Beaten'],
].map(([id, icon, name]) => ({ id, icon, name }));
const QUEST_POOL = [
  { id: 'chart90', name: 'Chart 90% of the district', reward: 3, test: s => s.chartPct >= 90 },
  { id: 'nodamage', name: 'Clear without losing a heart', reward: 4, test: s => s.damage === 0 },
  { id: 'sweep', name: 'Collect every ember', reward: 4, test: s => s.embersGot >= s.maze.embers.length },
  { id: 'beatrival', name: 'Beat Sable to the Dawn Gate', reward: 5, test: s => !s.rival.finished },
  { id: 'parstar', name: 'Clear inside par moves', reward: 3, test: s => s.moves <= s.maze.parMoves },
  { id: 'nothread', name: 'Clear without the hint thread', reward: 3, test: s => !s.hintUsed },
  { id: 'swift', name: 'Clear inside par time', reward: 3, test: s => s.seconds <= s.parSeconds() },
  { id: 'ghostrace', name: 'Beat your ghost replay', reward: 4, test: s => !s.ghostRun || s.moves < s.ghostRun.length },
];
const WARDEN_TYPES = ['patrol', 'chaser', 'sentry', 'stalker'];
const EVENTS = {
  ashstorm: { label: 'ASH STORM — your lantern shrinks!', dur: 12 },
  emberrain: { label: 'EMBER RAIN — bonus embers fall!', dur: 12 },
  frenzy: { label: 'WARDEN FRENZY — they hunt faster!', dur: 10 },
};

const $ = id => document.getElementById(id);
const draw = () => { if (window.Render) window.Render.draw(); };
const shotMode = new URLSearchParams(location.search).get('shot');

/* ---------- persistent progress ---------- */
let progress = { bank: 0, upgrades: {}, feats: [], stars: {}, quests: [], ghosts: {}, cleared: [] };
try {
  const raw = localStorage.getItem('ember-atlas-ii');
  if (raw && !shotMode) progress = Object.assign(progress, JSON.parse(raw));
} catch (e) { /* private mode */ }
function save() {
  if (shotMode) return;
  try { localStorage.setItem('ember-atlas-ii', JSON.stringify(progress)); } catch (e) { /* ignore */ }
}
const upLvl = id => progress.upgrades[id] || 0;
const totalStars = () => Object.values(progress.stars).reduce((a, b) => a + b, 0);

/* ---------- run state ---------- */
const S = {
  mode: 'campaign', district: 0, difficulty: 'standard', algorithm: 'backtracker',
  maze: null, player: null, rival: null, wardens: [], boss: null,
  explored: new Set(), rivalChart: new Set(), oil: 100, hearts: 3,
  moves: 0, seconds: 0, finalSeconds: null, keysHeld: 0, gatesOpen: 0, embersGot: 0,
  parts: {}, message: '', hintPath: null, hintUsed: false, damage: 0,
  paused: false, over: false, won: false, graceUntil: 0, checkpoint: null,
  event: null, nextEventAt: 40, ghostRun: null, ghostOn: true, recording: [],
  editor: null, customMaze: null, algorithmsUsed: new Set(['backtracker']),
  raceBonusAwarded: false, startedAt: 0,
};
S.parSeconds = () => Math.round(S.maze.parSeconds * (1 + 0.15 * upLvl('boots')));
S.chartPct = 0;

function score() { return Object.values(S.parts).reduce((a, b) => a + b, 0); }
function addScore(part, pts) { S.parts[part] = (S.parts[part] || 0) + pts; }
function say(msg) { S.message = msg; }
let toastTimer = null;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}
function unlockFeat(id) {
  if (progress.feats.includes(id)) return;
  progress.feats.push(id); save();
  const f = FEATS.find(x => x.id === id);
  toast(`Feat unlocked: ${f.name}`); window.GameAudio.feat();
  if (progress.feats.length >= 12) unlockFeat('halfsea');
  if (progress.bank >= 30) unlockFeat('emberrich');
}

function fogRadius() {
  let r = DIFFS[S.difficulty].fog + 0.5 * upLvl('lantern');
  if (S.event && S.event.type === 'ashstorm') r -= 1.2;
  return Math.max(1.8, r);
}
function markExplored(cx, cy, set, radius) {
  const m = S.maze, r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (!M.inBounds(m.w, m.h, x, y)) continue;
    if (Math.hypot(x - cx, y - cy) <= radius + 0.4) set.add(M.idx(m.w, x, y));
  }
}
function refreshChartPct() {
  S.chartPct = Math.round(100 * S.explored.size / (S.maze.w * S.maze.h));
}

/* ---------- district setup ---------- */
function seedFor(district) {
  if (S.mode === 'daily') {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() + district * 131;
  }
  if (S.mode === 'endless') return (Date.now() % 100000000) + district * 977;
  return SEEDS[district];
}

function startDistrict(district, custom) {
  S.district = district;
  S.maze = custom || M.buildDistrict(district, seedFor(district), S.algorithm);
  const m = S.maze;
  S.player = { ...m.start };
  S.checkpoint = { ...m.start };
  S.rival = {
    x: m.start.x, y: m.start.y, opened: 0, key: false, finished: false,
    finishMoves: 0, acc: 0, trail: [{ ...m.start }],
  };
  S.wardens = m.wardenSpawns.map((p, i) => ({
    x: p.x, y: p.y, type: WARDEN_TYPES[i % 4], home: { ...p },
    facing: i % 4, acc: 0, teleportAcc: 0,
  }));
  S.boss = district === 11 && !custom
    ? { x: m.exit.x - 1, y: m.exit.y + 1, hp: 3, acc: 0, strikeCd: 0 } : null;
  S.explored = new Set(); S.rivalChart = new Set();
  S.oil = 100 + 30 * upLvl('tank');
  S.hearts = DIFFS[S.difficulty].hearts + upLvl('heart');
  S.moves = 0; S.seconds = 0; S.finalSeconds = null; S.keysHeld = 0; S.gatesOpen = 0; S.embersGot = 0;
  S.parts = {}; S.hintPath = null; S.hintUsed = false; S.damage = 0;
  S.paused = false; S.over = false; S.won = false; S.event = null;
  S.nextEventAt = 40; S.recording = [{ ...m.start }];
  S.ghostRun = progress.ghosts[district] || null;
  S.raceBonusAwarded = false; S.editor = null;
  markExplored(S.player.x, S.player.y, S.explored, fogRadius() + 1 + upLvl('chartink'));
  markExplored(S.rival.x, S.rival.y, S.rivalChart, 2.2);
  refreshChartPct();
  say(S.boss
    ? 'The Gatekeeper guards the Dawn Gate. Strike it with Space when adjacent.'
    : 'The ash is quiet. Chart it before Sable does.');
  hideOverlay();
  draw();
}

function questsFor(district) {
  return [0, 1, 2].map(i => QUEST_POOL[(district * 3 + i) % QUEST_POOL.length]);
}

/* ---------- movement ---------- */
function cellBlockedForPlayer(x, y) {
  const m = S.maze;
  const gi = m.gates.findIndex(g => g.x === x && g.y === y);
  if (gi >= 0 && !m.gates[gi].open) {
    if (gi === S.gatesOpen && S.keysHeld > 0) return 'gate-openable';
    return 'gate-locked';
  }
  if (S.boss && S.boss.hp > 0 && S.boss.x === x && S.boss.y === y) return 'boss';
  if (x === m.exit.x && y === m.exit.y) {
    if (S.gatesOpen < m.gates.length) return 'exit-sealed';
    if (S.boss && S.boss.hp > 0) return 'exit-boss';
  }
  return null;
}

function tryStep(dx, dy) {
  if (S.paused || S.over || S.won || S.editor) return;
  const m = S.maze, cell = m.cells[M.idx(m.w, S.player.x, S.player.y)];
  const dir = M.DIRS.find(d => d.dx === dx && d.dy === dy);
  if (!dir || cell[dir.wall]) { say('Ashen wall. No way through there.'); draw(); return; }
  const nx = S.player.x + dx, ny = S.player.y + dy;
  const blocked = cellBlockedForPlayer(nx, ny);
  if (blocked === 'gate-locked') { say('Sealed gate. The ember key is somewhere before it — there is no way around.'); draw(); return; }
  if (blocked === 'boss') { say('The Gatekeeper blocks you. Strike with Space!'); draw(); return; }
  if (blocked === 'exit-sealed') { say('The Dawn Gate stays sealed until every gate is open.'); draw(); return; }
  if (blocked === 'exit-boss') { say('The Gatekeeper still stands. Fell it first.'); draw(); return; }
  if (blocked === 'gate-openable') {
    const g = m.gates[S.gatesOpen];
    g.open = true; S.gatesOpen++; S.keysHeld--;
    addScore('Gates', 200); window.GameAudio.gate();
    unlockFeat('sealbreaker');
    if (S.gatesOpen >= 3) unlockFeat('threeseals');
    say(S.gatesOpen >= m.gates.length
      ? 'Every seal is open — reach the Dawn Gate!'
      : `Gate ${S.gatesOpen}/${m.gates.length} open. Find the next ember key.`);
  }
  S.player.x = nx; S.player.y = ny; S.moves++;
  S.recording.push({ x: nx, y: ny });
  S.oil -= 0.35 * DIFFS[S.difficulty].oilDrain;
  window.GameAudio.step();
  onEnterCell(nx, ny);
  markExplored(nx, ny, S.explored, fogRadius() + 1 + upLvl('chartink'));
  refreshChartPct();
  if (S.chartPct >= 100) unlockFeat('fullchart');
  checkCatch();
  if (!S.won && nx === m.exit.x && ny === m.exit.y) winDistrict();
  if (!S.won && S.oil <= 0) loseDistrict('Your lantern died in the ash.');
  draw();
}

function onEnterCell(x, y) {
  const m = S.maze;
  const key = m.keys.find(k => !k.taken && k.x === x && k.y === y);
  if (key) {
    key.taken = true; S.keysHeld++; addScore('Keys', 150);
    window.GameAudio.key(); unlockFeat('firstkey');
    say('Ember key in hand — the sealed gate is just ahead, and there is no way around it.');
  }
  const ember = m.embers.find(e => !e.taken && e.x === x && e.y === y);
  if (ember) {
    ember.taken = true; S.embersGot++;
    addScore('Embers', Math.round(100 * (1 + 0.5 * upLvl('magnet'))));
    window.GameAudio.ember();
    if (S.embersGot >= m.embers.length) unlockFeat('embersweep');
  }
  const flask = m.flasks.find(f => !f.taken && f.x === x && f.y === y);
  if (flask) {
    flask.taken = true; S.oil = Math.min(100 + 30 * upLvl('tank'), S.oil + 35);
    addScore('Oil', 40); unlockFeat('secondflame');
    say('Oil flask. The lantern breathes again.');
  }
  if (m.checkpoints.some(c => c.x === x && c.y === y) &&
      (S.checkpoint.x !== x || S.checkpoint.y !== y)) {
    S.checkpoint = { x, y }; addScore('Checkpoints', 50); unlockFeat('flag');
    say('Checkpoint flag planted.');
  }
  if (m.traps.some(t => t.x === x && t.y === y)) {
    S.oil -= 6; say('Lava pool! The ash drinks your oil.');
  }
  const portal = m.portals.find(p => p.x === x && p.y === y);
  if (portal && !S.portalCooldown) {
    const dest = m.portals[portal.pair];
    S.player.x = dest.x; S.player.y = dest.y;
    if (!upLvl('portal')) S.oil -= 4;
    S.portalCooldown = true; setTimeout(() => { S.portalCooldown = false; }, 600);
    window.GameAudio.portal(); unlockFeat('inkcurrent');
    say('Ink current — the portal spits you out elsewhere.');
    markExplored(dest.x, dest.y, S.explored, fogRadius() + 1 + upLvl('chartink'));
  }
}

function checkCatch() {
  if (Date.now() < S.graceUntil || S.won || S.over) return;
  const hit = S.wardens.some(w => w.x === S.player.x && w.y === S.player.y) ||
    (S.boss && S.boss.hp > 0 && S.boss.x === S.player.x && S.boss.y === S.player.y);
  const sentryHit = S.wardens.some(w => w.type === 'sentry' && sentrySees(w, S.player));
  if (!hit && !sentryHit) return;
  S.hearts--; S.damage++;
  window.GameAudio.hurt();
  if (S.hearts <= 0) { loseDistrict('The wardens took your last heart.'); return; }
  S.player = { ...S.checkpoint };
  S.graceUntil = Date.now() + 2500 + 1200 * upLvl('charm');
  unlockFeat('scentlost');
  say('Caught! You wake at your checkpoint, one heart lighter.');
}

function sentrySees(w, p) {
  const d = M.DIRS[w.facing];
  for (let i = 1; i <= 3; i++) {
    const x = w.x + d.dx * i, y = w.y + d.dy * i;
    if (!M.inBounds(S.maze.w, S.maze.h, x, y)) return false;
    const cell = S.maze.cells[M.idx(S.maze.w, x - d.dx, y - d.dy)];
    if (cell[d.wall]) return false;
    if (x === p.x && y === p.y) return true;
  }
  return false;
}

function strikeBoss() {
  if (!S.boss || S.boss.hp <= 0 || S.paused || S.over) return;
  const dist = Math.abs(S.boss.x - S.player.x) + Math.abs(S.boss.y - S.player.y);
  if (dist > 1) { say('Too far to strike the Gatekeeper.'); draw(); return; }
  S.boss.hp--; window.GameAudio.strike(); unlockFeat('gatekeeper');
  addScore('Gatekeeper', 150);
  if (S.boss.hp <= 0) {
    addScore('Gatekeeper', 350);
    say('The Gatekeeper falls! The Dawn Gate is yours.');
  } else {
    say(`Gatekeeper struck — ${S.boss.hp} HP left. It recoils!`);
    const opts = M.neighbours(S.maze.cells, S.maze.w, S.maze.h, S.boss, null)
      .filter(p => !(p.x === S.player.x && p.y === S.player.y));
    if (opts.length) { const p = opts[opts.length - 1]; S.boss.x = p.x; S.boss.y = p.y; }
  }
  draw();
}

/* ---------- rival AI ---------- */
function rivalTarget() {
  const m = S.maze, r = S.rival;
  if (r.opened < m.gates.length) {
    if (!r.key) return { pos: m.keys[r.opened], kind: 'key' };
    return { pos: m.gates[r.opened], kind: 'gate' };
  }
  return { pos: m.exit, kind: 'exit' };
}
function rivalStep() {
  const m = S.maze, r = S.rival;
  if (r.finished || S.won || S.over) return;
  const target = rivalTarget();
  const blocked = new Set(m.gates.slice(r.opened + (r.key ? 1 : 0)).map(g => M.idx(m.w, g.x, g.y)));
  if (r.key && r.opened < m.gates.length) blocked.delete(M.idx(m.w, m.gates[r.opened].x, m.gates[r.opened].y));
  const path = M.bfsPath(m.cells, m.w, m.h, r, target.pos, blocked);
  if (!path || path.length < 2) {
    if (target.kind === 'key' && r.x === target.pos.x && r.y === target.pos.y) r.key = true;
    return;
  }
  const next = path[1];
  r.x = next.x; r.y = next.y; r.trail.push({ x: next.x, y: next.y });
  markExplored(r.x, r.y, S.rivalChart, 2.2);
  const ember = m.embers.find(e => !e.taken && e.x === r.x && e.y === r.y);
  if (ember && Math.random() < 0.5) { /* rival may snatch embers you left */ ember.taken = true; }
  if (target.kind === 'key' && r.x === target.pos.x && r.y === target.pos.y) r.key = true;
  if (target.kind === 'gate' && r.x === target.pos.x && r.y === target.pos.y) {
    r.opened++; r.key = false;
  }
  if (r.x === m.exit.x && r.y === m.exit.y && r.opened >= m.gates.length) {
    r.finished = true; r.finishMoves = S.moves;
    say('Sable reached the Dawn Gate first. The race bonus is hers — clear anyway!');
    toast('Rival finished first');
  }
}
function raceProgress(who) {
  const m = S.maze;
  const opened = who === 'you' ? S.gatesOpen : S.rival.opened;
  const pos = who === 'you' ? S.player : S.rival;
  const key = who === 'you' ? S.keysHeld > 0 : S.rival.key;
  let remaining = 0, cur = pos;
  for (let i = opened; i < m.gates.length; i++) {
    if (!(i === opened && key)) {
      const p = M.bfsPath(m.cells, m.w, m.h, cur, m.keys[i], null);
      remaining += p ? p.length - 1 : 0; cur = m.keys[i];
    }
    const p = M.bfsPath(m.cells, m.w, m.h, cur, m.gates[i], null);
    remaining += p ? p.length - 1 : 0; cur = m.gates[i];
  }
  const p = M.bfsPath(m.cells, m.w, m.h, cur, m.exit, null);
  remaining += p ? p.length - 1 : 0;
  const total = Math.max(1, m.optimal);
  return Math.max(0, Math.min(100, Math.round(100 * (1 - remaining / total))));
}

/* ---------- wardens & boss ---------- */
function wardenStep(w) {
  const m = S.maze;
  if (w.type === 'sentry') { w.facing = (w.facing + 1) % 4; return; }
  if (w.type === 'stalker') {
    w.teleportAcc++;
    if (w.teleportAcc >= 10) {
      w.teleportAcc = 0;
      const opts = [];
      for (let y = S.player.y - 3; y <= S.player.y + 3; y++)
        for (let x = S.player.x - 3; x <= S.player.x + 3; x++)
          if (M.inBounds(m.w, m.h, x, y) && Math.abs(x - S.player.x) + Math.abs(y - S.player.y) >= 2)
            opts.push({ x, y });
      if (opts.length) { const p = opts[Math.floor(Math.random() * opts.length)]; w.x = p.x; w.y = p.y; }
      return;
    }
  }
  const distToPlayer = Math.abs(w.x - S.player.x) + Math.abs(w.y - S.player.y);
  let next = null;
  if ((w.type === 'chaser' || w.type === 'stalker') && distToPlayer <= 7) {
    const path = M.bfsPath(m.cells, m.w, m.h, w, S.player, null);
    if (path && path.length > 1) next = path[1];
  }
  if (!next) {
    const opts = M.neighbours(m.cells, m.w, m.h, w, null);
    if (opts.length) next = opts[Math.floor(Math.random() * opts.length)];
  }
  if (next) { w.x = next.x; w.y = next.y; }
}
function bossStep() {
  const b = S.boss;
  if (!b || b.hp <= 0) return;
  const path = M.bfsPath(S.maze.cells, S.maze.w, S.maze.h, b, S.player, null);
  if (path && path.length > 2) { b.x = path[1].x; b.y = path[1].y; }
}

/* ---------- events ---------- */
function fireEvent(type) {
  S.event = { type, until: S.seconds + EVENTS[type].dur };
  window.GameAudio.event();
  if (type === 'emberrain') {
    const m = S.maze; let spawned = 0;
    for (let i = 0; i < 40 && spawned < 5; i++) {
      const x = Math.floor(Math.random() * m.w), y = Math.floor(Math.random() * m.h);
      if (!m.embers.some(e => !e.taken && e.x === x && e.y === y)) {
        m.embers.push({ x, y, taken: false, bonus: true }); spawned++;
      }
    }
    say('Ember rain! Bonus embers glitter in the ash.');
  } else if (type === 'ashstorm') say('Ash storm! Your lantern shrinks to a ember.');
  else say('Warden frenzy! They hunt faster now.');
}

/* ---------- win / lose ---------- */
function winDistrict() {
  S.won = true;
  S.finalSeconds = S.seconds;
  const m = S.maze;
  addScore('Clear bonus', 500);
  const parBonus = Math.max(0, Math.round((S.parSeconds() - S.seconds) * 2 * (1 + 0.15 * upLvl('boots'))));
  if (parBonus) addScore('Par bonus', parBonus);
  let raceText = '';
  if (!S.rival.finished) {
    addScore('Race bonus', 400); S.raceBonusAwarded = true;
    raceText = 'You beat Sable to the Dawn Gate (+400).';
    unlockFeat('rivalbeaten');
  } else raceText = 'Sable finished first this time.';
  const stars = S.moves <= m.parMoves && S.seconds <= S.parSeconds() ? 3
    : S.moves <= m.parMoves * 1.4 ? 2 : 1;
  const prevStars = progress.stars[S.district] || 0;
  if (stars > prevStars) progress.stars[S.district] = stars;
  if (!progress.cleared.includes(S.district)) progress.cleared.push(S.district);
  progress.bank += S.embersGot;
  if (!S.ghostRun || S.recording.length < S.ghostRun.length)
    progress.ghosts[S.district] = S.recording;
  unlockFeat('dawn');
  if (S.damage === 0) unlockFeat('untouched');
  if (stars === 3) unlockFeat('parstar');
  if (!S.hintUsed) unlockFeat('nothread');
  if (S.difficulty === 'tempest') unlockFeat('tempest');
  if (S.mode === 'daily') unlockFeat('daily');
  if (S.mode === 'endless') unlockFeat('endless');
  if (S.algorithmsUsed.size >= 3) unlockFeat('algorithms');
  if (progress.cleared.length >= 12) unlockFeat('heartsea');
  const doneQuests = [];
  for (const q of questsFor(S.district)) {
    const qid = `${S.district}:${q.id}`;
    if (!progress.quests.includes(qid) && q.test(S)) {
      progress.quests.push(qid); progress.bank += q.reward;
      doneQuests.push(`${q.name} (+${q.reward} bank)`);
    }
  }
  save();
  window.GameAudio.win();
  say('The Dawn Gate opens. The chart is yours, cartographer.');
  showOverlay(`
    <div class="overlay-card">
      <h2>THE DAWN GATE OPENS</h2>
      <p class="sub">${m.name} — charted on ${DIFFS[S.difficulty].label}. ${raceText}</p>
      <p class="sub">Time ${fmtTime(S.finalSeconds)} · Moves ${S.moves} · Embers ${S.embersGot}/${m.embers.length} · Chart ${S.chartPct}%</p>
      <p class="big-score">Score <strong>${score()}</strong> · par ${m.parMoves} moves · ${fmtTime(S.parSeconds())}</p>
      <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} <span style="font-size:17px">total ★ ${totalStars()}/36</span></div>
      ${doneQuests.length ? `<p class="sub">Quests done: ${doneQuests.join(' · ')}</p>` : ''}
      <p class="sub">Spend embers on upgrades, then chart the next district.</p>
      <div class="overlay-actions">
        <button id="ovUpgrades">⬆ Upgrades</button>
        <button id="ovNext">Next district →</button>
      </div>
    </div>`);
  $('ovUpgrades').onclick = () => showOutfitter();
  $('ovNext').onclick = () => startDistrict(Math.min(11, S.district + 1));
  draw();
}
function loseDistrict(reason) {
  if (S.over || S.won) return;
  S.over = true; window.GameAudio.lose();
  say(reason);
  showOverlay(`
    <div class="overlay-card">
      <h2>THE ASH WINS</h2>
      <p class="sub">${reason}</p>
      <p class="sub">District ${S.district + 1} · ${S.maze.name} · charted ${S.chartPct}% · score ${score()}</p>
      <p class="sub">Sable ${S.rival.finished ? 'already finished' : 'is still charting'}. Press R or retry — the maze remembers your chart.</p>
      <div class="overlay-actions"><button id="ovRetry">Retry district</button></div>
    </div>`);
  $('ovRetry').onclick = () => startDistrict(S.district);
  draw();
}

/* ---------- overlays: outfitter + feats ---------- */
function showOverlay(html) { const o = $('overlay'); o.innerHTML = html; o.classList.remove('hidden'); S.paused = true; }
function hideOverlay() { $('overlay').classList.add('hidden'); if (!S.editor) S.paused = false; }

function showOutfitter() {
  const cards = UPGRADES.map(u => {
    const lvl = upLvl(u.id), maxed = lvl >= u.max;
    const cost = u.cost + lvl * 2;
    return `<div class="upgrade-card">
      <div class="icon">${u.icon}</div><h4>${u.name}</h4>
      <div class="lvl">${'●'.repeat(lvl)}${'○'.repeat(u.max - lvl)} Lv ${lvl}/${u.max}</div>
      <p>${u.desc}</p>
      <button data-up="${u.id}" ${maxed || progress.bank < cost ? 'disabled' : ''}>
        ${maxed ? 'Maxed' : `Buy · 💎 ${cost}`}</button></div>`;
  }).join('');
  const feats = FEATS.map(f => `
    <div class="feat ${progress.feats.includes(f.id) ? '' : 'locked'}">
      <span class="icon">${f.icon}</span>${f.name}</div>`).join('');
  showOverlay(`
    <div class="overlay-card" style="width:820px">
      <h2>CARTOGRAPHER'S OUTFITTER</h2>
      <p class="sub">💎 Ember bank: <strong>${progress.bank}</strong> · ★ ${totalStars()}/36 stars ·
        🏅 Feats ${progress.feats.length}/24 · 📜 Quests ${progress.quests.length}/36</p>
      <div class="upgrade-grid">${cards}</div>
      <h3 style="margin-top:14px; letter-spacing:2px">Feats</h3>
      <div class="feats-grid">${feats}</div>
      <div class="overlay-actions"><button id="ovClose">Back to the ash</button></div>
    </div>`);
  document.querySelectorAll('[data-up]').forEach(btn => {
    btn.onclick = () => {
      const u = UPGRADES.find(x => x.id === btn.dataset.up);
      const lvl = upLvl(u.id), cost = u.cost + lvl * 2;
      if (progress.bank < cost || lvl >= u.max) return;
      progress.bank -= cost; progress.upgrades[u.id] = lvl + 1; save();
      unlockFeat('equipped');
      if (UPGRADES.every(x => upLvl(x.id) > 0)) unlockFeat('fullkit');
      showOutfitter(); draw();
    };
  });
  $('ovClose').onclick = () => { hideOverlay(); draw(); };
}

/* ---------- hint ---------- */
function showHint() {
  if (S.over || S.won) return;
  const m = S.maze;
  let target, label;
  if (S.gatesOpen < m.gates.length && S.keysHeld === 0) {
    target = m.keys[S.gatesOpen]; label = 'ember key';
  } else if (S.gatesOpen < m.gates.length) {
    target = m.gates[S.gatesOpen]; label = 'sealed gate';
  } else { target = m.exit; label = 'Dawn Gate'; }
  const blocked = new Set(m.gates.slice(S.gatesOpen + (S.keysHeld ? 1 : 0)).map(g => M.idx(m.w, g.x, g.y)));
  S.hintPath = M.bfsPath(m.cells, m.w, m.h, S.player, target, blocked);
  S.hintUsed = true; S.oil -= 8;
  say(`A thread of red ink runs toward the ${label} (−8 oil).`);
  draw();
}

/* ---------- editor ---------- */
function openEditor() {
  const base = M.buildDistrict(0, SEEDS[0], 'backtracker');
  S.editor = {
    w: base.w, h: base.h, cells: JSON.parse(JSON.stringify(base.cells)),
    start: { ...base.start }, exit: { ...base.exit },
    keys: base.keys.map(k => ({ x: k.x, y: k.y })),
    gates: base.gates.map(g => ({ x: g.x, y: g.y })),
    tool: 'wall',
  };
  S.paused = true;
  $('editorPanel').classList.remove('hidden');
  $('editorStatus').textContent = 'Solver: not checked yet.';
  draw();
}
function closeEditor() {
  S.editor = null; S.paused = false;
  $('editorPanel').classList.add('hidden');
  draw();
}
function editorValidate() {
  const e = S.editor;
  const gates = e.gates.map(g => ({ ...g, open: false }));
  const keys = e.keys.map(k => ({ ...k, taken: false }));
  const optimal = M.solveOptimal(e.cells, e.w, e.h, e.start, e.exit, gates, keys);
  const leak = M.exitWithoutKey(e.cells, e.w, e.h, e.start, e.exit, gates);
  const ok = optimal > 0 && !leak;
  $('editorStatus').textContent = ok
    ? `Solver: solvable in ${optimal} moves, exit sealed without key. Ready to play.`
    : leak ? 'Solver: exit reachable WITHOUT the key — seal it with a gate.'
    : 'Solver: unsolvable — check walls, key and gate placement.';
  return ok ? optimal : -1;
}
function editorSeedString() {
  const e = S.editor;
  const bits = e.cells.map(c => (c.n ? 1 : 0) | (c.e ? 2 : 0) | (c.s ? 4 : 0) | (c.w ? 8 : 0));
  return 'EA2.' + btoa(JSON.stringify({
    w: e.w, h: e.h, bits, start: e.start, exit: e.exit, keys: e.keys, gates: e.gates,
  }));
}
function editorLoad(str) {
  try {
    const data = JSON.parse(atob(str.trim().replace(/^EA2\./, '')));
    const cells = data.bits.map((b, i) => ({
      x: i % data.w, y: Math.floor(i / data.w),
      n: !!(b & 1), e: !!(b & 2), s: !!(b & 4), w: !!(b & 8),
    }));
    S.editor = { w: data.w, h: data.h, cells, start: data.start, exit: data.exit,
      keys: data.keys, gates: data.gates, tool: 'wall' };
    editorValidate(); draw();
  } catch (err) { $('editorStatus').textContent = 'Solver: that seed string did not parse.'; }
}
function editorPlay() {
  const optimal = editorValidate();
  if (optimal < 0) return;
  const e = S.editor;
  const custom = {
    index: 0, name: 'Custom District', w: e.w, h: e.h, cells: e.cells,
    start: e.start, exit: e.exit,
    gates: e.gates.map(g => ({ ...g, open: false })),
    keys: e.keys.map(k => ({ ...k, taken: false })),
    embers: [], portals: [], traps: [], flasks: [], checkpoints: [], wardenSpawns: [],
    optimal, parMoves: Math.round(optimal * 1.3), parSeconds: Math.round(optimal * 1.3 * 0.8),
    seed: 0, algorithm: 'custom',
  };
  closeEditor();
  startDistrict(0, custom);
  say('Your custom maze. Sable charts it too — good luck.');
  draw();
}

/* ---------- tick ---------- */
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now(), dt = now - lastTick; lastTick = now;
  if (S.paused || S.over || S.won || !S.maze || shotMode) return;
  S.seconds += dt / 1000;
  S.oil -= 0.12 * DIFFS[S.difficulty].oilDrain * dt / 1000;
  if (S.event && S.seconds > S.event.until) { S.event = null; say('The ash settles.'); }
  if (!S.event && S.seconds >= S.nextEventAt) {
    const types = Object.keys(EVENTS);
    fireEvent(types[Math.floor(Math.random() * types.length)]);
    S.nextEventAt = S.seconds + 45;
  }
  S.rival.acc += dt;
  const rivalMs = DIFFS[S.difficulty].rivalMs;
  while (S.rival.acc >= rivalMs) { S.rival.acc -= rivalMs; rivalStep(); }
  const wardenMs = DIFFS[S.difficulty].wardenMs / (S.event && S.event.type === 'frenzy' ? 1.8 : 1);
  for (const w of S.wardens) {
    w.acc += dt;
    while (w.acc >= wardenMs) { w.acc -= wardenMs; wardenStep(w); }
  }
  if (S.boss && S.boss.hp > 0) {
    S.boss.acc += dt;
    while (S.boss.acc >= 850) { S.boss.acc -= 850; bossStep(); }
  }
  checkCatch();
  if (S.oil <= 0 && !S.won) loseDistrict('Your lantern died in the ash.');
  draw();
}, 100);

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/* ---------- input ---------- */
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') tryStep(0, -1);
  else if (k === 'arrowright' || k === 'd') tryStep(1, 0);
  else if (k === 'arrowdown' || k === 's') tryStep(0, 1);
  else if (k === 'arrowleft' || k === 'a') tryStep(-1, 0);
  else if (k === ' ') { e.preventDefault(); strikeBoss(); }
  else if (k === 'h') showHint();
  else if (k === 'f' || k === 'u') showOutfitter();
  else if (k === 'r') startDistrict(S.district);
  else if (k === 'n') startDistrict(Math.min(11, S.district + 1));
  else if (k === 'm') toast(window.GameAudio.toggleMute() ? 'Muted' : 'Sound on');
  else if (k === 'p') { S.paused = !S.paused; say(S.paused ? 'Paused. The ash waits.' : 'Charting again.'); draw(); }
  else if (k === 'escape') { hideOverlay(); if (S.editor) closeEditor(); draw(); }
});
document.querySelectorAll('.diff').forEach(b => b.onclick = () => {
  S.difficulty = b.dataset.diff;
  document.querySelectorAll('.diff').forEach(x => x.classList.toggle('active', x === b));
  startDistrict(S.district);
});
document.querySelectorAll('.algo').forEach(b => b.onclick = () => {
  S.algorithm = b.dataset.algo; S.algorithmsUsed.add(S.algorithm);
  document.querySelectorAll('.algo').forEach(x => x.classList.toggle('active', x === b));
  startDistrict(S.district);
});
$('btnHint').onclick = showHint;
$('btnFeats').onclick = showOutfitter;
$('btnUpgrades').onclick = showOutfitter;
$('btnRestart').onclick = () => startDistrict(S.district);
$('btnNext').onclick = () => startDistrict(Math.min(11, S.district + 1));
$('btnEditor').onclick = () => (S.editor ? closeEditor() : openEditor());
$('btnDaily').onclick = () => { S.mode = 'daily'; startDistrict(S.district); say('Daily seed district. Same ash for every cartographer today.'); draw(); };
$('btnEndless').onclick = () => { S.mode = 'endless'; startDistrict(S.district); say('Endless ash — a fresh maze every run.'); draw(); };
$('btnCampaign').onclick = () => { S.mode = 'campaign'; startDistrict(S.district); };
$('btnGhost').onclick = () => {
  S.ghostOn = !S.ghostOn;
  $('btnGhost').textContent = `Ghost: ${S.ghostOn ? 'on' : 'off'}`;
  draw();
};
document.querySelectorAll('.editor-tools .tool').forEach(b => b.onclick = () => {
  if (S.editor) S.editor.tool = b.dataset.tool;
  document.querySelectorAll('.editor-tools .tool').forEach(x => x.classList.toggle('active', x === b));
});
$('editorValidate').onclick = editorValidate;
$('editorPlay').onclick = editorPlay;
$('editorClose').onclick = closeEditor;
$('editorShare').onclick = () => {
  const s = editorSeedString();
  $('editorSeed').value = s;
  if (navigator.clipboard) navigator.clipboard.writeText(s);
  $('editorStatus').textContent = 'Seed string copied — share your maze.';
};
$('editorLoad').onclick = () => editorLoad($('editorSeed').value);

/* ---------- screenshot staging (deterministic, solver-walked) ---------- */
function routeThrough() {
  const m = S.maze; let cur = { ...m.start }; const route = [{ ...cur }];
  const seg = (to, blocked) => {
    const p = M.bfsPath(m.cells, m.w, m.h, cur, to, blocked);
    if (p) { route.push(...p.slice(1)); cur = { ...to }; }
  };
  for (let i = 0; i < m.gates.length; i++) {
    seg(m.keys[i], new Set(m.gates.slice(i).map(g => M.idx(m.w, g.x, g.y))));
    seg(m.gates[i], new Set(m.gates.slice(i + 1).map(g => M.idx(m.w, g.x, g.y))));
  }
  seg(m.exit, null);
  return route;
}
function walkRoute(fraction) {
  const route = routeThrough();
  const steps = Math.floor((route.length - 1) * fraction);
  for (let i = 1; i <= steps; i++) {
    const dx = route[i].x - S.player.x, dy = route[i].y - S.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) tryStep(dx, dy);
    else { S.player = { ...route[i] }; }
    rivalStep();
    S.seconds = Math.round(S.moves * 0.85);
  }
  S.oil = Math.max(26, S.oil);
}
function stageShot(n) {
  progress.bank = 18;
  progress.feats = FEATS.slice(0, 11).map(f => f.id);
  progress.stars = { 0: 3, 1: 3, 2: 2 };
  progress.quests = ['0:chart90', '0:nodamage', '1:beatrival', '2:parstar'];
  progress.upgrades = { lantern: 1, boots: 1 };
  if (n === '1') {
    startDistrict(6); walkRoute(0.68); showHint(); S.oil = 43;
    say('Sable is close behind — the red thread runs to the sealed gate. Race her!');
  } else if (n === '2') {
    startDistrict(2); walkRoute(1);
    showOutfitter();
  } else if (n === '3') {
    startDistrict(11); walkRoute(0.58);
    if (S.boss) {
      S.boss.hp = 2;
      const opts = M.neighbours(S.maze.cells, S.maze.w, S.maze.h, S.player, null);
      if (opts.length) { S.boss.x = opts[0].x; S.boss.y = opts[0].y; }
    }
    fireEvent('ashstorm'); S.event.until = S.seconds + 9;
    say('Ash storm! The Gatekeeper stirs — strike it with Space, or break its line of sight!');
  } else if (n === '4') {
    startDistrict(2); walkRoute(1);
  }
  S.paused = n === '2' || S.won;
  draw();
}

window.Game = {
  S, progress, UPGRADES, FEATS, DIFFS, score, fmtTime, fogRadius,
  raceProgress, questsFor, totalStars, tryStep, startDistrict, stageShot,
  sentrySees,
};
startDistrict(0);
if (shotMode) stageShot(shotMode);
})();
