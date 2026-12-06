// Leadlight: the page. Layout, input, menus and the per-frame drawing.
import * as G from './game.js';
import { LIGHT, PANE, textures, archPath, drawPiece, drawWall, drawLamp, drawTarget, drawRose, drawBeams } from './art.js';
import { Sound } from './sound.js';

const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
const snd = new Sound();
const TAU = Math.PI * 2;
const ROMAN = (n) => { const t = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s; };

const WORDS = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const save = (() => { try { return JSON.parse(localStorage.getItem('leadlight-save')) || {}; } catch { return {}; } })();
if (!save.done) save.done = {};
const store = () => { if (DEMO) return; try { localStorage.setItem('leadlight-save', JSON.stringify(save)); } catch {} };

let lv = null, st = null, res = null, idx = 0;
let geo = null, time = 0, lastT = 0;
let won = false, winAt = 0, hintUntil = 0, hintedThis = false, sheetShown = false;
let press = null, drag = null, hover = null, cur = { x: 0, y: 0 }, grab = null, usingKeys = false;
const fx = [];                      // sparks
let satPrev = [];

// ------------------------------------------------------------------ levels

function firstOpen() { for (let i = 0; i < G.LEVELS; i++) if (!save.done[i]) return i; return G.LEVELS - 1; }

function loadLevel(i, quiet) {
  idx = i; lv = G.level(i); st = G.newState(lv);
  for (const p of st.pieces) { p.dx = p.x; p.dy = p.y; p.ang = angOf(p); }
  won = false; sheetShown = false; hintUntil = 0; hintedThis = false; press = drag = grab = null; fx.length = 0;
  cur = { x: 0, y: 0 };
  retrace(true);
  if (!DEMO) { save.cur = i; store(); }
  $('veil').hidden = true; $('veil').className = ''; $('note').style.visibility = '';
  setNote(true); updateHud(); layout();
}
const angOf = (p) => p.o === 0 ? -Math.PI / 4 : Math.PI / 4;

function retrace(first) {
  res = G.trace(lv, st.pieces);
  const sat = lv.fixed.map((f, i) => f.k === 'tgt' && res.got[i] === f.c);
  if (!first && geo) {
    sat.forEach((on, i) => {
      if (on && !satPrev[i]) { const f = lv.fixed[i]; burst(f.x + .5, f.y + .5, LIGHT[f.c], 22); snd.lit(f.c); }
    });
  }
  satPrev = sat;
  if (!first) setNote(false);
  if (!won && !DEMO && G.solved(lv, res)) mended();
}

function mended() {
  won = true; winAt = time; snd.win();
  const prev = save.done[idx];
  save.done[idx] = { clean: !!(prev && prev.clean) || !hintedThis };
  store();
  for (const f of lv.fixed) if (f.k === 'tgt') burst(f.x + .5, f.y + .5, LIGHT[f.c], 30);
  setNote(false);
  setTimeout(() => { if (won && idx === lv.index) showSheet(); }, 1500);
}

function burst(cx, cy, col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = .6 + Math.random() * 2.4;
    fx.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - .4, life: 1, d: .7 + Math.random() * .8, col, r: .03 + Math.random() * .05 });
  }
}

// ------------------------------------------------------------------ the chrome

function setNote(pop) {
  const n = $('note');
  const nT = G.targetCount(lv), lit = G.satisfied(lv, res);
  const k = `Window ${ROMAN(idx + 1)} · ${G.nameOf(idx)}`;
  let body;
  if (won) body = idx === G.LEVELS - 1 ? 'The Rose Window is whole.' : 'Mended. Look how it glows.';
  else if (lv.lesson) body = lv.say[0];
  else body = `${WORDS[lit]} of ${WORDS[nT].toLowerCase()} roundels ${lit === 1 ? 'is' : 'are'} lit` + (lit === nT ? '' : '. Tap glass to turn it, drag it to move it.');
  n.innerHTML = `<span class="k">${k}</span>${body}`;
  n.hidden = DEMO && false;
  if (pop) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  if (geo && pop) layout();
}
function updateHud() {
  $('hud').hidden = false;
  $('sub').textContent = `${G.BAY_NAMES[G.bayOf(idx)]}`;
  const b = $('hintN'); b.hidden = true;
  $('bSound').classList.toggle('on', !snd.on);
}
let toastT = 0;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  t.style.top = (geo ? Math.max(62, geo.by - geo.cap - geo.f - 40) : 70) + 'px';
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1800);
}

