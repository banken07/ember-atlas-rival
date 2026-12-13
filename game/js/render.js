'use strict';
/* EMBER ATLAS II — canvas rendering: fog board, atlas chart, race/quest panels. */
(() => {
const M = window.MazeLib, G = window.Game, S = G.S;
const board = document.getElementById('board'), bctx = board.getContext('2d');
const chart = document.getElementById('chart'), cctx = chart.getContext('2d');
const $ = id => document.getElementById(id);

function layout() {
  const m = S.editor || S.maze;
  const cw = board.width / m.w, ch = board.height / m.h;
  const cell = Math.min(cw, ch);
  return { cell, ox: (board.width - cell * m.w) / 2, oy: (board.height - cell * m.h) / 2, w: m.w, h: m.h };
}
const px = (L, x) => L.ox + (x + 0.5) * L.cell;
const py = (L, y) => L.oy + (y + 0.5) * L.cell;

function hash2(x, y) { let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967295; }

function drawBoard() {
  const m = S.maze, L = layout(), ctx = bctx;
  ctx.fillStyle = '#170b06'; ctx.fillRect(0, 0, board.width, board.height);
  const editor = !!S.editor;
  const cells = editor ? S.editor.cells : m.cells;
  const W = editor ? S.editor.w : m.w, H = editor ? S.editor.h : m.h;
  const fogR = G.fogRadius();

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const explored = editor || S.explored.has(M.idx(W, x, y));
    const distP = Math.hypot(x - S.player.x, y - S.player.y);
    const lit = editor || distP <= fogR;
    const X = L.ox + x * L.cell, Y = L.oy + y * L.cell;
    if (!explored) {
      const g = ctx.createRadialGradient(X + L.cell / 2, Y + L.cell / 2, 2, X + L.cell / 2, Y + L.cell / 2, L.cell);
      g.addColorStop(0, '#2a1409'); g.addColorStop(1, '#150a05');
      ctx.fillStyle = g; ctx.fillRect(X, Y, L.cell + 1, L.cell + 1);
      if (hash2(x, y) > 0.72) {
        ctx.fillStyle = 'rgba(255,150,60,.55)';
        ctx.beginPath(); ctx.arc(X + hash2(y, x) * L.cell, Y + hash2(x + 9, y) * L.cell, 1.4, 0, 7); ctx.fill();
      }
      continue;
    }
    const warm = 0.5 + hash2(x, y) * 0.14;
    ctx.fillStyle = lit
      ? `rgb(${Math.round(238 * warm + 60)},${Math.round(196 * warm + 34)},${Math.round(140 * warm + 10)})`
      : `rgb(${Math.round(196 * warm + 26)},${Math.round(152 * warm + 18)},${Math.round(102 * warm)})`;
    ctx.fillRect(X, Y, L.cell + 1, L.cell + 1);
    if (hash2(x + 40, y) > 0.8) {
      ctx.fillStyle = 'rgba(122,58,8,.18)';
      ctx.beginPath(); ctx.arc(X + L.cell * hash2(y, x + 3), Y + L.cell * hash2(x, y + 7), L.cell * 0.16, 0, 7); ctx.fill();
    }
  }
  /* rival trail under entities */
  if (!editor) {
    ctx.strokeStyle = 'rgba(47,216,200,.5)'; ctx.lineWidth = Math.max(2, L.cell * 0.09);
    ctx.setLineDash([5, 5]); ctx.beginPath();
    S.rival.trail.forEach((p, i) => i ? ctx.lineTo(px(L, p.x), py(L, p.y)) : ctx.moveTo(px(L, p.x), py(L, p.y)));
    ctx.stroke(); ctx.setLineDash([]);
  }
  /* walls */
  ctx.lineCap = 'round';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!editor && !S.explored.has(M.idx(W, x, y))) continue;
    const c = cells[M.idx(W, x, y)];
    const X = L.ox + x * L.cell, Y = L.oy + y * L.cell;
    ctx.strokeStyle = '#4a2410'; ctx.lineWidth = Math.max(2.5, L.cell * 0.13);
    ctx.beginPath();
    if (c.n) { ctx.moveTo(X, Y); ctx.lineTo(X + L.cell, Y); }
    if (c.w) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + L.cell); }
    if (c.e) { ctx.moveTo(X + L.cell, Y); ctx.lineTo(X + L.cell, Y + L.cell); }
    if (c.s) { ctx.moveTo(X, Y + L.cell); ctx.lineTo(X + L.cell, Y + L.cell); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,184,77,.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (c.n) { ctx.moveTo(X, Y + 1.5); ctx.lineTo(X + L.cell, Y + 1.5); }
    if (c.w) { ctx.moveTo(X + 1.5, Y); ctx.lineTo(X + 1.5, Y + L.cell); }
    ctx.stroke();
  }
  if (editor) { drawEditorEntities(L); return; }

  const seen = (x, y) => S.explored.has(M.idx(m.w, x, y));
  const emoji = (txt, x, y, scale) => {
    ctx.font = `${Math.round(L.cell * (scale || 0.62))}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, px(L, x), py(L, y) + 1);
  };
  for (const t of m.traps) if (seen(t.x, t.y)) emoji('🔥', t.x, t.y, 0.55);
  for (const p of m.portals) if (seen(p.x, p.y)) emoji('🌀', p.x, p.y, 0.66);
  for (const f of m.flasks) if (!f.taken && seen(f.x, f.y)) emoji('🧪', f.x, f.y, 0.58);
  for (const c of m.checkpoints) if (seen(c.x, c.y)) emoji('🚩', c.x, c.y, 0.55);
  for (const e of m.embers) if (!e.taken && seen(e.x, e.y)) {
    ctx.fillStyle = e.bonus ? '#3fe0c5' : '#ff5f8f';
    ctx.save(); ctx.translate(px(L, e.x), py(L, e.y)); ctx.rotate(Math.PI / 4);
    const s = L.cell * 0.17; ctx.fillRect(-s, -s, s * 2, s * 2); ctx.restore();
  }
  m.keys.forEach((k, i) => {
    if (!k.taken && seen(k.x, k.y)) {
      ctx.fillStyle = 'rgba(255,217,138,.35)';
      ctx.beginPath(); ctx.arc(px(L, k.x), py(L, k.y), L.cell * 0.42, 0, 7); ctx.fill();
      emoji('🗝️', k.x, k.y, 0.66);
    }
  });
  m.gates.forEach(g => {
    if (!seen(g.x, g.y)) return;
    const X = L.ox + g.x * L.cell, Y = L.oy + g.y * L.cell;
    ctx.fillStyle = g.open ? 'rgba(122,58,8,.25)' : '#6b3410';
    ctx.fillRect(X + 2, Y + 2, L.cell - 4, L.cell - 4);
    if (!g.open) {
      ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2;
      ctx.strokeRect(X + 2, Y + 2, L.cell - 4, L.cell - 4);
      emoji('🔒', g.x, g.y, 0.5);
      chip(L, g.x, g.y, 'GATE', 0.52);
    }
  });
  /* hint thread */
  if (S.hintPath && S.hintPath.length > 1) {
    ctx.strokeStyle = '#e83a2a'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    S.hintPath.forEach((p, i) => i ? ctx.lineTo(px(L, p.x), py(L, p.y)) : ctx.moveTo(px(L, p.x), py(L, p.y)));
    ctx.stroke(); ctx.setLineDash([]);
  }
  /* ghost replay */
  if (S.ghostOn && S.ghostRun && S.ghostRun.length) {
    const g = S.ghostRun[Math.min(S.moves, S.ghostRun.length - 1)];
    ctx.globalAlpha = 0.45; emoji('👻', g.x, g.y, 0.7); ctx.globalAlpha = 1;
  }
  /* wardens */
  const wIcons = { patrol: '👹', chaser: '👺', sentry: '🗿', stalker: '🦇' };
  for (const w of S.wardens) {
    if (!seen(w.x, w.y) && Math.hypot(w.x - S.player.x, w.y - S.player.y) > fogR + 1) continue;
    ring(L, w.x, w.y, '#e83a2a');
    emoji(wIcons[w.type], w.x, w.y, 0.72);
  }
  if (S.boss && S.boss.hp > 0) {
    ring(L, S.boss.x, S.boss.y, '#ff2a1a');
    emoji('👹', S.boss.x, S.boss.y, 1.05);
    ctx.fillStyle = '#170b06'; ctx.fillRect(px(L, S.boss.x) - 22, py(L, S.boss.y) - L.cell * 0.62, 44, 7);
    ctx.fillStyle = '#e83a2a'; ctx.fillRect(px(L, S.boss.x) - 21, py(L, S.boss.y) - L.cell * 0.62 + 1, 42 * S.boss.hp / 3, 5);
  }
  /* rival */
  ring(L, S.rival.x, S.rival.y, '#2fd8c8');
  emoji('🦊', S.rival.x, S.rival.y, 0.72);
  ctx.fillStyle = '#0e8f83'; ctx.font = `bold ${Math.max(9, L.cell * 0.3)}px Georgia`;
  ctx.textAlign = 'center'; ctx.fillText('SABLE', Math.max(30, Math.min(board.width - 30, px(L, S.rival.x))), py(L, S.rival.y) - L.cell * 0.55);
  /* exit beacon through fog */
  const ex = px(L, m.exit.x), ey = py(L, m.exit.y);
  const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, L.cell * 1.7);
  glow.addColorStop(0, 'rgba(255,200,80,.85)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, L.cell * 1.7, 0, 7); ctx.fill();
  emoji('🌅', m.exit.x, m.exit.y, 0.8);
  chip(L, m.exit.x, m.exit.y, 'EXIT · DAWN GATE', -0.72);
  chip(L, m.start.x, m.start.y, 'START', 0.72);
  /* player */
  ring(L, S.player.x, S.player.y, '#ffd98a');
  emoji('🧙', S.player.x, S.player.y, 0.8);
  const lg = ctx.createRadialGradient(px(L, S.player.x), py(L, S.player.y), 4,
    px(L, S.player.x), py(L, S.player.y), L.cell * fogR);
  lg.addColorStop(0, 'rgba(255,190,90,.20)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(px(L, S.player.x), py(L, S.player.y), L.cell * fogR, 0, 7); ctx.fill();
}
function ring(L, x, y, color) {
  bctx.strokeStyle = color; bctx.lineWidth = 2.5;
  bctx.beginPath(); bctx.arc(px(L, x), py(L, y), L.cell * 0.44, 0, 7); bctx.stroke();
}
function chip(L, x, y, text, dyCells) {
  const ctx = bctx;
  ctx.font = 'bold 10.5px Georgia';
  const w = ctx.measureText(text).width + 14;
  let cx = px(L, x) - w / 2, cy = py(L, y) + dyCells * L.cell - 9;
  cx = Math.max(4, Math.min(board.width - w - 4, cx));
  cy = Math.max(4, Math.min(board.height - 22, cy));
  ctx.fillStyle = 'rgba(23,11,6,.88)';
  ctx.beginPath(); ctx.roundRect(cx, cy, w, 18, 9); ctx.fill();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffd98a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx + w / 2, cy + 9.5);
}
function drawEditorEntities(L) {
  const e = S.editor, ctx = bctx;
  const emoji = (txt, x, y) => {
    ctx.font = `${Math.round(L.cell * 0.62)}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, px(L, x), py(L, y));
  };
  emoji('🚩', e.start.x, e.start.y); emoji('🌅', e.exit.x, e.exit.y);
  e.keys.forEach(k => emoji('🗝️', k.x, k.y));
  e.gates.forEach(g => emoji('🔒', g.x, g.y));
  chip(L, e.exit.x, e.exit.y, 'EXIT', -0.72);
  chip(L, e.start.x, e.start.y, 'START', 0.72);
}

