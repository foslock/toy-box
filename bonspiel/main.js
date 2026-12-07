// Bonspiel: the page. Layout, input, turns, the lesson, and drawing each frame.
import * as G from './game.js';
import * as A from './art.js';
import { Sound } from './sound.js';

const { T, HOUSE, R, HALF, HOG, BACK, END_Y } = G;
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo'), DEBUG = qs.has('debug');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
const snd = new Sound();
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ROMAN = (n) => { if (!n) return '—'; const t = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s; };
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const save = (() => { try { return JSON.parse(localStorage.getItem('bonspiel-save')) || {}; } catch { return {}; } })();
if (!save.beat) save.beat = {};
const store = () => { if (DEMO) return; try { localStorage.setItem('bonspiel-save', JSON.stringify(save)); } catch {} };
snd.setOn(!save.mute);

// ------------------------------------------------------------------ state

let mode = 'title';        // title | match | lesson | demo
let m = null, rival = null;
let phase = 'idle';        // aim | think | run | pause | card | idle
let plan = { aim: 0, w: T, spin: 1, ring: { x: 0, y: T } };
let pv = null, pvDirty = true;
let aiPlan = null, aiBroom = null, thinkT = 0;
let pauseT = 0, hurry = false;
let sweepPtr = null, sweepKey = false, spaceArmed = true, sweptAny = 0;
let dragging = null, wDrag = false, meantHit = false, cardBack = null;
let cam = { y: 0 };
let time = 0, lastT = 0, acc = 0;
let marks = [];            // broom scratches and hit flecks on the ice
let measure = null;        // the end's counting stones, drawn as strings to the tee
let L = null;              // the lesson
let geo = null, hold = false;
const rand = G.rng((Date.now() & 0xffff) + 1);

const sheet = () => m.sheet;
const active = () => m && m.sheet.stones.find((s) => s.id === m.sheet.active);
const myTurn = () => m && G.throwerOf(m) === 0;

// ------------------------------------------------------------------ layout

let cache = {};
function layout() {
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const side = W > H * 1.2 && H < 620;
  const ctrl = $('ctrl');
  ctrl.classList.toggle('side', side);
  const top = 56;
  const reserve = mode === 'match' || mode === 'lesson';
  const bottom = side || !reserve ? 0 : 134 + safeBottom();
  const right = side && reserve ? 220 : 0;
  const gx = 0, gw = W - right, gy0 = top, gy1 = H - bottom - (side ? 6 : 8);
  const gh = gy1 - gy0;
  const viewLen = side ? 9.2 : 10.3;
  const k = Math.min(gw / (2 * (HALF + A.BANK) + 0.25), gh / viewLen);
  const tile = W / Math.max(3, Math.round(W / 108));
  geo = { W, H, dpr, side, k, reserve, cx: gx + gw / 2, gy0, gy1, gh, Vh: gh / k, tile,
    px0: gx + gw / 2 - (HALF + A.BANK) * k, px1: gx + gw / 2 + (HALF + A.BANK) * k };
  const kw = `${W}x${H}@${dpr}`, kk = `${k.toFixed(3)}@${dpr}`;
  if (cache.kw !== kw) { cache.kw = kw; cache.wall = A.makeWall(W, H, dpr, tile); cache.grout = A.makeGrout(W, H, dpr, tile); }
  if (cache.kk !== kk) { cache.kk = kk; cache.ice = A.makeIce(k, dpr); cache.house = A.makeHouse(k, dpr); cache.far = makeFar(k, dpr); }
  geo.noteSide = geo.px0 - 16 > (side ? 180 : 290);
  $('note').classList.toggle('side', geo.noteSide);
  $('note').style.width = geo.noteSide ? `${Math.min(300, geo.px0 - 16)}px` : '';
  noteMeasure();
  Object.assign(geo, { wall: cache.wall, grout: cache.grout, ice: cache.ice, house: cache.house, far: cache.far });
  if (phase !== 'run') cam.y = houseCam();
}
function safeBottom() {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;bottom:0;height:env(safe-area-inset-bottom);';
  document.body.appendChild(d); const h = d.offsetHeight; d.remove(); return h;
}

const X = (x) => geo.cx + x * geo.k;
const Y = (y) => geo.gy1 - (y - cam.y) * geo.k;
const wx = (px) => (px - geo.cx) / geo.k;
const wy = (py) => (geo.gy1 - py) / geo.k + cam.y;
// the house sits just under the note, so the note never hides a stone in the rings
let noteBottom = 0;
function noteMeasure() { const n = $('note'); noteBottom = n.hidden || !geo || geo.noteSide ? 0 : n.getBoundingClientRect().bottom; }
const houseCam = () => END_Y + 0.55 - (geo.gy1 - Math.max(geo.gy0 + 4, Math.min(noteBottom + 4, geo.gy0 + 2.2 * geo.k))) / geo.k;

// the far bank: a windmill, a church and a row of gables, painted once
function makeFar(k, dpr) {
  const wm = 2 * (HALF + A.BANK), hm = 3.2;
  const c = document.createElement('canvas'); c.width = Math.ceil(wm * k * dpr); c.height = Math.ceil(hm * k * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const r = A.seeded(4), w = wm * k, h = hm * k;
  g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, 0, w, h);
  for (let y = h * 0.6; y < h; y += 4) A.brush(g, [[r() * w * 0.3, y], [w * 0.3 + r() * w * 0.7, y + 1]], 0.8, A.MID, 0.18, r);
  const put = (kind, x, s) => { g.save(); g.translate(x * w, h * 0.55); g.scale(s * k, s * k); A.motif(g, kind, A.seeded(kind.length * 7 + x * 99), 1 / (s * k) * 1.4); g.restore(); };
  put('mill', 0.18, 1.3); put('church', 0.78, 1.25); put('tulip', 0.5, 0.0001);
  // gables between them
  for (let i = 0; i < 4; i++) {
    const x0 = w * (0.36 + i * 0.07), bw = w * 0.06, by = h * 0.85, bh = h * (0.28 + (i % 2) * 0.08);
    const p = new Path2D(`M ${x0} ${by} L ${x0} ${by - bh} L ${x0 + bw / 2} ${by - bh - bw * 0.6} L ${x0 + bw} ${by - bh} L ${x0 + bw} ${by} Z`);
    A.wash(g, p, A.MID, 0.32);
    A.brush(g, [[x0, by], [x0, by - bh], [x0 + bw / 2, by - bh - bw * 0.6], [x0 + bw, by - bh], [x0 + bw, by]], 1.4, A.COBALT, 0.9, r);
    g.fillStyle = A.COBALT; g.globalAlpha = 0.7; g.fillRect(x0 + bw * 0.38, by - bh * 0.55, bw * 0.24, bw * 0.3); g.globalAlpha = 1;
  }
  A.brush(g, [[0, h * 0.86], [w, h * 0.87]], 1.6, A.COBALT, 0.7, r);
  return c;
}

// ------------------------------------------------------------------ the HUD

