// Sampler: drawing, input, cards and Ada's lesson.
import { N, HOOPS, THREADS, COLOURS, textCells, inHoop } from './charts.js';
import { Game, Bot, OUT, BARE, STITCHED, THREAD, DIRS } from './game.js';
import * as snd from './sound.js';

const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo'), DEBUG = qs.has('debug');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = id => document.getElementById(id);
const hud = $('hud'), coach = $('coach'), shade = $('shade'), card = $('card');
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------------------------------------------------------------- save
let save = { lesson: false, knots: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem('sampler-save') || '{}')); } catch {}
function store() { try { localStorage.setItem('sampler-save', JSON.stringify(save)); } catch {} }
const unlocked = i => i === 0 || save.lesson && (i === 1 || save.knots[i - 1] != null);

// ---------------------------------------------------------------- state
let g = null, bot = null, mode = 'title';   // title | play | lesson | demo
let paused = true, hold = false;
let lesson = null;                          // {step, moved, flashT, note}
let pending = [];                           // freshly stitched cells waiting to pop in
let fx = [];                                // fluff, snipped thread
let unravel = null;                         // {trail, t}
let shake = 0, wonT = -1;
let W = 0, H = 0, dpr = 1, L = null;        // layout

// ---------------------------------------------------------------- sprites
const shadeHex = (hex, k) => {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = n >> 8 & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(r)},${f(gg)},${f(b)})`;
};
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// One cross stitch in a colour: the under-leg, then the top leg with a sheen and a twist in the floss.
function drawX(c, x, y, s, col, j = 0) {
  const a = s * .15, b = s * .85;
  const jj = (k) => (Math.sin(k * 12.9898 + j * 78.233) * 43758.5453 % 1) * s * .035;
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(40,20,8,.28)'; c.lineWidth = s * .34;
  c.beginPath(); c.moveTo(x + a, y + b + s * .05); c.lineTo(x + b, y + a + s * .05); c.stroke();
  c.beginPath(); c.moveTo(x + a, y + a + s * .05); c.lineTo(x + b, y + b + s * .05); c.stroke();
  c.strokeStyle = shadeHex(col, -.2); c.lineWidth = s * .3;
  c.beginPath(); c.moveTo(x + a + jj(1), y + b); c.lineTo(x + b, y + a + jj(2)); c.stroke();
  c.strokeStyle = col; c.lineWidth = s * .3;
  c.beginPath(); c.moveTo(x + a, y + a + jj(3)); c.lineTo(x + b + jj(4), y + b); c.stroke();
  if (s >= 7) {
    c.strokeStyle = shadeHex(col, .32); c.lineWidth = Math.max(.6, s * .07);
    c.beginPath(); c.moveTo(x + a + s * .05, y + a - s * .03); c.lineTo(x + b - s * .1, y + b - s * .18); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = Math.max(.5, s * .04);
    for (let k = .3; k < .8; k += .16) {
      const px = x + s * k, py = y + s * k;
      c.beginPath(); c.moveTo(px - s * .07, py + s * .07); c.lineTo(px + s * .02, py - s * .1); c.stroke();
    }
  }
}
const spriteCache = new Map();
function xSprite(col, s, v) {
  const key = col + s + ':' + v;
  let c = spriteCache.get(key);
  if (!c) { c = mk(s, s); drawX(c.getContext('2d'), 0, 0, s, col, v); spriteCache.set(key, c); }
  return c;
}
// an aida square: a raised block of weave with holes at the corners
function drawAida(c, x, y, s, base = '#ede4cb') {
  c.fillStyle = base; c.fillRect(x, y, s, s);
  c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + s * .18, y + s * .18, s * .64, s * .64);
  c.fillStyle = 'rgba(120,96,60,.13)'; c.fillRect(x + s * .18, y + s * .45, s * .64, s * .1); c.fillRect(x + s * .45, y + s * .18, s * .1, s * .64);
  c.fillStyle = 'rgba(92,70,40,.38)'; const h = Math.max(1, s * .16); c.fillRect(x - h / 2, y - h / 2, h, h);
}

// Text set in cross stitch, for headings.
function stitchedText(str, { col = THREADS.R, cell = 7, under = null } = {}) {
  const t = textCells(str), pad = 1;
  const c = mk((t.w + pad * 2) * cell * dpr, (7 + pad * 2) * cell * dpr);
  const x = c.getContext('2d'), s = cell * dpr;
  if (under) for (let yy = 0; yy < 9; yy++) for (let xx = 0; xx < t.w + 2; xx++) drawAida(x, xx * s, yy * s, s, under);
  t.cells.forEach((p, i) => drawX(x, (p.x + pad) * s, (p.y + pad) * s, s, col, i));
  c.style.width = c.width / dpr + 'px'; c.style.height = c.height / dpr + 'px';
  return c;
}

// CSS textures: an aida tile and a stitched tile, used by every panel and bar.
function cssTextures() {
  const s = 10, a = mk(s * 2, s * 2), ax = a.getContext('2d');
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) drawAida(ax, i * s, j * s, s, '#efe6cf');
  const x = mk(12, 12), xx = x.getContext('2d'); drawX(xx, 0, 0, 12, '#c0353c', 1);
  const r = document.documentElement.style;
  r.setProperty('--aida', `url(${a.toDataURL()})`); r.setProperty('--aida-size', '20px');
  r.setProperty('--xfill', `url(${x.toDataURL()})`);
}

// ---------------------------------------------------------------- layout and the fixed layers
let base = null, stitches = null, ring = null;
function layout() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const top = 60;
  const portrait = H > W * 1.15;
  const side = !portrait && mode === 'lesson' && W >= 760;   // Ada's note gets a column on the left
  let D = Math.min(W - 12 - (side ? 320 : 0), H - top - 10);
  if (portrait) D = Math.min(W - 10, H - top - 150);
  const ringW = Math.max(9, D * .045);
  let cs = Math.floor(((D / 2 - ringW) * 2 / N) * dpr) / dpr;
  cs = Math.max(5, cs);
  const R = cs * N / 2;
  const cx = side ? Math.max(W / 2, 316 + R + ringW * 1.6) : W / 2, cy = portrait ? top + R + ringW + 6 : top + (H - top) / 2;
  L = { cs, R, cx, cy, ringW, ox: cx - R, oy: cy - R, portrait, side };
  coach.classList.toggle('side', side);
  coach.style.top = portrait ? Math.round(cy + R + ringW * 2.2 + 6) + 'px' : '';
  buildBase(); buildRing(); rebuildStitches();
}

function buildBase() {
  base = mk(W * dpr, H * dpr);
  const c = base.getContext('2d'); c.scale(dpr, dpr);
  // the worktable: dark walnut with grain
  const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#4a3324'); gr.addColorStop(1, '#2f2018');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  c.globalAlpha = .18;
  for (let i = 0; i < 70; i++) {
    const y = (i / 70) * H + Math.sin(i * 3.1) * 6;
    c.strokeStyle = i % 3 ? '#1d120b' : '#6b4a33'; c.lineWidth = 1 + (i % 4 === 0);
    c.beginPath(); c.moveTo(0, y);
    for (let x = 0; x <= W; x += 30) c.lineTo(x, y + Math.sin(x * .006 + i) * 5 + Math.sin(x * .02 + i * 2) * 1.5);
    c.stroke();
  }
  c.globalAlpha = 1;
  if (!g) return;
  const { cs, ox, oy, cx, cy, R, ringW } = L;
  // the cloth under the hoop: a square of aida, a little bigger than the hoop, with its own shadow
  const ext = Math.ceil((ringW * 1.6) / cs);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 18; c.shadowOffsetY = 6;
  c.fillStyle = '#e6dbbf'; c.fillRect(ox - ext * cs, oy - ext * cs, (N + ext * 2) * cs, (N + ext * 2) * cs);
  c.restore();
  for (let y = -ext; y < N + ext; y++) for (let x = -ext; x < N + ext; x++) drawAida(c, ox + x * cs, oy + y * cs, cs, inHoop(x, y) ? '#efe6cf' : '#e3d7b8');
  // outside the hoop the cloth is slack: shade it
  c.save(); c.beginPath(); c.rect(ox - ext * cs, oy - ext * cs, (N + ext * 2) * cs, (N + ext * 2) * cs); c.arc(cx, cy, R, 0, Math.PI * 2, true); c.clip('evenodd');
  c.fillStyle = 'rgba(70,46,20,.16)'; c.fillRect(0, 0, W, H); c.restore();
  // frayed edges
  c.strokeStyle = 'rgba(230,218,190,.7)'; c.lineWidth = 1;
  for (let i = 0; i < (N + ext * 2) * 3; i++) {
    const t = ox - ext * cs + i * cs / 3, e0 = oy - ext * cs, e1 = oy + (N + ext) * cs, l = 3 + (i * 7 % 5);
    c.beginPath(); c.moveTo(t, e0); c.lineTo(t + 1, e0 - l); c.moveTo(t, e1); c.lineTo(t - 1, e1 + l); c.stroke();
    const sx0 = ox - ext * cs, sx1 = ox + (N + ext) * cs, ty = oy - ext * cs + i * cs / 3;
    c.beginPath(); c.moveTo(sx0, ty); c.lineTo(sx0 - l, ty + 1); c.moveTo(sx1, ty); c.lineTo(sx1 + l, ty - 1); c.stroke();
  }
  // the printed pattern: thin blue crosses on every coloured cell, as on a stamped kit
  c.strokeStyle = 'rgba(64,98,172,.62)'; c.lineWidth = Math.max(1, cs * .08); c.lineCap = 'round';
  c.beginPath();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!inHoop(x, y) || !g.chart[y * N + x]) continue;
    const px = ox + x * cs, py = oy + y * cs, a = cs * .26, b = cs * .74;
    c.moveTo(px + a, py + a); c.lineTo(px + b, py + b); c.moveTo(px + b, py + a); c.lineTo(px + a, py + b);
  }
  c.stroke();
}

function buildRing() {
  ring = mk(W * dpr, H * dpr);
  if (!g) return;
  const c = ring.getContext('2d'); c.scale(dpr, dpr);
  const { cx, cy, R, ringW } = L;
  const r0 = R + ringW * .1, r1 = R + ringW;
  // shadow on the cloth
  c.save(); c.beginPath(); c.arc(cx, cy, r0, 0, Math.PI * 2); c.arc(cx, cy, r0 - ringW * .7, 0, Math.PI * 2, true);
  const sg = c.createRadialGradient(cx, cy, r0 - ringW * .7, cx, cy, r0); sg.addColorStop(0, 'rgba(60,40,20,0)'); sg.addColorStop(1, 'rgba(60,40,20,.28)');
  c.fillStyle = sg; c.fill('evenodd'); c.restore();
  // the wooden ring, beech with growth lines
  c.save();
  c.beginPath(); c.arc(cx, cy, r1, 0, Math.PI * 2); c.arc(cx, cy, r0, 0, Math.PI * 2, true);
  c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
  const wg = c.createRadialGradient(cx, cy - R * .2, r0, cx, cy, r1); wg.addColorStop(0, '#e0b57a'); wg.addColorStop(.5, '#c89458'); wg.addColorStop(1, '#a8743e');
  c.fillStyle = wg; c.fill('evenodd');
  c.restore();
  c.save(); c.beginPath(); c.arc(cx, cy, r1, 0, Math.PI * 2); c.arc(cx, cy, r0, 0, Math.PI * 2, true); c.clip('evenodd');
  c.strokeStyle = 'rgba(120,70,30,.35)'; c.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const a0 = i * 2.39, r = r0 + ringW * ((i * .37) % 1);
    c.beginPath(); c.arc(cx, cy, r, a0, a0 + .6 + (i % 5) * .25); c.stroke();
  }
  c.strokeStyle = 'rgba(255,240,210,.55)'; c.lineWidth = 1.5;
  c.beginPath(); c.arc(cx, cy, r1 - 1.5, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  c.restore();
  // the brass screw at the top
  // the clamp at the top: two wooden lugs and a brass screw through them
  const bx = cx, by = cy - r1 + ringW * .15, u = ringW;
  for (const s of [-1, 1]) {
    const lg = c.createLinearGradient(0, by - u * .7, 0, by + u * .3); lg.addColorStop(0, '#e0b57a'); lg.addColorStop(1, '#a8743e');
    c.fillStyle = lg; c.strokeStyle = 'rgba(90,50,20,.6)'; c.lineWidth = 1;
    c.beginPath(); c.roundRect(bx + s * u * .12 - (s < 0 ? u * .42 : 0), by - u * .75, u * .42, u * .95, u * .12); c.fill(); c.stroke();
  }
  const bg = c.createLinearGradient(0, by - u * .55, 0, by - u * .15); bg.addColorStop(0, '#f0d58a'); bg.addColorStop(.5, '#c9a04a'); bg.addColorStop(1, '#8a6a26');
  c.fillStyle = bg; c.fillRect(bx - u * .85, by - u * .5, u * 1.7, u * .3);
  c.fillStyle = '#b48a3a'; c.beginPath(); c.roundRect(bx + u * .7, by - u * .68, u * .4, u * .66, u * .08); c.fill();
  c.strokeStyle = 'rgba(80,55,15,.7)';
  for (let k = 0; k < 4; k++) { const xx = bx + u * .74 + k * u * .1; c.beginPath(); c.moveTo(xx, by - u * .64); c.lineTo(xx, by - u * .06); c.stroke(); }
  c.fillStyle = '#c9a04a'; c.beginPath(); c.arc(bx - u * .9, by - u * .35, u * .2, 0, Math.PI * 2); c.fill();
}

function cellColour(i) {
  const k = g.chart[i];
  return k ? THREADS[COLOURS[k]] : g.hoop.ground;
}
function rebuildStitches() {
  stitches = mk(W * dpr, H * dpr);
  if (!g) return;
  const c = stitches.getContext('2d');
  const pend = new Set(pending.map(p => p.y * N + p.x));
  for (let i = 0; i < N * N; i++) if (g.cells[i] === STITCHED && !pend.has(i)) putStitch(c, i % N, i / N | 0);
}
function putStitch(c, x, y) {
  const s = Math.round(L.cs * dpr);
  c.drawImage(xSprite(cellColour(y * N + x), s, (x * 7 + y * 13) % 3), Math.round((L.ox + x * L.cs) * dpr), Math.round((L.oy + y * L.cs) * dpr));
}

// ---------------------------------------------------------------- the live frame
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  if (!hold) update(dt);
  draw(now / 1000);
  requestAnimationFrame(frame);
}
function update(dt) {
  if (!g) return;
  const running = mode === 'demo' || !paused;
  if (mode === 'demo' && bot) bot.think(dt);
  if (running) {
    g.tick(dt);
    handle(g.events);
    if (lesson) lessonTick(dt);
  }
  // pop in fresh stitches
  const t = performance.now() / 1000;
  if (pending.length) {
    const c = stitches.getContext('2d');
    pending = pending.filter(p => { if (t >= p.at + .18) { putStitch(c, p.x, p.y); return false; } return true; });
  }
  fx = fx.filter(f => (f.t += dt) < f.life);
  if (unravel) { unravel.t += dt; if (unravel.t > 1.1) unravel = null; }
  shake = Math.max(0, shake - dt * 3);
  if (wonT >= 0) { wonT += dt; if (wonT > 1.5 && mode !== 'demo') { wonT = -1; showWon(); } }
}

function handle(events) {
  for (const e of events) {
    if (e.type === 'step') snd.step();
    else if (e.type === 'capture') {
      const t = performance.now() / 1000;
      for (const p of e.cells) pending.push({ x: p.x, y: p.y, at: t + Math.min(p.d * .025, .9) });
      snd.capture(e.n); updateHud();
      if (e.n > 60) bigWord(e.n);
    } else if (e.type === 'snip') {
      snd.snip(); shake = 1;
      unravel = { trail: e.trail, t: 0, leave: g.needle.leave };
      for (let i = 0; i < 14; i++) fx.push({ x: e.x, y: e.y, vx: (Math.random() - .5) * 5, vy: (Math.random() - .7) * 5, t: 0, life: .9, rot: Math.random() * 6 });
      updateHud();
      if (lesson) lessonSnip(e);
    } else if (e.type === 'bump') { if (Math.random() < .3) snd.bump(); }
    else if (e.type === 'won') { wonT = 0; snd.tune(); finishReveal(); }
    else if (e.type === 'lost') {
      if (mode === 'play') { snd.sad(); const lost = g; setTimeout(() => { if (g === lost && mode === 'play') showLost(); }, 900); }
    }
  }
}
function bigWord(n) { fx.push({ word: n > 200 ? 'Splendid!' : n > 120 ? 'Well sewn!' : 'Neat!', x: g.needle.x + .5, y: g.needle.y - 1, t: 0, life: 1.4 }); }

// a finished hoop: the rest of the cloth sews itself in
function finishReveal() {
  const t = performance.now() / 1000;
  const c = { x: g.needle.x, y: g.needle.y };
  for (let i = 0; i < N * N; i++) {
    if (g.cells[i] !== BARE && g.cells[i] !== THREAD) continue;
    g.cells[i] = STITCHED;
    const x = i % N, y = i / N | 0;
    pending.push({ x, y, at: t + .3 + Math.hypot(x - c.x, y - c.y) * .03 });
  }
}

function draw(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!base) return;
  const sx = shake ? (Math.random() - .5) * shake * 6 * dpr : 0, sy = shake ? (Math.random() - .5) * shake * 6 * dpr : 0;
  ctx.drawImage(base, sx, sy);
  if (!g) return;
  ctx.drawImage(stitches, sx, sy);
  ctx.setTransform(dpr, 0, 0, dpr, sx, sy);
  const { cs, ox, oy } = L;
  // fresh stitches popping in
  const t = performance.now() / 1000;
  for (const p of pending) {
    const k = (t - p.at) / .18; if (k < 0) continue;
    const s = cs * (.4 + .6 * Math.min(1, k)) * (1 + .25 * Math.sin(Math.min(1, k) * Math.PI));
    ctx.drawImage(xSprite(cellColour(p.y * N + p.x), Math.round(cs * dpr), 0), ox + (p.x + .5) * cs - s / 2, oy + (p.y + .5) * cs - s / 2, s, s);
  }
  if (lesson) drawGhost(time);
  drawThread(time);
  for (const b of g.bears) drawBear(b, time);
  drawNeedle(time);
  for (const m of g.moths) drawMoth(m, time);
  drawFx();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(ring, sx, sy);
}

const P = (x, y) => [L.ox + x * L.cs, L.oy + y * L.cs];
function threadColour() { return g.hoop.key === 'owl' ? THREADS.y : THREADS.R; }

// the loose running stitch from where the needle left the border
function drawThread(time) {
  const n = g.needle, cs = L.cs;
  let pts = null, fade = 1;
  if (g.state === 'snipped' && unravel) {
    const k = Math.min(1, unravel.t / .9);
    const tr = unravel.trail; const keep = Math.floor(tr.length * (1 - k));
    pts = tr.slice(0, keep).map(p => P(p.x + .5, p.y + .5));
    if (unravel.leave) pts.unshift(P(unravel.leave.x + .5, unravel.leave.y + .5));
    fade = 1 - k * .6;
  } else if (n.sewing && n.leave) {
    pts = [P(n.leave.x + .5, n.leave.y + .5), ...g.trail.map(p => P(p.x + .5, p.y + .5)), P(n.px + .5, n.py + .5)];
  }
  if (!pts || pts.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = fade;
  const path = () => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); };
  // the thread showing underneath, between stitches, faintly
  path(); ctx.strokeStyle = 'rgba(120,30,30,.18)'; ctx.lineWidth = cs * .14; ctx.stroke();
  // the stitches on top: dashes, each lying over a cell, with a shadow
  ctx.setLineDash([cs * .62, cs * .38]); ctx.lineDashOffset = -cs * .19;
  path(); ctx.strokeStyle = 'rgba(40,10,6,.35)'; ctx.lineWidth = cs * .3; ctx.translate(0, cs * .06); ctx.stroke(); ctx.translate(0, -cs * .06);
  path(); ctx.strokeStyle = threadColour(); ctx.lineWidth = cs * .26; ctx.stroke();
  path(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = cs * .07; ctx.translate(-cs * .03, -cs * .04); ctx.stroke();
  ctx.restore();
}

function drawNeedle(time) {
  const n = g.needle, cs = L.cs;
  if (g.state === 'snipped') return;
  if (n.safe > 0 && Math.floor(time * 10) % 2) return;
  const [x, y] = P(n.px + .5, n.py + .5);
  const f = n.moving && n.dir >= 0 ? n.dir : n.face;
  const ang = [0, Math.PI / 2, Math.PI, -Math.PI / 2][f] ?? -Math.PI / 2;
  const len = cs * 2.3, bob = n.sewing ? Math.sin(time * 26) * .5 + .5 : 0;
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang + (n.sewing ? .0 : -.5));
  // thread from the eye
  ctx.strokeStyle = threadColour(); ctx.lineWidth = cs * .16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-len * .7, 0); ctx.quadraticCurveTo(-len * 1.0, cs * .6, -len * 1.1, cs * (n.sewing ? .05 : .9)); ctx.stroke();
  // shadow
  ctx.fillStyle = 'rgba(30,15,5,.35)';
  ctx.beginPath(); ctx.moveTo(len * .45 + cs * .15, cs * .25); ctx.lineTo(-len * .75 + cs * .1, cs * .1 + cs * .25); ctx.lineTo(-len * .75 + cs * .1, -cs * .1 + cs * .25); ctx.closePath(); ctx.fill();
  // the steel: tapered, with a bright edge and an eye
  ctx.translate(-bob * cs * .2, -bob * cs * .1);
  const sg = ctx.createLinearGradient(0, -cs * .14, 0, cs * .14); sg.addColorStop(0, '#f4f6f8'); sg.addColorStop(.5, '#a9b2bb'); sg.addColorStop(1, '#5f6870');
  ctx.fillStyle = sg; ctx.strokeStyle = '#3b4248'; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.moveTo(len * .45, 0); ctx.lineTo(-len * .6, -cs * .13); ctx.quadraticCurveTo(-len * .8, 0, -len * .6, cs * .13); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.ellipse(-len * .58, 0, cs * .16, cs * .05, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMoth(m, time) {
  const cs = L.cs, [x, y] = P(m.x, m.y);
  const flap = Math.abs(Math.sin(m.flap)), sz = cs * .95;
  const ang = Math.atan2(m.vy, m.vx) + Math.PI / 2;
  ctx.save(); ctx.translate(x, y);
  // shadow on the cloth
  ctx.fillStyle = 'rgba(30,15,5,.2)'; ctx.beginPath(); ctx.ellipse(cs * .35, cs * .55, sz * .8, sz * .35, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(ang);
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side * (.35 + .65 * flap), 1);
    ctx.fillStyle = '#a49477'; ctx.strokeStyle = '#5d4f3a'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(0, -sz * .25); ctx.quadraticCurveTo(sz * 1.1, -sz * .9, sz * 1.05, -sz * .05); ctx.quadraticCurveTo(sz * .7, sz * .25, 0, sz * .1); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8b7b5f';
    ctx.beginPath(); ctx.moveTo(0, sz * .05); ctx.quadraticCurveTo(sz * .75, sz * .2, sz * .6, sz * .65); ctx.quadraticCurveTo(sz * .2, sz * .6, 0, sz * .35); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4b3f2e'; ctx.beginPath(); ctx.arc(sz * .55, -sz * .3, sz * .1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#5a4a36'; ctx.beginPath(); ctx.ellipse(0, sz * .1, sz * .13, sz * .48, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a4a36'; ctx.lineWidth = .9;
  ctx.beginPath(); ctx.moveTo(-sz * .05, -sz * .35); ctx.quadraticCurveTo(-sz * .3, -sz * .7, -sz * .45, -sz * .75); ctx.moveTo(sz * .05, -sz * .35); ctx.quadraticCurveTo(sz * .3, -sz * .7, sz * .45, -sz * .75); ctx.stroke();
  ctx.restore();
}

function drawBear(b, time) {
  const cs = L.cs, [x, y] = P(b.x, b.y);
  const ang = Math.atan2(b.vy, b.vx);
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const seg = 6, r = cs * .26;
  for (let i = seg - 1; i >= 0; i--) {
    const sx = (i - (seg - 1) / 2) * -r * 1.15, sy = Math.sin(b.wig - i * .9) * r * .35;
    const col = i === 0 ? '#2a1d14' : (i === 1 || i === seg - 1) ? '#2a1d14' : '#b8642a';
    ctx.fillStyle = 'rgba(30,15,5,.25)'; ctx.beginPath(); ctx.arc(sx + cs * .08, sy + cs * .12, r * 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = .9;
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * r * 1.45, sy + Math.sin(a) * r * 1.45); ctx.stroke(); }
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawFx() {
  const cs = L.cs;
  for (const f of fx) {
    const k = f.t / f.life;
    if (f.word) {
      const [x, y] = P(f.x, f.y - k * 2);
      ctx.save(); ctx.globalAlpha = 1 - k * k; ctx.font = `italic 700 ${Math.max(16, cs * 1.5)}px ${getComputedStyle(document.body).getPropertyValue('--body')}`;
      ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#efe6cf'; ctx.strokeText(f.word, x, y); ctx.fillStyle = THREADS.R; ctx.fillText(f.word, x, y); ctx.restore();
      continue;
    }
    const [x, y] = P(f.x + f.vx * f.t, f.y + f.vy * f.t + 4 * f.t * f.t);
    ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(x, y); ctx.rotate(f.rot + f.t * 4);
    ctx.strokeStyle = threadColour(); ctx.lineWidth = cs * .14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-cs * .3, 0); ctx.quadraticCurveTo(0, cs * .25, cs * .3, 0); ctx.stroke(); ctx.restore();
  }
}

// ---------------------------------------------------------------- the lesson's ghost hints
function drawGhost(time) {
  if (!lesson || lesson.step > 2) return;
  const n = g.needle;
  ctx.save();
  ctx.strokeStyle = 'rgba(64,98,172,.8)'; ctx.lineWidth = Math.max(2, L.cs * .18); ctx.setLineDash([L.cs * .5, L.cs * .4]); ctx.lineCap = 'round';
  ctx.lineDashOffset = -time * L.cs * 2;
  if (lesson.step === 1 && !n.sewing) {
    const [x0, y0] = P(n.x + .5, n.y + .5), [x1, y1] = P(n.x + .5, n.y - 6);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1 - L.cs * .6, y1 + L.cs * .6); ctx.lineTo(x1, y1); ctx.lineTo(x1 + L.cs * .6, y1 + L.cs * .6); ctx.stroke();
  }
  if (lesson.step === 2 && n.sewing && n.leave) {
    // suggest the turn back: across, then back down to the border
    const d = n.dir >= 0 ? n.dir : 3;
    const side = (d + 1) % 4, back = (d + 2) % 4;
    let x = n.x, y = n.y; const pts = [P(x + .5, y + .5)];
    for (let i = 0; i < 4; i++) { x += DIRS[side][0]; y += DIRS[side][1]; }
    pts.push(P(x + .5, y + .5));
    let k = 0; while (k++ < 30 && g.at(x, y) !== STITCHED && g.at(x, y) !== OUT) { x += DIRS[back][0]; y += DIRS[back][1]; }
    pts.push(P(x + .5, y + .5));
    ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- HUD
const needleSvg = gone => `<svg viewBox="0 0 14 30" class="${gone ? 'gone' : ''}"><path d="M7 29 L5.4 6 Q7 0 8.6 6 Z" fill="#d9dee3" stroke="#2a1c14" stroke-width=".8"/><ellipse cx="7" cy="6.5" rx=".8" ry="2.2" fill="#3a281d"/><path d="M7 4 Q12 1 11 9" fill="none" stroke="#c0353c" stroke-width="1.4" stroke-linecap="round"/></svg>`;
function updateHud() {
  if (!g) return;
  hud.querySelector('#hname b').textContent = g.hoop.name;
  hud.querySelector('#hname i').textContent = g.hoop.sub;
  const p = g.pct;
  $('pct').textContent = p + '%';
  $('bar').querySelector('i').style.width = Math.min(100, p / g.target * 100) + '%';
  $('bar').querySelector('b').style.left = 'calc(100% - 2px)';
  $('bar').title = `Stitch ${g.target}% of the bare cloth`;
  $('lives').innerHTML = lesson ? '' : [0, 1, 2].map(i => needleSvg(i >= g.lives)).join('');
}

// ---------------------------------------------------------------- cards
function openCard(html, cls = '') {
  card.className = 'card cloth ' + cls;
  card.innerHTML = html;
  shade.hidden = false; paused = true;
  card.scrollTop = 0; shade.scrollTop = 0;   // the card is reused: don't open a new one scrolled to where the last was left
  const btn = card.querySelector('button.main') || card.querySelector('button');
  if (btn && !TOUCH) btn.focus({ preventScroll: true });
}
function heading(txt, col = THREADS.R, cell = 7) {
  if (H < 500 && W > H) cell = Math.min(cell, 5.5);   // sideways phones: keep the card's height for its words
  const h = document.createElement('h2'); h.append(stitchedText(txt, { col, cell })); h.setAttribute('aria-label', txt); return h;
}
function closeCard() { shade.hidden = true; card.innerHTML = ''; }
function on(id, fn) { const b = card.querySelector('#' + id); if (b) b.onclick = () => { snd.unlock(); fn(); }; }

function showTitle() {
  mode = 'title'; hud.hidden = true; coach.hidden = true;
  g = new Game(1, { seed: 3 }); bot = new Bot(g, { seed: 3 });
  ff(30, true); layout(); mode = 'demo';
  openCard(`
    <p class="sub">a cross-stitch game of thread and moths</p>
    <ul class="how">
      <li>${TOUCH ? 'Swipe' : 'Use the arrow keys or drag'} to run your needle out from the hoop's stitched border.</li>
      <li>Come back to the border and the loop you sewed is stitched in, with every patch of cloth no moth can reach.</li>
      <li>Moths snip loose thread. Stitch three-quarters of each hoop.</li>
    </ul>
    <div class="row">
      ${save.lesson ? '<button id="go" class="cloth main">Workbasket</button><button id="les" class="cloth">First lesson again</button>'
        : '<button id="go" class="cloth main">Thread the needle</button>'}
    </div>`);
  card.prepend(heading('SAMPLER', THREADS.R, Math.min(9, (Math.min(W, 440) - 70) / 52)));
  on('go', () => save.lesson ? showBasket() : startLesson());
  on('les', startLesson);
}

function thumb(i, size = 132) {
  const c = mk(size * dpr, size * dpr), x = c.getContext('2d');
  const h = HOOPS[i], chart = h.chart(), s = size * dpr * .84 / N, o = size * dpr * .08;
  const done = save.knots[i] != null || (i === 0 && save.lesson), open = unlocked(i);
  x.fillStyle = '#efe6cf'; x.beginPath(); x.arc(size * dpr / 2, size * dpr / 2, s * N / 2, 0, Math.PI * 2); x.fill();
  for (let y = 0; y < N; y++) for (let xx = 0; xx < N; xx++) {
    if (!inHoop(xx, y)) continue;
    const k = chart[y * N + xx];
    if (done) { x.fillStyle = k ? THREADS[COLOURS[k]] : h.ground; x.fillRect(o + xx * s + s * .08, o + y * s + s * .08, s * .84, s * .84); }
    else if (k && open) { x.fillStyle = 'rgba(64,98,172,.5)'; x.fillRect(o + xx * s + s * .3, o + y * s + s * .3, s * .4, s * .4); }
  }
  x.lineWidth = size * dpr * .05; x.strokeStyle = '#c89458'; x.beginPath(); x.arc(size * dpr / 2, size * dpr / 2, s * N / 2 + x.lineWidth / 2, 0, Math.PI * 2); x.stroke();
  if (!open) { x.fillStyle = 'rgba(58,42,32,.55)'; x.font = `italic ${16 * dpr}px ${getComputedStyle(document.body).getPropertyValue('--body')}`; x.textAlign = 'center'; x.fillText('not yet', size * dpr / 2, size * dpr / 2 + 5 * dpr); }
  return c;
}
const knots = k => '●'.repeat(k) + '○'.repeat(3 - k);

function showBasket() {
  const wasDemo = mode === 'demo';
  mode = 'title'; hud.hidden = true; coach.hidden = true; lesson = null;
  if (!g || !wasDemo) { g = new Game(1, { seed: 5 }); bot = new Bot(g, { seed: 5 }); ff(25, true); layout(); }
  mode = 'demo';
  openCard(`<p class="sub">six hoops; each one opens the next</p><div class="basket"></div><div class="row"><button id="back" class="cloth">Back</button></div>`, 'wide');
  card.prepend(heading('WORKBASKET', THREADS.G, Math.min(6, (Math.min(W, 640) - 60) / 72)));
  const box = card.querySelector('.basket');
  HOOPS.forEach((h, i) => {
    const b = document.createElement('button'); b.className = 'hoopBtn';
    b.disabled = !unlocked(i);
    b.append(thumb(i));
    const k = save.knots[i];
    b.insertAdjacentHTML('beforeend', `<b>${h.name}</b><small>${k != null ? `<span class="knots" aria-label="${k} needles to spare">${knots(k)}</span>` : (unlocked(i) ? (i === 0 ? 'the lesson' : h.sub) : '')}</small>`);
    b.onclick = () => { snd.unlock(); i === 0 ? startLesson() : startHoop(i); };
    box.append(b);
  });
  on('back', showTitle);
  const first = [...box.querySelectorAll('button:not(:disabled)')].find((b, i) => save.knots[i] == null) || box.querySelector('button:not(:disabled)');
  if (first && !TOUCH) first.focus({ preventScroll: true });
}

function startHoop(i) {
  closeCard(); lesson = null; coach.hidden = true;
  g = new Game(i); bot = null; mode = 'play';
  pending = []; fx = []; unravel = null; wonT = -1;
  layout(); hud.hidden = false; updateHud(); paused = false;
  showHint();
}
function showHint() {
  if (!L.portrait) return;
  coach.hidden = false; coach.className = 'cloth blue hint' + (L.side ? ' side' : '');
  coach.innerHTML = `<p>${TOUCH ? '<em>Swipe</em> anywhere to steer. <em>Tap</em> to stop on the border.' : '<em>Arrow keys</em> or drag to steer. <em>Space</em> stops you on the border.'}</p>`;
}

function showWon() {
  const i = g.hoopIndex;
  const k = lesson ? 3 : g.lives;
  if (lesson) { save.lesson = true; lesson = null; coach.hidden = true; }
  else save.knots[i] = Math.max(save.knots[i] ?? 0, k);
  store();
  const next = i + 1 < HOOPS.length ? i + 1 : -1;
  const lines = i === 0 ? `<p>Ada ties off your thread. "There. Now you can sew a picture. Mind the moths; they get bolder."</p>`
    : `<p><span class="knots">${knots(k)}</span><br><span class="small">${k === 3 ? 'Not a single snip.' : k === 1 ? 'Down to your last needle.' : 'A needle to spare.'}</span></p>`;
  openCard(`<p class="sub">${g.hoop.name} is finished</p>${lines}
    <div class="row">${next > 0 ? '<button id="next" class="cloth main">Next hoop</button>' : ''}<button id="basket" class="cloth ${next < 0 ? 'main' : ''}">Workbasket</button></div>
    ${next < 0 ? '<p class="small">Every hoop is stitched. The sampler is done; frame it.</p>' : ''}`);
  card.prepend(heading(i === 0 ? 'WELL DONE' : 'FINISHED', THREADS.G, Math.min(7, (Math.min(W, 440) - 70) / 60)));
  const pic = thumb(i, 200); pic.className = 'reveal'; card.querySelector('.sub').after(pic);
  on('next', () => startHoop(next));
  on('basket', showBasket);
}
function showLost() {
  openCard(`<p class="sub">out of needles at ${g.pct}%</p><p>The moths have had the last of your thread. The cloth is unpicked for another go.</p>
    <div class="row"><button id="again" class="cloth main">Try again</button><button id="basket" class="cloth">Workbasket</button></div>`);
  card.prepend(heading('SNIPPED', THREADS.R, Math.min(7, (Math.min(W, 440) - 70) / 50)));
  const i = g.hoopIndex;
  on('again', () => startHoop(i));
  on('basket', showBasket);
}
function showMenu() {
  if (mode !== 'play' && mode !== 'lesson') return;
  if (!shade.hidden) return;
  if (g.state === 'won' || g.state === 'lost') return;   // its own card is on the way
  openCard(`<p class="sub">${g.hoop.name}, ${g.pct}% stitched</p>
    <div class="row" style="flex-direction:column;align-items:stretch;max-width:260px;margin-inline:auto">
      <button id="res" class="cloth main">Carry on</button>
      <button id="rst" class="cloth">Unpick and start over</button>
      <button id="basket" class="cloth">Workbasket</button>
      <button id="snd" class="cloth">${snd.isMuted() ? 'Sound: off' : 'Sound: on'}</button>
    </div>`);
  card.prepend(heading('PAUSED', THREADS.B, 6));
  on('res', () => { closeCard(); paused = false; });
  on('rst', () => { const i = g.hoopIndex; i === 0 ? startLesson() : startHoop(i); });
  on('basket', showBasket);
  on('snd', () => { snd.setMuted(!snd.isMuted()); card.querySelector('#snd').textContent = snd.isMuted() ? 'Sound: off' : 'Sound: on'; });
}

// ---------------------------------------------------------------- Ada's lesson
const ADA = `<svg class="who" viewBox="0 0 44 44"><circle cx="22" cy="22" r="21" fill="#e3d7b8" stroke="#4a6db0" stroke-width="1.5" stroke-dasharray="3 2"/><path d="M10 40 Q12 27 22 27 Q32 27 34 40" fill="#4a6db0"/><circle cx="22" cy="18" r="8" fill="#f2d4bb"/><path d="M13 17 Q14 7 22 8 Q30 7 31 17 Q28 12 22 12 Q16 12 13 17Z" fill="#cfcac2"/><circle cx="22" cy="8" r="3.4" fill="#cfcac2"/><circle cx="18.6" cy="18.5" r="2.4" fill="none" stroke="#3a2a20" stroke-width=".9"/><circle cx="25.4" cy="18.5" r="2.4" fill="none" stroke="#3a2a20" stroke-width=".9"/><path d="M21 18.5h2" stroke="#3a2a20" stroke-width=".9"/><path d="M19.5 23 Q22 24.5 24.5 23" stroke="#a8282f" stroke-width=".9" fill="none"/></svg>`;
const STEPS = [
  () => `<p>${TOUCH ? '<em>Swipe</em> anywhere' : 'Press the <em>arrow keys</em> (or drag)'} to run your needle along the stitched border.</p>`,
  () => `<p>Now ${TOUCH ? 'swipe' : 'head'} <em>in</em>, into the bare cloth. Your needle lays a running stitch behind it.</p>`,
  () => `<p><em>Turn</em>, and turn again, back to the border. Close the loop and the patch is stitched in.</p><p class="small">Don't cross your own thread.</p>`,
  () => `<p>A <em>moth</em>! It snips any loose thread it touches. Sew another patch while it's busy elsewhere.</p>`,
  () => `<p>Close a loop and every pocket of cloth the moth <em>can't reach</em> is stitched at once. Wall it into a corner.</p><p class="small">Stitch 60% to finish. ${TOUCH ? 'Tap' : 'Space'} stops you on the border.</p>`,
];
function startLesson() {
  closeCard();
  g = new Game(0, { seed: 11, lives: Infinity }); bot = null; mode = 'lesson';
  lesson = { step: 0, moved: 0, lastX: g.needle.x, lastY: g.needle.y, noteT: 0 };
  pending = []; fx = []; unravel = null; wonT = -1;
  layout(); hud.hidden = false; updateHud(); paused = false;
  setCoach();
}
function setCoach(html) {
  coach.hidden = false; coach.className = 'cloth blue' + (L.side ? ' side' : '');
  coach.innerHTML = ADA + `<span class="step">Lesson, ${Math.min(lesson.step + 1, STEPS.length)} of ${STEPS.length}</span>` + (html || STEPS[lesson.step]());
  coach.classList.remove('flash'); void coach.offsetWidth; coach.classList.add('flash');
}
function advance() { lesson.step++; lesson.noteT = 0; setCoach(); }
function lessonTick(dt) {
  const n = g.needle;
  if (lesson.noteT > 0) { lesson.noteT -= dt; if (lesson.noteT <= 0) setCoach(); }
  if (n.x !== lesson.lastX || n.y !== lesson.lastY) { lesson.moved++; lesson.lastX = n.x; lesson.lastY = n.y; }
  if (lesson.step === 0 && lesson.moved >= 4) advance();
  else if (lesson.step === 1 && n.sewing && g.trail.length >= 3) advance();
  else if (lesson.step === 1 && g.captures > 0) { lesson.step = 2; advance(); addLessonMoth(); }
  for (const e of g.events) if (e.type === 'capture') {
    if (lesson.step === 2) { advance(); addLessonMoth(); }
    else if (lesson.step === 3) advance();
  }
}
function addLessonMoth() {
  // put it on the far side of the cloth from the needle
  const m = g.addMoth(3.6);
  fx.push({ word: 'a moth!', x: m.x, y: m.y - 1, t: 0, life: 1.6 });
}
function lessonSnip(e) {
  lesson.noteT = 4;
  setCoach(e.why === 'tangle'
    ? `<p><em>Tangled!</em> You crossed your own thread. It unravels, and the needle goes back to where it left the border.</p>`
    : `<p><em>Snipped!</em> The loose thread unravels and the needle goes back to where it left the border. In a hoop proper, that costs a needle.</p>`);
}