function colourOf(i) { const c = [1, 2, 4, 3, 6, 5][i % 6], p = PANE[c]; return { a: p[0], b: p[1], glow: LIGHT[c] + '88' }; }
function showMenu() {
  const v = $('veil'); v.hidden = false; v.className = ''; $('note').style.visibility = ''; sheetShown = false;
  const next = firstOpen();
  let h = `<div class="card"><h1>Leadlight</h1><p class="sub">Mend the windows by steering the light.</p>
    <div class="how"><span><b>Tap</b> glass to turn it</span><span><b>Drag</b> it to move it</span><span>Beams <b>add up</b></span></div>
    <div class="row"><button class="btn" data-go="${next}">${Object.keys(save.done).length ? 'Continue' : 'Begin'}</button></div>`;
  for (let b = 0; b < G.BAY_NAMES.length; b++) {
    h += `<div class="bay"><h3>${G.BAY_NAMES[b]}</h3><div class="lvs">`;
    const from = b === 0 ? 0 : 5 + (b - 1) * 5, to = b === 0 ? 5 : from + 5;
    for (let i = from; i < to; i++) {
      const d = save.done[i], c = colourOf(i);
      h += `<button class="lv${d ? ' done' : ''}${d && d.clean ? ' clean' : ''}${i === next ? ' next' : ''}" data-go="${i}" style="--a:${c.a};--b:${c.b};--glow:${c.glow}" aria-label="Window ${i + 1}, ${G.nameOf(i)}${d ? ', mended' : ''}">${ROMAN(i + 1)}</button>`;
    }
    h += '</div></div>';
  }
  h += `<p class="foot">A white diamond means mended without the lamp.</p></div>`;
  v.innerHTML = h; v.scrollTop = 0;
}
function showSheet() {
  sheetShown = true;
  const v = $('veil'); v.hidden = false; v.className = 'sheet'; $('note').style.visibility = 'hidden';
  const last = idx === G.LEVELS - 1, d = save.done[idx];
  v.innerHTML = `<div class="card"><h2>${last ? 'The Rose Window' : 'Mended'}</h2>
    <p class="sub">${last ? 'Every window is whole and the nave is full of colour.' : d && d.clean ? 'Without the lamp. A clean job.' : 'The light finds its way.'}</p>
    <div class="row">${last ? '' : `<button class="btn" data-go="${idx + 1}" id="bNext">Next window</button>`}<button class="btn alt" data-menu>Windows</button><button class="btn alt" data-go="${idx}">Again</button></div></div>`;
}
$('veil').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  snd.init();
  if (b.dataset.go !== undefined) { loadLevel(+b.dataset.go); snd.bell(660, .08); }
  else if (b.hasAttribute('data-menu')) showMenu();
});
$('bMenu').onclick = () => { snd.init(); if (!$('veil').hidden && !sheetShown) { if (won) showSheet(); else $('veil').hidden = true; } else showMenu(); };
$('bReset').onclick = () => { snd.init(); if (won) return; loadLevel(idx); toast('Back to the start'); };
$('bSound').onclick = () => { snd.init(); const on = snd.toggle(); $('bSound').classList.toggle('on', !on); toast(on ? 'Sound on' : 'Sound off'); };
$('bHint').onclick = askHint;
function askHint() {
  snd.init();
  if (won) return;
  const h = G.hint(st);
  if (!h) { toast('Nothing left to place'); return; }
  hintUntil = time + 8;
  if (!lv.lesson && !hintedThis) { hintedThis = true; }
  snd.bell(1047, .07);
}

// ------------------------------------------------------------------ layout

function layout() {
  const vw = innerWidth, vh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  if (!lv) return;
  const note = $('note');
  const side = vh < 560 && vw > vh * 1.5;
  note.classList.toggle('side', side);
  const top = 58, bottom = (note.hidden || side ? 8 : note.offsetHeight + 18);
  const aw = vw - 16, ah = vh - top - bottom;
  const s = Math.max(24, Math.min(aw / (lv.w + .7), ah / (lv.h + .7 + 1.3), 96));
  const f = s * .3, cap = s * 1.3;
  const bw = lv.w * s, bh = lv.h * s, bx = (vw - bw) / 2;
  const total = bh + 2 * f + cap;
  const by = top + Math.max(0, (ah - total) / 2) + f + cap;
  geo = { vw, vh, dpr, s, f, cap, bw, bh, bx, by };
}
addEventListener('resize', layout);
addEventListener('orientationchange', () => setTimeout(layout, 120));