function drawChart() {
  const m = S.maze, ctx = cctx;
  ctx.fillStyle = '#f6e3ba'; ctx.fillRect(0, 0, chart.width, chart.height);
  const cell = Math.min(chart.width / m.w, chart.height / m.h);
  const ox = (chart.width - cell * m.w) / 2, oy = (chart.height - cell * m.h) / 2;
  ctx.strokeStyle = 'rgba(122,58,8,.16)'; ctx.lineWidth = 1;
  for (let x = 0; x <= m.w; x++) { ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + m.h * cell); ctx.stroke(); }
  for (let y = 0; y <= m.h; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + m.w * cell, oy + y * cell); ctx.stroke(); }
  ctx.strokeStyle = '#4a2c10'; ctx.lineWidth = Math.max(1.4, cell * 0.16);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (!S.explored.has(M.idx(m.w, x, y))) continue;
    const c = m.cells[M.idx(m.w, x, y)], X = ox + x * cell, Y = oy + y * cell;
    ctx.beginPath();
    if (c.n) { ctx.moveTo(X, Y); ctx.lineTo(X + cell, Y); }
    if (c.w) { ctx.moveTo(X, Y); ctx.lineTo(X, Y + cell); }
    if (c.e) { ctx.moveTo(X + cell, Y); ctx.lineTo(X + cell, Y + cell); }
    if (c.s) { ctx.moveTo(X, Y + cell); ctx.lineTo(X + cell, Y + cell); }
    ctx.stroke();
  }
  /* rival trail on chart */
  ctx.strokeStyle = 'rgba(14,143,131,.75)'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 3]);
  ctx.beginPath();
  S.rival.trail.forEach((p, i) => {
    const X = ox + (p.x + 0.5) * cell, Y = oy + (p.y + 0.5) * cell;
    i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
  });
  ctx.stroke(); ctx.setLineDash([]);
  const dot = (p, color, r) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (p.x + 0.5) * cell, oy + (p.y + 0.5) * cell, r, 0, 7); ctx.fill();
  };
  dot(m.start, '#0e8f83', 3); dot(m.exit, '#e8930c', 4);
  dot(S.rival, '#2fd8c8', 3.4); dot(S.player, '#b33a1e', 3.8);
  ctx.fillStyle = '#7a3a08'; ctx.font = 'bold 9px Georgia'; ctx.textAlign = 'right';
  ctx.fillText('DAWN GATE', ox + m.w * cell, Math.max(9, oy - 2));
}