function hud() {
  const b = $('board');
  if (!m || mode === 'title' || mode === 'lesson') { b.hidden = true; $('subt').textContent = mode === 'lesson' ? 'a lesson from Old Wim' : 'on the frozen canal'; return; }
  b.hidden = false;
  const name = mode === 'lesson' ? 'Wim' : rival.board;
  const dots = (t) => { let s = ''; const left = G.leftFor(m, t); for (let i = 0; i < m.stones; i++) s += `<i class="${i < left ? '' : 'u'}"></i>`; return s; };
  b.innerHTML = `<span class="who r0">You</span><span class="left r0">${dots(0)}</span><span class="n r0">${ROMAN(G.total(m, 0))}</span>
    <span class="who r1">${name}</span><span class="left r1">${dots(1)}</span><span class="n r1">${ROMAN(G.total(m, 1))}</span>
    <span class="endno">${mode === 'lesson' ? 'the lesson' : m.end >= m.ends ? 'extra end' : `end ${ROMAN(m.end + 1)} of ${ROMAN(m.ends)}`}</span>`;
  $('subt').textContent = mode === 'lesson' ? 'a lesson from Old Wim' : `against ${rival.name}`;
}

function say(head, body, btn, pop = true) {
  const n = $('note');
  n.hidden = false;
  n.innerHTML = (head ? `<span class="k">${head}</span>` : '') + body + (btn ? `<br><button class="tile" id="noteBtn">${btn.label}</button>` : '');
  if (btn) $('noteBtn').onclick = btn.go;
  if (pop) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  noteMeasure();
}

function controls() {
  const c = $('ctrl');
  const show = (mode === 'match' || mode === 'lesson') && (phase === 'aim' || phase === 'run' || phase === 'think' || phase === 'pause');
  c.hidden = !show;
  if (show) {
    const aiming = phase === 'aim';
    const mine = phase === 'run' && active() && active().team === 0;
    const theirs = (phase === 'run' || phase === 'think' || phase === 'pause') && !mine;
    $('weights').hidden = !aiming; $('curlL').hidden = !aiming; $('curlR').hidden = !aiming; $('throw').hidden = !aiming;
    $('sweep').hidden = !mine; $('hurry').hidden = !(theirs && mode === 'match');
    $('curlL').classList.toggle('on', plan.spin > 0); $('curlR').classList.toggle('on', plan.spin < 0);
    const lock = L && L.step.lock || {};
    for (const b of $('weights').querySelectorAll('button')) b.disabled = !!lock.weight;
    $('curlL').disabled = $('curlR').disabled = !!lock.curl;
    $('hurry').classList.toggle('on', hurry);
  }
  if (geo && geo.reserve !== (mode === 'match' || mode === 'lesson')) layout();
  weightMark();
}

function weightMark() {
  const bands = G.WEIGHTS, i = bands.findIndex((b) => plan.w < b.to), bi = i < 0 ? bands.length - 1 : i;
  const b = bands[bi], f = clamp((plan.w - b.from) / (b.to - b.from), 0, 1);
  const btns = $('weights').querySelectorAll('button');
  btns.forEach((el, j) => el.classList.toggle('on', j === bi));
  const el = btns[bi], box = $('weights').getBoundingClientRect(), r = el.getBoundingClientRect();
  const mk = $('wmark');
  if (geo && geo.side) { mk.style.top = `${r.top - box.top + r.height * (1 - f)}px`; mk.style.left = ''; }
  else { mk.style.left = `${r.left - box.left + r.width * f}px`; mk.style.top = ''; }
}

// ------------------------------------------------------------------ aiming

const RING_MAX = T + 3.4;
const ringMode = () => plan.w <= RING_MAX;

// find the aim and weight that bring a lone stone to rest at (x, y)
function solveRing() {
  const lone = { stones: [], snow: sheet().snow };
  let w = plan.ring.y, aim = plan.ring.x;
  for (let i = 0; i < 4; i++) {
    const r = G.preview(lone, { aim, w, spin: plan.spin });
    w = clamp(w + (plan.ring.y - r.y), G.W_MIN, RING_MAX + 1.5);
    aim = clamp(aim + (plan.ring.x - r.x) * T / Math.max(6, r.y), -2.2, 2.2);
  }
  plan.w = w; plan.aim = aim; pvDirty = true;
}

function setRing(x, y) {
  plan.ring = { x: clamp(x, -HALF + 0.2, HALF - 0.2), y: clamp(y, G.W_MIN + 0.3, RING_MAX) };
  solveRing();
}

function setWeight(w) {
  w = clamp(w, G.W_MIN, G.W_MAX);
  if (w <= RING_MAX) { plan.ring.y = w; if (!ringMode()) plan.ring.x = clamp(plan.aim * 0.8, -1.6, 1.6); plan.w = w; solveRing(); }
  else { if (ringMode()) { plan.aim = clamp(plan.ring.x * 0.9, -1.8, 1.8); plan.thru = null; } plan.w = w; reAim(); }
  controls();
}

// takeouts: find the aim whose curling line passes through (x, y), so the line goes where the finger is
function setAimThrough(x, y) {
  plan.thru = { x, y };
  let aim = clamp(x * T / Math.max(6, y), -2.2, 2.2);
  const lone = { stones: [], snow: sheet().snow };
  for (let i = 0; i < 3; i++) {
    const p = G.preview(lone, { aim, w: plan.w, spin: plan.spin }).path;
    let px = p[p.length - 1][0];
    for (let j = 1; j < p.length; j++) if (p[j][1] >= y) { const [x0, y0] = p[j - 1], [x1, y1] = p[j]; px = x0 + (x1 - x0) * (y1 > y0 ? (y - y0) / (y1 - y0) : 0); break; }
    aim = clamp(aim + (x - px) * T / Math.max(6, y), -2.2, 2.2);
  }
  plan.aim = aim; pvDirty = true;
}
const reAim = () => { if (plan.thru) setAimThrough(plan.thru.x, plan.thru.y); else pvDirty = true; };

function freshPlan() {
  plan.spin = plan.spin || 1;
  plan.ring = { x: 0, y: T }; plan.w = T; plan.thru = null; solveRing();
}

// ------------------------------------------------------------------ turns

function startMatch(rv) {
  mode = 'match'; rival = rv; L = null;
  m = G.newMatch({ ends: rv.ends, hammer: 0, snowy: false });
  m.snowy = rv.snowy;
  marks = []; measure = null; hurry = false;
  closeVeil();
  say(rv.name, `${rv.say} You have the last stone this end.`);
  hud(); nextTurn();
}

function nextTurn() {
  measure = null; hurry = false;
  if (m.over) return result();
  hud();
  const t = G.throwerOf(m);
  cam.y = houseCam();
  if (t === 0) {
    phase = 'aim'; freshPlan();
    if (mode === 'match') say(null, aimTip(), null, false);
    controls();
  } else {
    phase = 'think'; thinkT = 0; aiPlan = null; aiBroom = null;
    say(null, `<i>${rival.name} takes aim…</i>`, null, false);
    controls();
  }
}