const cellAt = (px, py) => {
  const x = Math.floor((px - geo.bx) / geo.s), y = Math.floor((py - geo.by) / geo.s);
  return x >= 0 && y >= 0 && x < lv.w && y < lv.h ? { x, y } : null;
};
const pieceAt = (x, y) => st.pieces.find(p => p.x === x && p.y === y);

// ------------------------------------------------------------------ input

function overlayOpen() { return !$('veil').hidden && !sheetShown; }
function pt(e) { return { x: e.clientX, y: e.clientY }; }

cv.addEventListener('pointerdown', (e) => {
  snd.init(); usingKeys = false;
  if (!lv || overlayOpen() || won) return;
  const p0 = pt(e), c = cellAt(p0.x, p0.y);
  cv.setPointerCapture(e.pointerId);
  press = { x0: p0.x, y0: p0.y, c, p: c ? pieceAt(c.x, c.y) : null, touch: e.pointerType === 'touch', moved: false };
  if (press.p) { cur = { x: c.x, y: c.y }; }
});
cv.addEventListener('pointermove', (e) => {
  const p0 = pt(e);
  hover = lv && geo ? cellAt(p0.x, p0.y) : null;
  if (!press) { if (e.pointerType === 'mouse') cv.style.cursor = hover && pieceAt(hover.x, hover.y) ? 'grab' : 'default'; return; }
  const dist = Math.hypot(p0.x - press.x0, p0.y - press.y0);
  if (!drag && press.p && dist > 9) {
    if (press.p.lock) { if (!press.nag) { press.nag = true; nope(press.p); } }
    else { drag = { p: press.p, x: p0.x, y: p0.y, off: press.touch ? -geo.s * .6 : 0, k: 0 }; snd.lift(); cv.style.cursor = 'grabbing'; }
  }
  if (dist > 9) press.moved = true;
  if (drag) { drag.x = p0.x; drag.y = p0.y; }
});
function endPress(e, cancel) {
  if (!press) return;
  const pr = press; press = null;
  cv.style.cursor = 'default';
  if (drag) {
    const d = drag; drag = null;
    if (cancel) return;
    const c = cellAt(d.x, d.y + d.off * d.k);
    if (c && G.moveTo(st, d.p, c.x, c.y)) { snd.drop(); retrace(); }
    else if (c && !(c.x === d.p.x && c.y === d.p.y)) { snd.nope(); }
    return;
  }
  if (cancel || pr.moved || !pr.p) return;
  tap(pr.p);
}
cv.addEventListener('pointerup', (e) => endPress(e, false));
cv.addEventListener('pointercancel', (e) => endPress(e, true));

function nope(p) {
  p.shake = time; snd.nope();
  toast(p.k === 'filter' ? 'Leaded in place' : 'Leaded in place, but it will turn');
}
function tap(p) {
  if (G.canFlip(p)) { G.flip(st, p); snd.flip(); retrace(); }
  else { p.shake = time; snd.bell(1568, .05); if (p.lock) toast('Leaded in place'); else toast('Coloured glass has no front or back. Drag it.'); }
}

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  snd.init();
  const k = e.key;
  if (k === 'Escape' || k === 'm' || k === 'M') { $('bMenu').click(); e.preventDefault(); return; }
  if (!lv) return;
  if (overlayOpen()) return;
  if (sheetShown && (k === 'Enter' || k === 'n' || k === 'N')) { const b = $('bNext'); if (b) { b.click(); e.preventDefault(); } return; }
  usingKeys = true;
  if (k === 'h' || k === 'H') { askHint(); return; }
  if (k === 'r' || k === 'R') { $('bReset').click(); return; }
  if (won) return;
  const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[k];
  if (dir) {
    e.preventDefault();
    const nx = Math.max(0, Math.min(lv.w - 1, cur.x + dir[0])), ny = Math.max(0, Math.min(lv.h - 1, cur.y + dir[1]));
    if (grab) { if (G.moveTo(st, grab, nx, ny)) { snd.drop(); retrace(); cur = { x: nx, y: ny }; } else snd.nope(); }
    else cur = { x: nx, y: ny };
    return;
  }
  if (k === ' ') { e.preventDefault(); const p = pieceAt(cur.x, cur.y); if (p) tap(p); return; }
  if (k === 'Enter' || k === 'g' || k === 'G') {
    e.preventDefault();
    if (grab) { grab = null; snd.drop(); return; }
    const p = pieceAt(cur.x, cur.y);
    if (p && !p.lock) { grab = p; snd.lift(); } else if (p) nope(p);
  }
});