function drawPanels() {
  const m = S.maze;
  $('districtName').textContent = S.editor
    ? 'Level Editor · Custom District'
    : `District ${['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'][S.district]} · ${m.name}`;
  const objective = S.won ? 'The Dawn Gate is open · this district is charted'
    : S.boss && S.boss.hp > 0 && S.gatesOpen >= m.gates.length
      ? 'Fell the Gatekeeper, then reach the Dawn Gate'
      : S.gatesOpen >= m.gates.length ? 'Every seal is open · reach the Dawn Gate'
      : S.keysHeld > 0 ? `Unseal the next gate with your ember key · ${m.gates.length - S.gatesOpen} sealed gate to the Dawn Gate`
      : `Chart the ash · gate ${S.gatesOpen}/${m.gates.length} open · find the next ember key · ${m.gates.length - S.gatesOpen} sealed gate to the Dawn Gate`;
  $('objective').textContent = objective;
  $('hudTime').textContent = G.fmtTime(S.won && S.finalSeconds != null ? S.finalSeconds : S.seconds);
  $('hudMoves').textContent = S.moves;
  $('hudScore').textContent = G.score();
  $('chartPct').textContent = `${S.chartPct}% charted`;
  const you = G.raceProgress('you'), rival = S.rival.finished ? 100 : G.raceProgress('rival');
  $('raceYou').style.width = you + '%'; $('raceYouPct').textContent = you + '%';
  $('raceRival').style.width = rival + '%'; $('raceRivalPct').textContent = rival + '%';
  $('raceVerdict').textContent = S.rival.finished ? 'Sable finished first'
    : S.won ? 'you won the race'
    : you > rival + 4 ? 'you lead' : rival > you + 4 ? 'Sable leads' : 'neck and neck';
  $('parLabel').textContent = `par ${m.parMoves} moves · ${G.fmtTime(S.parSeconds())}`;
  const oilMax = 100 + 30 * (G.progress.upgrades.tank || 0);
  $('oilFill').style.width = Math.max(0, Math.min(100, 100 * S.oil / oilMax)) + '%';
  $('oilNum').textContent = Math.max(0, Math.round(S.oil));
  const keysHidden = m.keys.filter(k => !k.taken).length;
  $('statKeys').textContent = `🗝️ Keys ${S.keysHeld} held · ${keysHidden} hidden · Gates ${S.gatesOpen}/${m.gates.length} open`;
  $('statEmbers').textContent = `💎 Embers ${S.embersGot} / ${m.embers.length} (+100 each) · bank ${G.progress.bank}`;
  $('statHearts').textContent = `♥ Hearts ${S.hearts} / ${G.DIFFS[S.difficulty].hearts + (G.progress.upgrades.heart || 0)} · ${G.DIFFS[S.difficulty].label}` +
    (S.boss && S.boss.hp > 0 ? ` · Gatekeeper ${S.boss.hp} HP` : '');
  const parts = Object.entries(S.parts).map(([k, v]) => `${k} +${v}`).join(' · ');
  $('scoreBreakdown').textContent = `Score ${G.score()}${parts ? ' = ' + parts : ''}`;
  $('featsLine').textContent = `🏅 Feats ${G.progress.feats.length}/24 · ★ ${G.totalStars()}/36 stars`;
  $('message').textContent = S.message;
  const banner = $('eventBanner');
  if (S.event) {
    const left = Math.max(0, Math.ceil(S.event.until - S.seconds));
    const labels = {
      ashstorm: '🌪️ ASH STORM — LANTERN SHRINKS',
      emberrain: '💎 EMBER RAIN — BONUS EMBERS',
      frenzy: '👹 WARDEN FRENZY — RUN!',
    };
    banner.textContent = `${labels[S.event.type]} · ${left}s`;
    banner.classList.remove('hidden');
  } else if (S.wardens.some(w => Math.abs(w.x - S.player.x) + Math.abs(w.y - S.player.y) <= 2) && !S.won) {
    banner.textContent = '⚠ AN INK WARDEN HAS YOUR SCENT — RUN!';
    banner.classList.remove('hidden');
  } else banner.classList.add('hidden');
  const quests = G.questsFor(S.district);
  $('questList').innerHTML = quests.map(q => {
    const done = G.progress.quests.includes(`${S.district}:${q.id}`);
    return `<li class="${done ? 'done' : ''}">${done ? '☑' : '☐'} ${q.name} <span class="reward">+${q.reward} bank</span></li>`;
  }).join('');
  $('questTotal').textContent = `${G.progress.quests.length}/36 done`;
}