// ---------------------------------------------------------------- input
const KEYS = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3, d: 0, s: 1, a: 2, w: 3, D: 0, S: 1, A: 2, W: 3 };
addEventListener('keydown', e => {
  if (!shade.hidden) {
    if (e.key === 'Escape') { const r = card.querySelector('#res,#back'); if (r) { e.preventDefault(); r.click(); } }
    if (e.key === 'Enter' || e.key === ' ') {
      const b = document.activeElement?.closest?.('#card button') || card.querySelector('button.main');
      if (b) { e.preventDefault(); b.click(); }
    }
    return;
  }
  if (mode !== 'play' && mode !== 'lesson') return;
  snd.unlock();
  if (e.key in KEYS) { e.preventDefault(); g.setDir(KEYS[e.key]); }
  else if (e.key === ' ') { e.preventDefault(); g.stop(); }
  else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); showMenu(); }
});
let ptr = null;
cv.addEventListener('pointerdown', e => {
  snd.unlock();
  if (mode !== 'play' && mode !== 'lesson' || paused) return;
  ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ax: e.clientX, ay: e.clientY, t: performance.now(), moved: 0, last: -1 };
  try { cv.setPointerCapture(e.pointerId); } catch {}
});
cv.addEventListener('pointermove', e => {
  if (!ptr || e.pointerId !== ptr.id || paused) return;
  const dx = e.clientX - ptr.ax, dy = e.clientY - ptr.ay, d = Math.hypot(dx, dy);
  ptr.moved = Math.max(ptr.moved, Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0));
  if (d < 14) return;
  const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
  if (dir !== ptr.last) { g.setDir(dir); ptr.last = dir; }
  ptr.ax = e.clientX; ptr.ay = e.clientY;
});
const end = e => {
  if (!ptr || e.pointerId !== ptr.id) return;
  if (ptr.moved < 10 && performance.now() - ptr.t < 350 && !paused) g.stop();
  ptr = null;
};
cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
$('menuBtn').onclick = () => { snd.unlock(); showMenu(); };
addEventListener('resize', () => { if (g) layout(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'play' || mode === 'lesson') && shade.hidden && g.state === 'play') showMenu(); });