function aimTip() {
  const left = G.leftFor(m, 0), last = left === 1 && m.hammer === 0;
  const tips = [
    'Drag on the ice to place the ring where your stone should rest. Pick a curl, then throw.',
    'A stone in front of the rings is a guard: it hides whatever is behind it.',
    'Throw it a touch light and sweep it home. Too heavy, and nothing can stop it.',
    'Choose Hit, then drag the line onto their stone to knock it out.',
  ];
  if (last) return '<i>Last stone of the end.</i> Make it count.';
  return tips[(m.thrown + m.end) % tips.length];
}

function throwNow() {
  if (phase !== 'aim') return;
  snd.wake();
  const th = { aim: plan.aim, w: plan.w, spin: plan.spin };
  const noisy = !(L && L.step.exact);
  const real = noisy ? G.jitter(th, G.PLAYER, rand) : th;
  G.launch(sheet(), 0, real);
  phase = 'run'; spaceArmed = false; sweptAny = 0; acc = 0; meantHit = !ringMode();
  snd.thrown();
  if (mode === 'match') say(null, m.thrown < 4 && m.end === 0 ? 'Hold anywhere on the ice, or Space, to sweep. The dashed ring shows where it will stop if you leave it.' : '<i>Sweep it home.</i> Hold anywhere, or Space.', null, false);
  if (L) say(L.step.say()[0], L.step.run || 'Watch it go. See it bend as it slows?', null, false);
  controls();
}

function aiThrow() {
  const real = G.jitter(aiPlan, rival, rand);
  G.launch(sheet(), 1, real);
  aiPlan.sweeper = G.aiSweeper(aiPlan);
  phase = 'run'; acc = 0;
  snd.thrown();
  say(null, `<i>${cap(rival.short)}'s stone.</i> ${rival.key === 'brouwer' ? 'Her' : 'His'} sweepers are on it.`, null, false);
  controls();
}

function stopped() {
  phase = 'pause'; pauseT = 0;
}

function afterPause() {
  if (mode === 'lesson') return lessonAfter();
  const sc = G.afterThrow(m);
  hud();
  if (!sc) return nextTurn();
  endCard(sc);
}

function endCard(sc) {
  phase = 'card'; controls(); $('note').hidden = true; noteMeasure();
  measure = sc.team >= 0 ? { ids: sc.counting, team: sc.team, t: 0 } : null;
  const endNo = m.end;
  const head = endNo >= m.ends ? 'The extra end' : `The ${ORD[endNo].toLowerCase()} end`;
  let line;
  if (sc.team < 0) line = 'Nothing in the rings. A blank end: you keep the last stone.';
  else if (sc.team === 0) line = `${cap(WORDS[sc.pts])} to you.`;
  else line = `${cap(WORDS[sc.pts])} to ${rival.short}.`;
  snd.bells(sc.pts, sc.team === 0);
  const a = G.total(m, 0), b = G.total(m, 1);
  const lastEnd = m.end + 1 >= m.ends && a !== b;
  const sub = lastEnd ? '' : sc.team === 1 ? 'You have the last stone next end.' : sc.team === 0 ? 'They have the last stone next end.' : '';
  showVeil(`<div class="card tile"><h2>${head}</h2><p class="sub">${line} ${sub}</p>${table()}
    <div class="btns"><button class="tile btn" id="goOn">${lastEnd ? 'The result' : m.end + 1 >= m.ends && a === b ? 'An extra end' : 'Next end'}</button></div></div>`, true);
  $('goOn').onclick = () => {
    closeVeil();
    G.nextEnd(m, rand);
    marks = []; measure = null;
    if (m.over) return result();
    if (m.sheet.snow.length) say('Snow', 'A flurry in the night. Snow on the ice slows a stone; sweep through it to clear it.');
    else say(null, aimTip());
    nextTurn();
  };
  focusFirst();
}

function table() {
  const n = Math.max(m.ends, m.scores[0].length);
  let h = '<table class="ends"><tr><th></th>';
  for (let i = 0; i < n; i++) h += `<th>${ROMAN(i + 1)}</th>`;
  h += '<th>All</th></tr>';
  for (const t of [0, 1]) {
    h += `<tr class="t${t}"><td class="who t${t}">${t ? rival.board : 'You'}</td>`;
    for (let i = 0; i < n; i++) { const v = m.scores[t][i]; h += `<td class="t${t}">${v === undefined ? '' : v ? ROMAN(v) : '·'}</td>`; }
    h += `<td class="tot t${t}">${ROMAN(G.total(m, t))}</td></tr>`;
  }
  return h + '</table>';
}

function result() {
  phase = 'card'; controls(); $('note').hidden = true;
  const nil = (n) => n ? ROMAN(n) : 'nil';
  const a = G.total(m, 0), b = G.total(m, 1), won = a > b;
  const i = G.RIVALS.indexOf(rival), next = G.RIVALS[i + 1];
  if (won) { save.beat[rival.key] = true; store(); }
  snd.bells(won ? 5 : 2, won);
  const head = won ? (next ? `You beat ${rival.name}` : 'Champion of the canal') : `${rival.name} wins`;
  const line = won ? (next ? `${nil(a)} to ${nil(b)}. ${next.name} has heard about you.` : `${nil(a)} to ${nil(b)}. Even the Widow shook your hand. Old Wim is buying.`) : `${nil(b)} to ${nil(a)}. Shake hands, and have another go.`;
  showVeil(`<div class="card tile"><h2>${head}</h2><p class="sub">${line}</p>${table()}
    <div class="btns">${won && next ? '<button class="tile btn" id="nextR">Play ' + next.name + '</button>' : ''}<button class="tile btn" id="again">${won ? 'Play again' : 'Try again'}</button><button class="tile btn" id="ladder">All rivals</button></div></div>`);
  if (won && next) $('nextR').onclick = () => startMatch(next);
  $('again').onclick = () => startMatch(rival);
  $('ladder').onclick = () => ladder();
  focusFirst();
}

// ------------------------------------------------------------------ cards

function showVeil(html, low) {
  const v = $('veil'); v.innerHTML = html; v.hidden = false; v.className = low ? 'sheet' : '';
  v.dataset.at = String(performance.now());
}
function closeVeil() { $('veil').hidden = true; $('veil').innerHTML = ''; }
function focusFirst() { const b = $('veil').querySelector('button'); if (b && !matchMedia('(pointer: coarse)').matches) b.focus({ preventScroll: true }); }