// ------------------------------------------------------------------ drawing

function frame(now) {
  const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now; time += dt;
  if (lv && geo) { animate(dt); draw(); }
  requestAnimationFrame(frame);
}
function animate(dt) {
  const k = 1 - Math.exp(-dt * 18);
  if (st) for (const p of st.pieces) {
    p.dx += (p.x - p.dx) * k; p.dy += (p.y - p.dy) * k; p.ang += (angOf(p) - p.ang) * (1 - Math.exp(-dt * 22));
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const q = fx[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 1.2 * dt; q.life -= dt / q.d;
    if (q.life <= 0) fx.splice(i, 1);
  }
  if (won && time - winAt < 2 && Math.random() < .35) { const f = lv.fixed.filter(x => x.k === 'tgt'); const t = f[Math.floor(Math.random() * f.length)]; if (t) burst(t.x + .5, t.y + .5, LIGHT[t.c], 3); }
}

function cellHue(x, y) { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; const r = n - Math.floor(n); return [222 + r * 28, 28 + r * 16, 10 + r * 5]; }

function draw() {
  const { vw, vh, dpr, s, f, cap, bw, bh, bx, by } = geo;
  const tx = textures(ctx);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the dark nave, with moonlight behind the window
  const bg = ctx.createRadialGradient(vw / 2, by - cap * .2, 10, vw / 2, by + bh * .3, Math.max(vw, vh) * .8);
  bg.addColorStop(0, '#1f2547'); bg.addColorStop(.5, '#0f1022'); bg.addColorStop(1, '#07060d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, vw, vh);
  // light spilling down onto the floor
  const lights = [];
  const total = G.targetCount(lv), lit = G.satisfied(lv, res);

  const pathOpening = () => { ctx.beginPath(); archPath(ctx, bx, by, bw, bh, cap); };
  ctx.save();
  pathOpening(); ctx.clip();
  ctx.fillStyle = '#0a0b17'; ctx.fillRect(bx - 4, by - cap - 4, bw + 8, bh + cap + 8);
  // cap glass, with the rose
  const tg = [];
  lv.fixed.forEach((q, i) => { if (q.k === 'tgt') tg.push({ c: q.c, on: res.got[i] === q.c }); });
  drawRose(ctx, bx + bw / 2, by - cap * .5, Math.min(cap * .38, bw * .22), tg, time, won);
  // cells
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    const [h, sa, l] = cellHue(x, y);
    const px = bx + x * s, py = by + y * s;
    const g = ctx.createLinearGradient(px, py, px + s, py + s);
    g.addColorStop(0, `hsl(${h},${sa}%,${l + 3}%)`); g.addColorStop(1, `hsl(${h + 10},${sa}%,${l - 2}%)`);
    ctx.fillStyle = g; ctx.fillRect(px, py, s, s);
    const m = res.lit[y * lv.w + x];
    if (m) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const col = LIGHT[m] || '#fff';
      const rg = ctx.createRadialGradient(px + s / 2, py + s / 2, 0, px + s / 2, py + s / 2, s * .75);
      rg.addColorStop(0, col + '66'); rg.addColorStop(1, col + '22');
      ctx.fillStyle = rg; ctx.fillRect(px, py, s, s); ctx.restore();
    }
  }
  ctx.globalAlpha = .9; ctx.fillStyle = tx.glass; ctx.fillRect(bx, by, bw, bh);
  ctx.globalAlpha = 1;
  // loose glass
  const drawn = st.pieces.filter(p => !(drag && drag.p === p));
  for (const p of drawn) {
    const sh = p.shake && time - p.shake < .35 ? Math.sin((time - p.shake) * 60) * s * .04 : 0;
    drawPiece(ctx, p, bx + (p.dx + .5) * s + sh, by + (p.dy + .5) * s, s, { ang: p.k === 'filter' ? null : p.ang });
  }
  drawBeams(ctx, res.segs, geo, time);
  // lead came
  ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.strokeStyle = '#0c0a10'; ctx.lineWidth = Math.max(2, s * .075);
  ctx.beginPath();
  for (let x = 0; x <= lv.w; x++) { ctx.moveTo(bx + x * s, by); ctx.lineTo(bx + x * s, by + bh); }
  for (let y = 0; y <= lv.h; y++) { ctx.moveTo(bx, by + y * s); ctx.lineTo(bx + bw, by + y * s); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,150,190,.22)'; ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= lv.w; x++) { ctx.moveTo(bx + x * s - s * .03, by); ctx.lineTo(bx + x * s - s * .03, by + bh); }
  for (let y = 0; y <= lv.h; y++) { ctx.moveTo(bx, by + y * s - s * .03); ctx.lineTo(bx + bw, by + y * s - s * .03); }
  ctx.stroke();
  // fixed things
  lv.fixed.forEach((q, i) => {
    const px = bx + q.x * s, py = by + q.y * s;
    if (q.k === 'wall') drawWall(ctx, px, py, s);
    else if (q.k === 'src') drawLamp(ctx, q, px, py, s, time);
    else drawTarget(ctx, q, res.got[i], px, py, s, time, res.got[i] === q.c);
  });
  ctx.restore();

  // the stone frame
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, vw, vh); archPath(ctx, bx, by, bw, bh, cap); ctx.clip('evenodd');
  ctx.beginPath(); archPath(ctx, bx, by, bw, bh, cap);
  ctx.lineJoin = 'miter'; ctx.miterLimit = 6;
  ctx.lineWidth = f * 2 + 2; ctx.strokeStyle = '#0c0a10'; ctx.stroke();
  ctx.lineWidth = f * 2 - 4; ctx.strokeStyle = tx.stone; ctx.stroke();
  ctx.lineWidth = f * 2 - 4; ctx.strokeStyle = 'rgba(8,6,16,.3)'; ctx.stroke();
  ctx.restore();
  ctx.beginPath(); archPath(ctx, bx, by, bw, bh, cap); ctx.lineWidth = 3; ctx.strokeStyle = '#0c0a10'; ctx.stroke();
  // coloured light thrown on the stone sill
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const row = by + bh + f;
  for (const q of res.segs) {
    // light that leaves through the bottom edge pools on the floor
    if (q.side === 2 && q.y === lv.h - 1) {
      const gx = bx + (q.x + .5) * s, rg = ctx.createRadialGradient(gx, row, 0, gx, row, s * 1.1);
      rg.addColorStop(0, (LIGHT[q.m] || '#fff') + '55'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(gx - s * 1.2, row - s * .2, s * 2.4, s * 1.6);
    }
  }
  ctx.restore();

  // coach marks
  const mark = !won && (lv.lesson || time < hintUntil) ? G.hint(st) : null;
  if (mark) drawMark(mark);

  // cursor and the piece in hand
  if (usingKeys && !won && $('veil').hidden) {
    const px = bx + cur.x * s, py = by + cur.y * s, pulse = .5 + Math.sin(time * 6) * .5;
    ctx.strokeStyle = grab ? '#fff' : '#d8b25e'; ctx.lineWidth = 3; ctx.setLineDash([s * .14, s * .1]);
    ctx.strokeRect(px + 2, py + 2, s - 4, s - 4); ctx.setLineDash([]);
  }
  if (drag) {
    drag.k = Math.min(1, drag.k + .12);
    const ex = drag.x, ey = drag.y + drag.off * drag.k;
    const c = cellAt(ex, ey);
    if (c) {
      const tgtP = pieceAt(c.x, c.y);
      const blocked = G.fixedGrid(lv)[c.y * lv.w + c.x] || (tgtP && tgtP !== drag.p && tgtP.lock);
      ctx.strokeStyle = blocked ? 'rgba(255,90,90,.9)' : 'rgba(255,230,160,.95)'; ctx.lineWidth = 3;
      ctx.strokeRect(bx + c.x * s + 2, by + c.y * s + 2, s - 4, s - 4);
    }
    drawPiece(ctx, drag.p, ex, ey, s * 1.08, { lift: 1.6, ang: drag.p.k === 'filter' ? null : drag.p.ang });
  }
  // sparks
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const q of fx) {
    ctx.globalAlpha = Math.max(0, q.life); ctx.fillStyle = q.col;
    ctx.beginPath(); ctx.arc(bx + q.x * s, by + q.y * s, q.r * s * (.4 + q.life), 0, TAU); ctx.fill();
  }
  ctx.restore();
  // a flash of the window when it is mended
  if (won && time - winAt < 1.4) {
    const k = 1 - (time - winAt) / 1.4;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * .4; ctx.fillStyle = '#fff2d2';
    ctx.beginPath(); archPath(ctx, bx, by, bw, bh, cap); ctx.fill(); ctx.restore();
  }
}