// fast-forward the demo bot (the title screen sews away behind the card)
function ff(sec, quiet) {
  const dt = 1 / 30;
  for (let t = 0; t < sec; t += dt) {
    if (bot) bot.think(dt);
    g.tick(dt);
    if (g.state === 'lost' || g.state === 'won') break;
  }
  if (quiet) { pending = []; fx = []; unravel = null; }
}

// ---------------------------------------------------------------- start
cssTextures();
if (DEMO) {
  g = new Game(1, { seed: 21, lives: 99 }); bot = new Bot(g, { seed: 4 }); ff(38, true);
  mode = 'demo'; layout(); hud.hidden = false; updateHud(); paused = false;
  setInterval(updateHud, 500);
} else {
  showTitle();
  // the title's demo hoop keeps sewing; give it endless needles and restart it when it finishes
  setInterval(() => {
    if (mode !== 'demo' || !g) return;
    g.lives = 99;
    if (g.state === 'won' || g.state === 'lost') { const i = 1 + Math.floor(Math.random() * 3); g = new Game(i, { seed: Math.random() * 1e9, lives: 99 }); bot = new Bot(g, { seed: 9 }); pending = []; layout(); }
  }, 1000);
}
if (mode === 'demo') paused = false;
requestAnimationFrame(t => { last = t; frame(t); });
window.toyboxReady?.();

if (DEBUG) window.sp = {
  get g() { return g; }, get mode() { return mode; }, get lesson() { return lesson; }, get L() { return L; },
  set hold(v) { hold = v; },
  ff(sec) { const dt = 1 / 60; for (let t = 0; t < sec; t += dt) { if (bot) bot.think(dt); if (!paused) { g.tick(dt); handle(g.events); if (lesson) lessonTick(dt); } update(0); } },
  bot(on = true) { bot = on ? new Bot(g, { seed: 1 }) : null; },
  startHoop, startLesson, showBasket, showMenu, save,
};