function title() {
  mode = 'title'; phase = 'idle'; m = null; L = null; controls(); hud(); $('note').hidden = true;
  const first = !save.lesson;
  showVeil(`<div class="card tile">
    <canvas class="pic" id="pic" width="120" height="120" style="width:120px;height:120px"></canvas>
    <h1>Bonspiel</h1>
    <p class="sub">Curling on the frozen canal. Slide the stone, then sweep it home.</p>
    <ul class="how">
      <li><span>❶</span><span><b>Aim:</b> drag on the ice to put the ring where your stone should stop, and choose which way it curls.</span></li>
      <li><span>❷</span><span><b>Sweep:</b> hold anywhere while it runs. It carries further and curls less.</span></li>
      <li><span>❸</span><span><b>Score:</b> after each end, every stone nearer the middle than their best one counts.</span></li>
    </ul>
    <div class="btns">${first ? '<button class="tile btn" id="lesson">Learn from Old Wim</button><button class="tile btn" id="play">Straight to the ice</button>' : '<button class="tile btn" id="play">To the ice</button><button class="tile btn" id="lesson">The lesson again</button>'}</div>
  </div>`);
  // the ❶❷❸ glyphs may not exist in the period font: paint them as numbered stones instead
  for (const [i, el] of [...$('veil').querySelectorAll('.how li > span:first-child')].entries()) el.innerHTML = `<b style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;border:2px solid var(--cobalt);font:14px/1 var(--sc)">${ROMAN(i + 1)}</b>`;
  const p = $('pic'), g = p.getContext('2d');
  p.width = p.height = 240; g.scale(2, 2);
  g.fillStyle = A.GLAZE; g.fillRect(0, 0, 120, 120);
  g.save(); g.translate(60, 62); g.scale(56, 56); A.motif(g, 'sweeper', A.seeded(3), 1 / 56 * 1.3); g.restore();
  $('lesson').onclick = () => startLesson();
  $('play').onclick = () => ladder();
  focusFirst();
}

function ladder(fromMenu) {
  // an end card can be put back: keep its markup and its button
  const v = $('veil'), go = $('goOn');
  cardBack = fromMenu && mode === 'match' && phase === 'card' && go && !m.over ? { html: v.innerHTML, cls: v.className, on: go.onclick } : null;
  const paused = fromMenu && m && (mode === 'match' || mode === 'lesson') && (phase !== 'card' || cardBack);
  phase = paused ? phase : 'idle';
  let rows = '';
  G.RIVALS.forEach((r, i) => {
    const open = i === 0 || save.beat[G.RIVALS[i - 1].key];
    const st = save.beat[r.key] ? 'beaten' : open ? '' : 'locked';
    rows += `<button class="tile rival" data-i="${i}" ${open ? '' : 'disabled'}><span class="num">${ROMAN(i + 1)}</span><span><span class="nm">${r.name}</span><span class="say" style="display:block">${open ? r.say : `Beat ${G.RIVALS[i - 1].name} first.`}</span><span class="say" style="display:block">${cap(WORDS[r.ends])} ends${r.snowy ? ', snow on the ice' : ', clear ice'}</span></span><span class="st">${st}</span></button>`;
  });
  showVeil(`<div class="card tile"><h2>The canal</h2><p class="sub">Three rivals, one sheet of ice. Four stones each an end.</p>
    <div class="rivals">${rows}</div>
    <div class="btns">${paused ? '<button class="tile btn" id="resume">Carry on</button>' : ''}<button class="link" id="lessonL">The lesson</button></div></div>`);
  for (const b of $('veil').querySelectorAll('.rival')) b.onclick = () => startMatch(G.RIVALS[+b.dataset.i]);
  $('lessonL').onclick = () => startLesson();
  if (paused) $('resume').onclick = () => {
    if (!cardBack) return closeVeil();
    const c = cardBack; cardBack = null;
    v.innerHTML = c.html; v.className = c.cls; v.dataset.at = String(performance.now()); $('goOn').onclick = c.on; focusFirst();
  };
  focusFirst();
}

// ------------------------------------------------------------------ the lesson

const LESSON = [
  {
    key: 'draw', exact: true, lock: { weight: true, curl: true },
    setup(sh) { plan.spin = 1; plan.ring = { x: -1.3, y: T - 3.2 }; solveRing(); },
    say: () => ['I · The draw', 'Drag on the ice to move the dashed ring into the rings, the circles at the top. That is where your stone will stop. Then press <b>Throw</b>.'],
    hand: () => [[plan.ring.x, plan.ring.y], [0.1, T]],
    ready: () => G.inHouse({ x: plan.ring.x, y: plan.ring.y, out: false }),
    readySay: 'Good. Now press <b>Throw</b>, or Space.',
    ok: (sh, s) => G.inHouse(s),
    good: 'In the rings. See how it bent at the end? That is the curl.',
    bad: 'Not in the rings. Have another go.',
  },
  {
    key: 'sweep', exact: true, run: '<b>Hold anywhere</b> (or Space) to sweep. Let go once the dashed ring is in the rings.', lock: { weight: true, curl: true, ring: true },
    setup(sh) { plan.spin = 1; plan.ring = { x: 0.2, y: T - 3.4 }; solveRing(); },
    say: () => ['II · Sweeping', 'I have set this one light on purpose: it will stop short. Throw it, then <b>hold anywhere on the ice</b> (or Space) to sweep. Sweeping carries it further.'],
    hand: null,
    ok: (sh, s) => G.inHouse(s),
    good: 'Swept home. Every throw wobbles a little, so throw a touch light and let the brooms do the rest.',
    bad: (s) => s.y < T - HOUSE ? 'Short. Hold on longer, right until the dashed ring sits in the rings.' : 'Too far: let go of the brooms sooner. Again.',
  },
  {
    key: 'curl', exact: true, lock: { weight: true },
    setup(sh) { G.placeStone(sh, 1, -0.5, T - 2.9); plan.spin = -1; plan.ring = { x: 0, y: T }; solveRing(); },
    say: () => ['III · The curl', 'My guard is in the way: the dotted line runs into it. Switch the curl to <b>Left</b> so the stone comes round the other side.'],
    hand: null,
    ready: () => pv && !pv.meet && G.inHouse({ x: plan.ring.x, y: plan.ring.y, out: false }),
    readySay: 'Clear of the guard. Throw it.',
    ok: (sh, s) => G.inHouse(s),
    good: 'Round the guard and in. A stone hidden behind a guard is hard to hit.',
    bad: 'Not in the rings. The line must miss my stone. Again.',
  },
  {
    key: 'hit', exact: true, lock: {},
    setup(sh) { G.placeStone(sh, 1, 0.25, T + 0.15); plan.spin = 1; plan.ring = { x: -0.8, y: T - 1.2 }; solveRing(); },
    say: () => ['IV · The hit', 'Now my stone sits on the button. Press <b>Hit</b> for full weight, then drag the line onto it. Heavy stones hardly curl.'],
    hand: () => plan.w > RING_MAX ? [[plan.aim * 0.95, T - 1], [0.25, T + 0.15]] : null,
    ready: () => plan.w > RING_MAX && pv && pv.meet,
    readySay: 'The line meets my stone. Throw!',
    ok: (sh) => !sh.stones.some((q) => q.team === 1 && G.inHouse(q)),
    good: 'Clean out of the rings. That is a takeout.',
    bad: 'Missed it. Choose Hit, and drag until the line ends on my stone.',
  },
  {
    key: 'score', final: true,
    setup(sh) {
      for (const [t, x, y] of [[0, 0.15, T + 0.3], [0, -0.7, T - 0.55], [1, 0.9, T + 0.9], [0, -0.9, T + 1.4], [1, -0.3, T - 1.4], [0, 1.6, T - 3.0]]) G.placeStone(sh, t, x, y);
      const sc = G.scoreEnd(sh.stones); measure = { ids: sc.counting, team: sc.team, t: 0 };
    },
    say: () => ['V · Counting', 'When every stone is thrown, the side nearest the middle scores one for each stone nearer than the other side\'s best. Here: two to you. The one further out, and the guard, do not count.'],
  },
];