board.addEventListener('click', ev => {
  const rect = board.getBoundingClientRect();
  const mx = (ev.clientX - rect.left) * board.width / rect.width;
  const my = (ev.clientY - rect.top) * board.height / rect.height;
  const L = layout();
  const cx = Math.floor((mx - L.ox) / L.cell), cy = Math.floor((my - L.oy) / L.cell);
  if (S.editor) { editorClick(cx, cy, mx, my, L); return; }
  const dx = cx - S.player.x, dy = cy - S.player.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) G.tryStep(dx, dy);
  else {
    S.message = 'No auto-pathfind — step cell by cell, or click a neighbouring cell.';
    draw();
  }
});
function editorClick(cx, cy, mx, my, L) {
  const e = S.editor;
  if (!M.inBounds(e.w, e.h, cx, cy)) return;
  if (e.tool === 'start') e.start = { x: cx, y: cy };
  else if (e.tool === 'exit') e.exit = { x: cx, y: cy };
  else if (e.tool === 'key') {
    const i = e.keys.findIndex(k => k.x === cx && k.y === cy);
    i >= 0 ? e.keys.splice(i, 1) : e.keys.push({ x: cx, y: cy });
  } else if (e.tool === 'gate') {
    const i = e.gates.findIndex(g => g.x === cx && g.y === cy);
    i >= 0 ? e.gates.splice(i, 1) : e.gates.push({ x: cx, y: cy });
  } else {
    const fx = (mx - L.ox) / L.cell - cx, fy = (my - L.oy) / L.cell - cy;
    const edges = [
      { d: fy, wall: 'n', opp: 's', dx: 0, dy: -1 },
      { d: 1 - fy, wall: 's', opp: 'n', dx: 0, dy: 1 },
      { d: fx, wall: 'w', opp: 'e', dx: -1, dy: 0 },
      { d: 1 - fx, wall: 'e', opp: 'w', dx: 1, dy: 0 },
    ].sort((a, b) => a.d - b.d)[0];
    const cell = e.cells[M.idx(e.w, cx, cy)];
    cell[edges.wall] = !cell[edges.wall];
    const nx = cx + edges.dx, ny = cy + edges.dy;
    if (M.inBounds(e.w, e.h, nx, ny)) e.cells[M.idx(e.w, nx, ny)][edges.opp] = cell[edges.wall];
  }
  draw();
}

function draw() { if (!S.maze) return; drawBoard(); drawChart(); drawPanels(); }
window.Render = { draw };
draw();
})();