function drawMark(h) {
  const { s, bx, by } = geo;
  const sx = bx + (h.slot.x + .5) * s, sy = by + (h.slot.y + .5) * s;
  const px = bx + (h.piece.dx + .5) * s, py = by + (h.piece.dy + .5) * s;
  const pulse = .5 + Math.sin(time * 4.5) * .5;
  ctx.save();
  ctx.strokeStyle = '#ffe9a8'; ctx.fillStyle = '#ffe9a8'; ctx.lineWidth = 3;
  if (h.type === 'flip') {
    // a turning arrow round the piece
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 12;
    ctx.globalAlpha = .6 + pulse * .4;
    const r = s * .46, a0 = time * 2.2;
    ctx.beginPath(); ctx.arc(px, py, r, a0, a0 + Math.PI * 1.35); ctx.stroke();
    const ea = a0 + Math.PI * 1.35, ex = px + Math.cos(ea) * r, ey = py + Math.sin(ea) * r;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ea - 2.2) * s * .16, ey + Math.sin(ea - 2.2) * s * .16); ctx.lineTo(ex + Math.cos(ea + .55 + Math.PI / 2) * s * .14, ey + Math.sin(ea + .55 + Math.PI / 2) * s * .14); ctx.closePath(); ctx.fill();
  } else {
    // a ghost where it belongs, and a finger carrying it there
    ctx.globalAlpha = .35 + pulse * .25;
    drawPiece(ctx, { k: h.piece.k, c: h.piece.c, o: h.slot.o, lock: false }, sx, sy, s, { alpha: 1 });
    ctx.globalAlpha = .9; ctx.setLineDash([s * .12, s * .1]); ctx.lineDashOffset = -time * 30;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx, sy); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeRect(sx - s * .44, sy - s * .44, s * .88, s * .88);
    const k = (time * .6) % 1.4, e = Math.min(1, k) , ease = e * e * (3 - 2 * e);
    ctx.globalAlpha = k > 1 ? Math.max(0, 1 - (k - 1) * 2.5) : 1;
    const fx0 = px + (sx - px) * ease, fy0 = py + (sy - py) * ease;
    ctx.fillStyle = 'rgba(255,240,200,.35)'; ctx.beginPath(); ctx.arc(fx0, fy0, s * .26, 0, TAU); ctx.fill();
    ctx.lineWidth = 2.5; ctx.stroke(); ctx.beginPath(); ctx.arc(fx0, fy0, s * .26, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ start

window.__ll = { G, get st() { return st; }, get lv() { return lv; }, get geo() { return geo; }, get won() { return won; }, load: loadLevel, save, hintBtn: askHint };

function start() {
  const want = qs.has('level') ? Math.max(0, Math.min(G.LEVELS - 1, +qs.get('level') - 1)) : null;
  if (DEMO) {
    loadLevel(want !== null ? want : 19);
    st.pieces = lv.solution.map(p => ({ ...p, dx: p.x, dy: p.y, ang: angOf(p) }));
    retrace(true); setNote(false); layout();
  } else if (want !== null) loadLevel(want);
  else { loadLevel(Math.min(save.cur ?? firstOpen(), G.LEVELS - 1), true); showMenu(); }
  requestAnimationFrame(frame);
  window.toyboxReady?.();
}
const waitFonts = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('22px "Pirata One"'), document.fonts.load('17px "IM Fell English"')]), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
waitFonts.then(start, start);