function startLesson() {
  mode = 'lesson'; rival = { name: 'Old Wim', key: 'wim', line: 0.1, weight: 0.5 };
  m = G.newMatch({ ends: 1, stones: 9, hammer: 0 });
  L = { i: 0, step: null, ready: false };
  closeVeil();
  lessonStep(0);
}

function lessonStep(i) {
  L.i = i; L.step = LESSON[i]; L.ready = false;
  for (const el of document.querySelectorAll('.pulse')) el.classList.remove('pulse');
  m.sheet = G.newSheet(); m.thrown = 0; marks = []; measure = null;
  L.step.setup(m.sheet);
  pvDirty = true;
  const [h, b] = L.step.say();
  cam.y = houseCam();
  if (L.step.final) {
    phase = 'idle'; controls();
    say(h, b, { label: 'Play Klaas the Miller', go: () => { save.lesson = true; store(); startMatch(G.RIVALS[0]); } });
    hud(); return;
  }
  phase = 'aim'; controls(); hud();
  if (!L.step.ready) $('throw').classList.add('pulse');
  say(h, b);
}

function lessonAfter() {
  const sh = m.sheet, s = sh.stones.filter((q) => q.thrown).slice(-1)[0];
  const ok = L.step.ok(sh, s);
  const bad = typeof L.step.bad === 'function' ? L.step.bad(s) : L.step.bad;
  say(L.step.say()[0], ok ? L.step.good : bad);
  phase = 'idle'; controls();
  if (ok) snd.bells(2, true);
  setTimeout(() => { if (mode === 'lesson' && L) lessonStep(ok ? L.i + 1 : L.i); }, ok ? 2600 : 2000);
}

function lessonPoll() {
  if (!L || phase !== 'aim' || !L.step.ready) return;
  const r = !!L.step.ready();
  if (r !== L.ready) {
    L.ready = r;
    $('throw').classList.toggle('pulse', r);
    const [h, b] = L.step.say();
    say(h, r ? L.step.readySay : b, null, r);
  }
  if (L.step.key === 'hit') $('weights').querySelectorAll('button')[4].classList.toggle('pulse', plan.w <= RING_MAX);
  if (L.step.key === 'curl') $('curlL').classList.toggle('pulse', plan.spin < 0);
}

// ------------------------------------------------------------------ input

function inPanel(x, y) { return x >= geo.px0 - 10 && x <= geo.px1 + 10 && y >= geo.gy0 && y <= geo.gy1; }

cv.addEventListener('pointerdown', (e) => {
  snd.wake();
  if (!m) return;
  // any finger on the ice can sweep once the stone is running, even one put down while aiming
  sweepPtr = e.pointerId; cv.setPointerCapture(e.pointerId);
  if (phase === 'aim' && inPanel(e.clientX, e.clientY)) {
    if (L && L.step.lock && L.step.lock.ring) return;
    dragging = e.pointerId;
    aimAt(e.clientX, e.clientY);
  }
});
cv.addEventListener('pointermove', (e) => { if (dragging === e.pointerId && phase === 'aim') aimAt(e.clientX, e.clientY); });
const ptrUp = (e) => { if (dragging === e.pointerId) dragging = null; if (sweepPtr === e.pointerId) sweepPtr = null; };
cv.addEventListener('pointerup', ptrUp); cv.addEventListener('pointercancel', ptrUp);

function aimAt(px, py) {
  const x = wx(px), y = wy(py);
  if (ringMode()) setRing(x, y); else setAimThrough(x, Math.max(y, T - 4));
}

// the sweep tile
const sw = $('sweep');
sw.addEventListener('pointerdown', (e) => { if (phase === 'run' && active() && active().team === 0) { sweepPtr = e.pointerId; sw.setPointerCapture(e.pointerId); } });
sw.addEventListener('pointerup', ptrUp); sw.addEventListener('pointercancel', ptrUp);

$('throw').onclick = () => throwNow();
$('curlL').onclick = () => { plan.spin = 1; if (ringMode()) solveRing(); else reAim(); controls(); };
$('curlR').onclick = () => { plan.spin = -1; if (ringMode()) solveRing(); else reAim(); controls(); };
$('hurry').onclick = () => { hurry = !hurry; controls(); };
$('mute').onclick = () => { save.mute = !save.mute; snd.setOn(!save.mute); store(); $('wave').style.opacity = save.mute ? 0 : 1; };
$('wave').style.opacity = save.mute ? 0 : 1;
$('menu').onclick = () => { if (mode === 'title' || $('resume')) return; ladder(true); };

// the weight strip: each tile is its own band, and where you press inside it sets the weight
const wEl = $('weights');
function weightAt(e) {
  const btns = [...wEl.querySelectorAll('button')];
  for (let i = 0; i < btns.length; i++) {
    const r = btns[i].getBoundingClientRect();
    const inside = geo.side ? e.clientY >= r.top && e.clientY <= r.bottom : e.clientX >= r.left && e.clientX <= r.right;
    if (!inside) continue;
    const f = geo.side ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    const b = G.WEIGHTS[i];
    return b.from + (b.to - b.from) * clamp(f, 0.05, 0.95);
  }
  return null;
}
wEl.addEventListener('pointerdown', (e) => {
  if (phase !== 'aim' || (L && L.step.lock && L.step.lock.weight)) return;
  e.preventDefault(); wDrag = e.pointerId; wEl.setPointerCapture(e.pointerId);
  const w = weightAt(e); if (w != null) setWeight(w);
});
wEl.addEventListener('pointermove', (e) => { if (wDrag === e.pointerId) { const w = weightAt(e); if (w != null) setWeight(w); } });
wEl.addEventListener('pointerup', (e) => { if (wDrag === e.pointerId) wDrag = null; });
wEl.addEventListener('click', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  snd.wake();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const v = $('veil');
  if (!v.hidden) {
    if ((e.key === 'Enter' || e.key === ' ') && performance.now() - +(v.dataset.at || 0) > 600) {
      const f = document.activeElement && v.contains(document.activeElement) ? document.activeElement : v.querySelector('button:not(:disabled)');
      if (f) { e.preventDefault(); f.click(); }
    } else if (e.key === 'Escape' && $('resume')) $('resume').click();
    return;
  }
  if (e.key === 'Escape') { if (m && mode !== 'title') ladder(true); return; }
  if (!m) return;
  const lock = (L && L.step.lock) || {};
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    if (e.key === 'Enter' && $('noteBtn')) return $('noteBtn').click();
    if (phase === 'aim' && !e.repeat) throwNow();
    else if (phase === 'run' && e.key === ' ' && spaceArmed && active() && active().team === 0) sweepKey = true;
    return;
  }
  if (phase !== 'aim') { if (e.key === 'h' || e.key === 'f') { hurry = !hurry; controls(); } return; }
  const step = e.shiftKey ? 0.02 : 0.08;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault(); if (lock.ring) return;
    const d = e.key === 'ArrowLeft' ? -step : step;
    if (ringMode()) setRing(plan.ring.x + d, plan.ring.y); else { plan.aim = clamp(plan.aim + d * 0.6, -2.2, 2.2); plan.thru = null; pvDirty = true; }
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault(); if (lock.weight && lock.ring) return;
    const d = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.05 : 0.25);
    if (lock.weight) setRing(plan.ring.x, plan.ring.y + d); else setWeight(plan.w + d);
  } else if ((e.key === 'q' || e.key === 'a') && !lock.curl) $('curlL').click();
  else if ((e.key === 'e' || e.key === 'd') && !lock.curl) $('curlR').click();
  else if (e.key === 'c' && !lock.curl) (plan.spin > 0 ? $('curlR') : $('curlL')).click();
  else if (/^[1-5]$/.test(e.key) && !lock.weight) { const b = G.WEIGHTS[+e.key - 1]; setWeight((b.from + b.to) / 2); }
});
addEventListener('pointerdown', () => snd.wake(), { capture: true });
addEventListener('keyup', (e) => { if (e.key === ' ') { sweepKey = false; spaceArmed = true; } });
addEventListener('blur', () => { sweepKey = false; sweepPtr = null; });
addEventListener('resize', () => { layout(); controls(); });

// ------------------------------------------------------------------ the loop

function sweeping() {
  const s = active();
  if (!s || s.team !== 0 || phase !== 'run') return 0;
  return (sweepPtr != null || sweepKey) ? 1 : 0;
}

function tick(dt) {
  time += dt;
  if (!m) return;
  if (phase === 'think' && !aiPlan) { thinkT += dt; if (thinkT > 0.05) { aiPlan = G.think(m, 1, rival, rand); aiBroom = { x: 0, t: 0 }; } }
  else if (phase === 'think' && aiPlan) {
    aiBroom.t += dt;
    aiBroom.x += (aiPlan.aim - aiBroom.x) * Math.min(1, dt * 4);
    if (aiBroom.t > (hurry ? 0.4 : 1.3)) aiThrow();
  }
  if (phase === 'run') {
    const s = active();
    const speed = hurry && s && s.team === 1 ? 3 : 1;
    const swp = s && s.team === 1 && aiPlan && aiPlan.sweeper ? aiPlan.sweeper(sheet()) : sweeping();
    if (s && s.team === 0 && swp) sweptAny += dt;
    acc += dt * speed;
    const h = 1 / 120;
    while (acc >= h) {
      acc -= h;
      G.step(sheet(), h, s && s.team === 1 && aiPlan ? aiPlan.sweeper(sheet()) : sweeping());
    }
    for (const ev of sheet().events) {
      if (ev.k === 'hit') { snd.clack(ev.v); marks.push({ k: 'hit', x: ev.x, y: ev.y, t: 0 }); }
      if (ev.k === 'out') { snd.gone(); marks.push({ k: 'out', x: ev.x, y: ev.y, t: 0, why: ev.why }); }
    }
    sheet().events.length = 0;
    if (s && !s.out && swp && G.moving(s) && Math.random() < dt * 30) {
      const sp = Math.hypot(s.vx, s.vy);
      marks.push({ k: 'scr', x: s.x + s.vx / sp * R * 2.2 + (Math.random() - 0.5) * R * 2, y: s.y + s.vy / sp * R * 2.2, t: 0, a: Math.atan2(s.vy, s.vx) + Math.PI / 2 + (Math.random() - 0.5) * 0.5 });
    }
    // camera follows the running stone, then settles on the house
    const lead = s && !s.out ? s : null;
    let target = houseCam();
    if (lead && !DEMO) {
      // keep the stone in the lower part of the view, and where it will stop in sight too if it fits
      const visH = (geo.gy1 - Math.max(geo.gy0, noteBottom)) / geo.k;
      const rp = G.moving(lead) ? G.restPoint(sheet(), lead, 1 / 30) : lead;
      const want = Math.max(lead.y - geo.Vh * 0.34, Math.min(rp.y, END_Y) + 0.6 - visH);
      target = clamp(Math.min(want, lead.y - geo.Vh * 0.12), -0.8, houseCam());
    }
    cam.y += (target - cam.y) * Math.min(1, dt * 6);
    let fast = 0; for (const q of sheet().stones) if (G.moving(q)) fast = Math.max(fast, Math.hypot(q.vx, q.vy));
    snd.frame(fast, swp, time);
    if (!G.anyMoving(sheet())) { snd.frame(0, 0, time); stopped(); controls(); }
  } else {
    snd.frame(0, 0, time);
    if (phase !== 'card') cam.y += (houseCam() - cam.y) * Math.min(1, dt * 4);
  }
  if (phase === 'pause') { pauseT += dt; if (pauseT > (hurry ? 0.3 : 0.9)) afterPause(); }
  for (const mk of marks) mk.t += dt;
  marks = marks.filter((mk) => mk.t < (mk.k === 'scr' ? 5 : 1.4));
  if (measure) measure.t += dt;
  if (mode === 'lesson') lessonPoll();
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - (lastT || now)) / 1000));
  lastT = now;
  const paused = !$('veil').hidden && phase !== 'card' && phase !== 'idle';
  if (!hold && !paused) tick(dt);
  draw();
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------ drawing

function draw() {
  const g = ctx, { dpr, W, H, k } = geo;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(geo.wall, 0, 0);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  // the tile picture: canal, sheet and far bank, framed
  const pw = geo.px1 - geo.px0, py0 = geo.gy0, py1 = geo.gy1;
  g.save();
  g.beginPath(); g.rect(geo.px0, py0, pw, py1 - py0); g.clip();
  g.fillStyle = A.GLAZE; g.fillRect(geo.px0, py0, pw, py1 - py0);
  const yTop = wy(py0), yBot = wy(py1);
  const iceTop = Math.min(yTop, END_Y);
  for (let y = Math.floor(yBot / A.LOOP) * A.LOOP; y < iceTop; y += A.LOOP) {
    g.drawImage(geo.ice, geo.px0, Y(y + A.LOOP), pw, A.LOOP * k);
  }
  // the far bank, above the end of the sheet
  if (yTop > END_Y) {
    g.fillStyle = A.GLAZE; g.fillRect(geo.px0, py0, pw, Y(END_Y) - py0);
    g.drawImage(geo.far, geo.px0, Y(END_Y + 3.2) + 0.12 * k, pw, 3.2 * k);
  }
  lines(g);
  const hs = (HOUSE + 0.1) * k;
  g.drawImage(geo.house, X(0) - hs, Y(T) - hs, hs * 2, hs * 2);
  linesOver(g);
  // snow
  for (const p of m ? m.sheet.snow : []) A.drawSnow(g, p, X, Y, k, A.seeded(Math.floor(p.x * 997 + p.y * 131)));
  // scratches
  for (const mk of marks) {
    if (mk.k === 'scr') {
      g.save(); g.globalAlpha = 0.5 * (1 - mk.t / 5); g.strokeStyle = A.MID; g.lineWidth = 1.2; g.lineCap = 'round';
      const l = R * k * 0.9, cx = X(mk.x), cy = Y(mk.y);
      g.beginPath(); g.moveTo(cx - Math.cos(mk.a) * l, cy + Math.sin(mk.a) * l); g.lineTo(cx + Math.cos(mk.a) * l, cy - Math.sin(mk.a) * l); g.stroke(); g.restore();
    }
  }
  if (m) {
    aimDraw(g);
    measureDraw(g);
    const s = active();
    for (const q of m.sheet.stones) {
      if (q.out) continue;
      A.drawStone(g, X(q.x), Y(q.y), R * k, q.team, -q.ang);
    }
    if (s && !s.out && phase === 'run') {
      const swp = s.team === 0 ? sweeping() : (aiPlan && aiPlan.sweeper ? aiPlan.sweeper(m.sheet) : 0);
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > 0.05) A.drawSweepers(g, X(s.x), Y(s.y), R * k, Math.atan2(-s.vy, s.vx), !!swp, time, s.team);
      if (s.team === 0 && G.moving(s)) {
        const rp = G.restPoint(m.sheet, s);
        if (!rp.out) A.drawStone(g, X(rp.x), Y(rp.y), R * k * 1.15, 0, 0, 0.75, true);
        else if (!meantHit) { g.save(); g.fillStyle = A.MANG; g.font = `italic ${Math.round(Math.max(13, k * 0.3))}px 'IM Fell English', serif`; g.textAlign = 'center'; g.globalAlpha = 0.85;
          g.fillText('too heavy', X(clamp(rp.x, -1.6, 1.6)), Math.max(py0 + 30, Y(BACK + 0.35))); g.restore(); }
      }
    }
    for (const mk of marks) {
      if (mk.k === 'hit') {
        g.save(); g.globalAlpha = 1 - mk.t / 1.4; g.strokeStyle = A.COBALT; g.lineWidth = 1.6;
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r0 = R * k * (0.5 + mk.t * 2), r1 = r0 + R * k * 0.8; g.beginPath(); g.moveTo(X(mk.x) + Math.cos(a) * r0, Y(mk.y) + Math.sin(a) * r0); g.lineTo(X(mk.x) + Math.cos(a) * r1, Y(mk.y) + Math.sin(a) * r1); g.stroke(); }
        g.restore();
      }
      if (mk.k === 'out') {
        g.save(); g.globalAlpha = 1 - mk.t / 1.4; g.fillStyle = A.MANG; g.textAlign = 'center';
        g.font = `italic ${Math.round(Math.max(14, k * 0.32))}px 'IM Fell English', serif`;
        g.fillText(mk.why === 'hog' ? 'short of the hog line' : 'out', X(clamp(mk.x, -1.7, 1.7)), Math.min(py1 - 10, Math.max(py0 + 24, Y(Math.min(mk.y, END_Y)) - mk.t * 20)));
        g.restore();
      }
    }
    handDraw(g);
    insetDraw(g);
  }
  g.restore();
  // the frame round the picture: a double cobalt line
  g.save(); g.strokeStyle = A.COBALT;
  g.lineWidth = 3; g.strokeRect(geo.px0 - 2, py0 - 2, pw + 4, py1 - py0 + 4);
  g.lineWidth = 1; g.strokeRect(geo.px0 - 7, py0 - 7, pw + 14, py1 - py0 + 14);
  g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(geo.grout, 0, 0);
}

// While the rings are out of sight, a little roundel shows them, with where your stone will rest.
function insetDraw(g) {
  const s = active();
  if (phase !== 'run' || !s || s.out) return;
  const top = Math.max(geo.gy0, noteBottom);
  if (Y(T - HOUSE) > top + 10) return;            // the rings are in view
  const pw = geo.px1 - geo.px0, r = clamp(pw * 0.17, 34, 64);
  const cx = geo.px1 - r - 12, cy = top + r + 12, sc = r / (HOUSE + 0.75);
  g.save();
  g.fillStyle = A.GLAZE; g.strokeStyle = A.COBALT; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, r + 4, 0, TAU); g.fill(); g.stroke();
  g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r + 1, 0, TAU); g.stroke();
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
  const hs = (HOUSE + 0.1) * sc;
  g.drawImage(geo.house, cx - hs, cy - hs, hs * 2, hs * 2);
  for (const q of m.sheet.stones) {
    if (q.out || q.id === s.id) continue;
    A.drawStone(g, cx + q.x * sc, cy - (q.y - T) * sc, R * sc, q.team, -q.ang);
  }
  if (G.moving(s)) {
    const rp = G.restPoint(m.sheet, s, 1 / 30);
    const dx = rp.x * sc, dy = -(rp.y - T) * sc, d = Math.hypot(dx, dy), lim = r - R * sc - 2;
    if (d <= lim && !rp.out) A.drawStone(g, cx + dx, cy + dy, R * sc * 1.2, s.team, 0, 0.9, true);
    else {
      // off the edge of the roundel: an arrow on the rim pointing at it
      const ux = d ? dx / d : 0, uy = d ? dy / d : 1, ex = cx + ux * (r - 7), ey = cy + uy * (r - 7);
      g.fillStyle = s.team === 0 ? A.COBALT : A.MANG;
      g.beginPath(); g.moveTo(ex + ux * 6, ey + uy * 6); g.lineTo(ex - uy * 5 - ux * 3, ey + ux * 5 - uy * 3); g.lineTo(ex + uy * 5 - ux * 3, ey - ux * 5 - uy * 3); g.closePath(); g.fill();
    }
  }
  g.restore();
}

function lines(g) {
  const k = geo.k, r = A.seeded(77);
  const across = (y, w, a = 1) => A.brush(g, [[X(-HALF), Y(y)], [X(0), Y(y) + 0.5], [X(HALF), Y(y)]], w, A.COBALT, a, r);
  across(HOG, 3.2); across(0, 3.2, 0.7); across(BACK, 1.6);
  A.brush(g, [[X(0), Y(HOG - 1.5)], [X(0), Y(BACK + 0.6)]], 1.2, A.COBALT, 0.6, r);
  // small italic labels on the bank
  g.save(); g.fillStyle = A.MID; g.globalAlpha = 0.8; g.font = `italic ${Math.round(clamp(k * 0.2, 10, 14))}px 'IM Fell English', serif`; g.textAlign = 'left';
  g.translate(X(HALF) + 3, Y(HOG) - 3); g.fillText('hog', 0, 0); g.restore();
}
function linesOver(g) {
  const r = A.seeded(78);
  A.brush(g, [[X(-HALF), Y(T)], [X(HALF), Y(T)]], 1.6, A.COBALT, 0.85, r);
}

function aimDraw(g) {
  const k = geo.k;
  if (phase === 'aim') {
    if (pvDirty || !pv) { pv = G.preview(m.sheet, plan); pvDirty = false; }
    // the line, as brush dabs
    g.save(); g.fillStyle = A.COBALT;
    const pts = pv.path;
    for (let i = 1; i < pts.length; i += 2) {
      const [x, y] = pts[i];
      g.globalAlpha = 0.55; g.beginPath(); g.arc(X(x), Y(y), Math.max(1.3, k * 0.025), 0, TAU); g.fill();
    }
    g.restore();
    if (pv.meet) {
      const [x, y] = pts[pts.length - 1];
      g.save(); g.strokeStyle = A.MANG; g.lineWidth = 2; g.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + time; g.beginPath(); g.moveTo(X(x) + Math.cos(a) * R * k * 0.6, Y(y) + Math.sin(a) * R * k * 0.6); g.lineTo(X(x) + Math.cos(a) * R * k * 1.4, Y(y) + Math.sin(a) * R * k * 1.4); g.stroke(); }
      g.restore();
    } else if (!pv.out) A.drawStone(g, X(pv.x), Y(pv.y), R * k * 1.15, 0, 0, 0.95, true);
    // the skip's broom, held where the line crosses the tee
    A.drawBroom(g, X(plan.aim), Y(T) - 0.02 * k, R * k * 1.6, 0, Math.sin(time * 2) * 0.05);
  }
  if (phase === 'think' && aiBroom) A.drawBroom(g, X(aiBroom.x), Y(T), R * k * 1.6, 1, Math.sin(time * 2) * 0.05);
}

function measureDraw(g) {
  if (!measure) return;
  const k = geo.k, f = clamp(measure.t / 0.8, 0, 1);
  g.save();
  g.strokeStyle = measure.team === 0 ? A.COBALT : A.MANG; g.lineWidth = 1.4; g.setLineDash([4, 3]);
  measure.ids.forEach((id, i) => {
    const s = m.sheet.stones.find((q) => q.id === id); if (!s) return;
    const x = X(0) + (X(s.x) - X(0)) * f, y = Y(T) + (Y(s.y) - Y(T)) * f;
    g.beginPath(); g.moveTo(X(0), Y(T)); g.lineTo(x, y); g.stroke();
    if (f >= 1) {
      g.setLineDash([]); g.fillStyle = A.GLAZE;
      const lx = X(s.x) + R * k * 1.2, ly = Y(s.y) - R * k * 1.2;
      g.beginPath(); g.arc(lx, ly, Math.max(9, k * 0.17), 0, TAU); g.fill(); g.stroke();
      g.fillStyle = g.strokeStyle; g.font = `${Math.round(Math.max(11, k * 0.2))}px 'IM Fell English SC', serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ROMAN(i + 1), lx, ly + 1); g.setLineDash([4, 3]);
    }
  });
  g.restore();
}

// Old Wim's finger, for the lesson: a ghost fingertip that drags from one place to another
function handDraw(g) {
  if (!L || phase !== 'aim' || !L.step.hand || L.ready || dragging != null) return;
  const path = L.step.hand(); if (!path) return;
  const k = geo.k, t = (time % 2.4) / 2.4;
  const e = t < 0.15 ? 0 : t > 0.75 ? 1 : (t - 0.15) / 0.6, ee = e * e * (3 - 2 * e);
  const x = path[0][0] + (path[1][0] - path[0][0]) * ee, y = path[0][1] + (path[1][1] - path[0][1]) * ee;
  const px = X(x), py = Y(y), pressed = t > 0.1 && t < 0.8;
  g.save();
  g.globalAlpha = t > 0.9 ? (1 - t) * 10 : 1;
  if (pressed) { g.strokeStyle = A.MID; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, k * 0.34, 0, TAU); g.stroke(); }
  // a hand, painted: the finger points up from below
  g.translate(px, py + (pressed ? 2 : 0));
  const s = Math.max(0.8, k / 60);
  g.scale(s, s);
  g.fillStyle = A.GLAZE; g.strokeStyle = A.COBALT; g.lineWidth = 2;
  const hand = new Path2D('M -4 2 L -4 -14 Q 0 -19 4 -14 L 4 4 L 8 2 Q 13 2 14 6 L 15 10 Q 18 10 19 14 L 19 26 Q 17 38 6 40 L -6 40 Q -14 36 -16 26 L -18 14 Q -18 9 -12 10 L -6 14 Z');
  g.fill(hand); g.stroke(hand);
  g.globalAlpha *= 0.5; g.beginPath(); g.moveTo(4, 8); g.lineTo(4, 18); g.moveTo(10, 12); g.lineTo(10, 20); g.stroke();
  g.restore();
}

// ------------------------------------------------------------------ demo and debug

function demo() {
  mode = 'demo';
  rival = G.RIVALS[2];
  m = G.newMatch({ ends: 4, hammer: 0 });
  m.scores = [[2, 0], [0, 1]]; m.end = 2; m.thrown = 5;
  const sh = m.sheet;
  for (const [t, x, y] of [[1, -0.35, T + 0.5], [0, 0.55, T - 0.25], [1, 0.25, T - 3.1], [0, -1.05, T + 1.2], [1, 1.3, T - 0.9]]) G.placeStone(sh, t, x, y);
  sh.snow = [{ x: -1.1, y: T - 5.6, r: 0.8, d: 0.7 }];
  const s = G.placeStone(sh, 0, -0.62, 12.4);
  s.thrown = true; s.spin = -1;
  const v = 4.05, a = 0.045; s.vx = Math.sin(a) * v; s.vy = Math.cos(a) * v; sh.active = s.id;
  phase = 'run'; sweepKey = true; spaceArmed = true;
  say(null, 'Your stone. Hold to sweep it home past her guard.', null, false);
  $('note').hidden = false;
  hud();
  cam.y = houseCam();
  // keep the camera on the house for the picture
}

if (DEBUG) {
  window.bs = {
    get m() { return m; }, get phase() { return phase; }, get plan() { return plan; }, get L() { return L; }, get pv() { return pv; }, get geo() { return geo; },
    set hold(v) { hold = v; }, get hold() { return hold; },
    ff(sec, dt = 1 / 30) { for (let t = 0; t < sec; t += dt) tick(dt); draw(); return phase; },
    throwNow, setRing, setWeight, startMatch, startLesson, ladder, title,
    sweep(v) { sweepKey = !!v; },
    get cam() { return cam.y; }, sweeping, rivals: G.RIVALS, G, get aiPlan() { return aiPlan; }, get aiBroom() { return aiBroom; },
  };
}

// ------------------------------------------------------------------ go

layout();
if (DEMO) { demo(); }
else title();
layout();
requestAnimationFrame(frame);
window.toyboxReady?.();
