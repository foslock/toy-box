import { Game, Bot, PAGES, UNITS, UNIT_ORDER, FOES, COLS } from './game.js';
import * as A from './art.js';
import * as S from './sound.js';

const $ = id => document.getElementById(id);
const cv = $('cv'), ctx = cv.getContext('2d');
const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo'), DEBUG = qs.has('debug');
const { C, toRoman } = A;

// ---------------------------------------------------------------- save
let save = { unlocked: 1, stars: {}, lesson: false };
try { Object.assign(save, JSON.parse(localStorage.getItem('drollery-save') || '{}')); } catch {}
const persist = () => { try { localStorage.setItem('drollery-save', JSON.stringify(save)); } catch {} };

// ---------------------------------------------------------------- state
let mode = 'title';            // title | play | lesson
let g = null, bot = null, pageDef = null;
let selected = null, cursor = { lane: 1, col: 1, show: false }, hover = null, drag = null;
let paused = true, speed = 1, cardOpen = false, endTimer = 0, endShown = false;
let parts = [], shake = 0, banner = null, flash = {}, lastBite = 0, lagT = 0;
let lesson = null;
let L = null, pageImg = null, boardImg = null, boardKey = '';
let W = 0, H = 0, dpr = 1, coachOn = false;

// ---------------------------------------------------------------- the lesson
const LESSON_PAGE = { id: 0, name: 'The Lesson', lanes: 3, ink: 50, units: ['monk'], foes: { snail: 1 }, dur: 60, count: 0, waves: 1, sub: 'Old Brother Anselm explains' };
const STEPS = [
  { text: () => `<b>Snails</b> creep in from the right-hand margin to eat the page. Ink buys helpers.<small>Tap the <b>Scribe</b> below, then tap a square on the left.</small>`,
    enter: g => { g.ink = 50; }, done: g => g.units.some(u => u.type === 'monk'),
    hint: () => selected === 'monk' ? { cell: [1, 0] } : { card: 'monk' } },
  { text: () => `Scribes fill an inkwell now and then, and ink drips from the quill.<small><b>Tap the blots</b> to collect them. (C is a hundred: ink is counted in Roman numerals.)</small>`,
    enter: g => { g.ink = 0; [[2.2, .5], [3.4, 1.2], [4.6, .4], [5.8, 1.5]].forEach(([x, y]) => g.addBlot(x, y)); }, done: g => g.ink >= 100,
    hint: () => { const b = g.blots.find(b => !b.taken); return b ? { blot: b } : null; } },
  { text: () => lesson.placed.has('bow') ? `Watch it fall. Each bolt is a small hurt, so a snail takes a while.` : `A snail! The <b>Crossbowman</b> shoots down his own line.<small>Tap him, then tap a square in the snail's line.</small>`,
    enter: g => { g.cool.bow = 0; g.ink = Math.max(g.ink, 100); g.spawnFoe('snail', 1); },
    done: g => lesson.placed.has('bow') && g.alive() === 0,
    hint: () => lesson.placed.has('bow') ? null : selected === 'bow' ? { cell: [1, 2] } : { card: 'bow' } },
  { text: () => lesson.placed.has('knight') ? `The Knight holds the helmet in place while the bolts do their work.` : `<b>Helmeted</b> snails shrug off many bolts. A <b>Knight</b> holds the line, and strikes what he stands before.<small>Put him ahead of the Crossbowman.</small>`,
    enter: g => { g.cool.knight = 0; g.ink = Math.max(g.ink, 75); g.spawnFoe('helmet', 1); },
    done: g => lesson.placed.has('knight') && g.alive() === 0,
    hint: () => lesson.placed.has('knight') ? null : selected === 'knight' ? { cell: [1, 4] } : { card: 'knight' } },
  { text: () => lesson.placed.has('hare') ? `Boom. He takes the line above and below, too.` : `A crowd! The <b>Killer Hare</b> goes off once, with a bang, across three lines.<small>Set him down just ahead of the snails.</small>`,
    enter: g => { g.cool.hare = 0; g.ink = Math.max(g.ink, 150); [[0, 6.2], [1, 6.7], [2, 6.4], [1, 7.4]].forEach(([l, x]) => { const f = g.spawnFoe('snail', l); f.x = x; }); },
    done: g => lesson.placed.has('hare') && g.alive() === 0,
    hint: () => lesson.placed.has('hare') ? null : selected === 'hare' ? { cell: [1, 5] } : { card: 'hare' } },
];

// ---------------------------------------------------------------- layout
function layout() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const lanes = g ? g.lanes : 5, short = H < 460;
  const trayH = short ? 60 : 88, topH = 60 + (coachOn ? (short ? 44 : 58) : 0), bd = 14;
  const avail = H - topH - trayH - 20;
  let cw = Math.floor((W - 2 * bd - 8) / 8.8), ch = Math.min(cw * (cw < 60 ? 1.9 : 1.4), avail / lanes);
  cw = Math.min(cw, Math.floor(ch * 1.25)); ch = Math.floor(ch);
  const stripW = Math.round(cw * .8), total = stripW + cw * COLS;
  const x0 = Math.round((W - total) / 2 + stripW), y0 = Math.round(topH + (avail - ch * lanes) / 2 + 4);
  const cardW = Math.min(104, (W - 2 * bd - 8 - 24) / 4), cardH = trayH - 14, ty = H - bd - cardH - 6;
  L = { W, H, dpr, lanes, cw, ch, stripW, x0, y0, s: Math.min(cw * (cw < 60 ? 1.25 : 1), ch * 1.02), tray: { y: ty, w: cardW, h: cardH }, topH, bd };
  pageImg = A.bakePage(W, H, dpr); boardImg = A.bakeBoard(L);
  boardKey = lanes + ':' + W + ':' + H + ':' + coachOn;
}
addEventListener('resize', () => { if (L) layout(); });

const cellOf = (x, y) => {
  const col = Math.floor((x - L.x0) / L.cw), lane = Math.floor((y - L.y0) / L.ch);
  return (g && col >= 0 && col < COLS && lane >= 0 && lane < g.lanes) ? { lane, col } : null;
};
const cardList = () => g ? UNIT_ORDER.filter(k => g.cool.hasOwnProperty(k)) : [];
const cardRect = i => { const n = cardList().length; return { x: (W - (L.tray.w * n + 8 * (n - 1))) / 2 + i * (L.tray.w + 8), y: L.tray.y, w: L.tray.w, h: L.tray.h }; };
const cardAt = (x, y) => { const l = cardList(); for (let i = 0; i < l.length; i++) { const r = cardRect(i); if (x >= r.x - 3 && x <= r.x + r.w + 3 && y >= r.y - 10 && y <= r.y + r.h + 10) return l[i]; } return null; };
const feetY = lane => L.y0 + lane * L.ch + L.ch * .93;

// ---------------------------------------------------------------- starting things
function begin(kind, arg) {
  closeCard(); endShown = false; endTimer = 0; selected = null; drag = null; parts = []; banner = null; flash = {}; lesson = null; speed = 1; $('fastBtn').classList.remove('on');
  if (kind === 'lesson') {
    mode = 'lesson'; pageDef = LESSON_PAGE; g = new Game(LESSON_PAGE, { noSpawn: true, noDrip: true, ink: 50, foeSpeed: 3 });
    lesson = { i: 0, entered: false, pause: 0, placed: new Set() }; bot = null; coachOn = true;
  } else if (kind === 'page') {
    mode = 'play'; pageDef = PAGES[arg - 1]; g = new Game(pageDef, { seed: (Math.random() * 1e6) | 0 }); bot = null; coachOn = false;
  } else {   // attract: a bot sets the page
    mode = 'title'; pageDef = PAGES[2]; g = new Game(pageDef, { seed: 11 }); bot = new Bot(g, { skill: 1, lag: .6 }); coachOn = false;
    if (arg) { for (let i = 0; i < arg * 30; i++) { bot.tick(1 / 30); g.step(1 / 30); g.events.length = 0; } }
  }
  $('hud').hidden = mode === 'title';
  $('coach').hidden = !coachOn;
  $('hname').querySelector('b').textContent = mode === 'lesson' ? 'The Lesson' : pageDef.name;
  $('hname').querySelector('i').textContent = mode === 'lesson' ? 'Brother Anselm explains' : 'Folio ' + toRoman(pageDef.id);
  lastInk = -1; layout(); paused = false; cursor = { lane: Math.min(1, g.lanes - 1), col: 1, show: false };
}

// ---------------------------------------------------------------- cards
function openCard(html, cls = '') {
  const c = $('card'); c.className = 'card ' + cls; c.innerHTML = html; c.scrollTop = 0;
  $('shade').hidden = false; cardOpen = true; paused = true;
  const b = c.querySelector('.btn.main') || c.querySelector('.btn'); if (b) setTimeout(() => b.focus({ preventScroll: true }), 30);
}
function closeCard() { $('shade').hidden = true; cardOpen = false; if (mode !== 'title') paused = false; }
const starsHtml = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;

function showTitle() {
  mode = 'title'; if (!bot) begin('attract', 20); $('hud').hidden = true; $('coach').hidden = true; coachOn = false;
  const done = save.lesson;
  const next = Math.min(save.unlocked, PAGES.length);
  openCard(`<h1>Drollery</h1><p class="sub">Snails are eating the Gospel. The margins have other ideas.</p>
    <div class="row">${done
      ? `<button class="btn main" data-do="page" data-n="${next}">Carry on: Folio ${toRoman(next)}</button><button class="btn" data-do="pages">The Folios</button><button class="btn quiet" data-do="lesson">The Lesson again</button>`
      : `<button class="btn main" data-do="lesson">Begin with the Lesson</button><button class="btn quiet" data-do="pages">The Folios</button>`}</div>
    <p class="keys">Tap a helper, then a square. Tap ink blots to collect them.<br>Keys: 1-4 choose, arrows move, Space places or collects.</p>`, 'wide');
  paused = false;
}
function showPages() {
  const rows = PAGES.map(p => {
    const open = p.id <= save.unlocked, st = save.stars[p.id] || 0;
    return `<button class="pg ${open ? '' : 'lock'}" ${open ? '' : 'disabled'} data-do="page" data-n="${p.id}"><span class="n">${toRoman(p.id)}</span><span><b>${p.name}</b><i>${p.sub}</i></span>${st ? starsHtml(st) : ''}</button>`;
  }).join('');
  openCard(`<h2>The Folios</h2><div class="pages">${rows}</div><div class="row"><button class="btn quiet" data-do="${mode === 'title' ? 'title' : 'back'}">${mode === 'title' ? 'Back' : 'Back to the page'}</button></div>`);
}
function showMenu() {
  if (mode === 'title') return;
  openCard(`<h2>Paused</h2><p class="sub">${mode === 'lesson' ? 'The Lesson' : 'Folio ' + toRoman(pageDef.id) + ': ' + pageDef.name}</p><div class="row">
    <button class="btn main" data-do="resume">Carry on</button>
    <button class="btn" data-do="${mode === 'lesson' ? 'lesson' : 'restart'}">Start this ${mode === 'lesson' ? 'lesson' : 'folio'} again</button>
    ${mode === 'lesson' ? '<button class="btn quiet" data-do="skip">Skip the lesson</button>' : '<button class="btn quiet" data-do="pages">The Folios</button>'}
    <button class="btn quiet" data-do="title">Title</button></div>`, 'wide');
}
function showEnd(won) {
  endShown = true;
  if (mode === 'lesson') {
    if (won) { save.lesson = true; persist(); openCard(`<h2>Lesson done</h2><p>That is the whole craft. If a snail reaches the margin, the pumice stone rolls it away, once. A second time and the page is spoiled.</p><p class="nums">Nothing here costs anything but ink. Mind the cooldowns, and keep a Scribe or two.</p><div class="row"><button class="btn main" data-do="page" data-n="1">To the first folio</button><button class="btn quiet" data-do="lesson">The lesson again</button></div>`); S.win(); }
    else { openCard(`<h2>Spoiled!</h2><p>A snail reached the margin. Let us try the lesson again.</p><div class="row"><button class="btn main" data-do="lesson">Again</button></div>`); S.lose(); }
    return;
  }
  if (won) {
    const st = g.stars(); save.stars[pageDef.id] = Math.max(save.stars[pageDef.id] || 0, st);
    const last = pageDef.id >= PAGES.length; save.unlocked = Math.max(save.unlocked, Math.min(PAGES.length, pageDef.id + 1)); persist();
    const msg = st === 3 ? 'Not a single snail reached the margin.' : st === 2 ? 'The pumice stone was needed once.' : 'The pumice stone was needed more than once. The page is saved, but only just.';
    openCard(`<h2>${last ? 'Explicit' : 'Folio saved'}</h2><p>${starsHtml(st)}</p><p>${last ? 'The Great Snail is no more, and the book is finished. ' : ''}${msg}</p>
      <div class="row">${last ? '' : `<button class="btn main" data-do="page" data-n="${pageDef.id + 1}">Next folio</button>`}<button class="btn ${last ? 'main' : ''}" data-do="restart">${last ? 'Illuminate it again' : 'Do this one again'}</button><button class="btn quiet" data-do="pages">The Folios</button></div>`);
    S.win();
  } else {
    openCard(`<h2>Spoiled!</h2><p>The snails have reached the margin twice in one line, and the page is eaten.</p><p class="sub">${hintForLoss()}</p><div class="row"><button class="btn main" data-do="restart">Try again</button><button class="btn quiet" data-do="pages">The Folios</button></div>`);
    S.lose();
  }
}
function hintForLoss() {
  const sc = g.units.filter(u => u.type === 'monk').length;
  if (sc < 2) return 'Tip: two or three Scribes early make every later helper cheaper.';
  if (g.units.filter(u => u.type === 'knight').length === 0 && g.cool.knight !== undefined) return 'Tip: a Knight in front of the crossbowmen buys them time.';
  return 'Tip: a Killer Hare is best set down where several snails have bunched.';
}

$('card').addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b) return; S.unlock(); S.pick();
  const d = b.dataset.do, n = +b.dataset.n;
  if (d === 'lesson') begin('lesson');
  else if (d === 'page') begin('page', n);
  else if (d === 'pages') showPages();
  else if (d === 'title') { bot = null; showTitle(); }
  else if (d === 'resume' || d === 'back') { closeCard(); if (endShown && g.status !== 'play') showEnd(g.status === 'won'); }
  else if (d === 'restart') begin('page', pageDef.id);
  else if (d === 'skip') { save.lesson = true; persist(); begin('page', 1); }
});
$('menuBtn').addEventListener('click', () => { S.unlock(); if (cardOpen) { if (!endShown) closeCard(); } else showMenu(); });
$('fastBtn').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('fastBtn').classList.toggle('on', speed === 2); });
const syncMute = () => { $('muteBtn').classList.toggle('on', S.isMuted()); $('wave').style.display = S.isMuted() ? 'none' : ''; };
$('muteBtn').addEventListener('click', () => { S.unlock(); S.setMuted(!S.isMuted()); syncMute(); });
syncMute();

// ---------------------------------------------------------------- input
const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function tryPlace(type, lane, col) {
  const why = g.place(type, lane, col);
  if (why) { S.nope(); flash[type] = { t: performance.now(), why }; return false; }
  return true;
}
function blotAt(x, y) {
  let best = null, bd = Math.max(30, L.cw * .55);
  for (const b of g.blots) { if (b.taken) continue; const p = blotPos(b); const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = b; } }
  return best;
}
cv.addEventListener('pointerdown', e => {
  S.unlock(); if (cardOpen || !g || mode === 'title') return;
  const p = pos(e); hover = cellOf(p.x, p.y);
  const b = blotAt(p.x, p.y);
  if (b) { g.collect(b.id); return; }
  const k = cardAt(p.x, p.y);
  if (k) { selected = (selected === k && e.pointerType !== 'mouse') ? null : k; S.pick(); drag = { type: k, x: p.x, y: p.y, moved: false, id: e.pointerId }; try { cv.setPointerCapture(e.pointerId); } catch {} return; }
  const c = cellOf(p.x, p.y);
  if (c && selected) { if (tryPlace(selected, c.lane, c.col)) selected = null; }
  else if (selected) selected = null;
});
cv.addEventListener('pointermove', e => {
  if (!L) return; const p = pos(e);
  hover = cellOf(p.x, p.y); if (e.pointerType === 'mouse') cursor.show = false;
  if (drag && e.pointerId === drag.id) { if (Math.hypot(p.x - drag.x, p.y - drag.y) > 10) drag.moved = true; drag.px = p.x; drag.py = p.y; }
});
const endDrag = e => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = pos(e); const d = drag; drag = null;
  if (d.moved && g && !cardOpen) { const c = cellOf(p.x, p.y); if (c) { if (tryPlace(d.type, c.lane, c.col)) selected = null; } else selected = d.type; }
};
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) drag = null; });
cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = null; });
cv.addEventListener('contextmenu', e => e.preventDefault());

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  S.unlock();
  if (cardOpen) {
    if (k === 'Enter' || k === ' ') {
      const f = document.activeElement; const b = (f && f.closest && f.closest('#card') && (f.matches('.btn,.pg') ? f : null)) || $('card').querySelector('.btn.main') || $('card').querySelector('.btn');
      if (b) { e.preventDefault(); b.click(); }
    } else if (k === 'Escape' && mode !== 'title' && !endShown) { e.preventDefault(); closeCard(); }
    return;
  }
  if (!g || mode === 'title') return;
  const list = cardList();
  if (k >= '1' && k <= '9' && list[+k - 1]) { selected = list[+k - 1]; S.pick(); e.preventDefault(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
    e.preventDefault(); cursor.show = true; hover = null;
    if (k === 'ArrowLeft') cursor.col = Math.max(0, cursor.col - 1); if (k === 'ArrowRight') cursor.col = Math.min(COLS - 1, cursor.col + 1);
    if (k === 'ArrowUp') cursor.lane = Math.max(0, cursor.lane - 1); if (k === 'ArrowDown') cursor.lane = Math.min(g.lanes - 1, cursor.lane + 1);
  } else if (k === 'Enter' || k === ' ') {
    e.preventDefault(); cursor.show = true;
    if (selected) { if (tryPlace(selected, cursor.lane, cursor.col)) selected = null; } else g.collectAll();
  } else if (k === 'c' || k === 'C') g.collectAll();
  else if (k === 'Escape') { if (selected) selected = null; else showMenu(); }
  else if (k === 'p' || k === 'P') showMenu();
  else if (k === 'f' || k === 'F') $('fastBtn').click();
  else if (k === 'm' || k === 'M') $('muteBtn').click();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && g && mode !== 'title' && !cardOpen && !endShown) showMenu(); });

// ---------------------------------------------------------------- frame logic
const blotPos = b => {
  const age = g.t - b.born, bx = L.x0 + b.x * L.cw, by = L.y0 + b.y * L.ch + L.ch * .4;
  let x = bx, y = by;
  if (b.from === 'sky') { const k = Math.min(1, age / .7); y = by - (1 - k * k) * L.ch * 1.4; }
  else { const k = Math.min(1, age / .45); y = by - Math.sin(k * Math.PI) * L.ch * .5; }
  if (b.taken) {
    const r = $('inkIcon').getBoundingClientRect(), k = 1 - b.taken / .35, e = k * k;
    x += (r.left + r.width / 2 - x) * e; y += (r.top + r.height / 2 - y) * e;
  }
  return { x, y };
};
function spark(x, y, n, colors, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 7, v = (o.v || 60) * (.3 + Math.random());
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 30), life: 0, max: (o.life || .7) * (.6 + Math.random() * .6), c: colors[i % colors.length], r: (o.r || 2.4) * (.6 + Math.random() * .8), rot: Math.random() * 7 });
  }
  if (parts.length > 500) parts.splice(0, parts.length - 500);
}
const fx = f => L.x0 + f.x * L.cw;
function handleEvents() {
  for (const ev of g.events) {
    const lanePt = (lane, x) => ({ x: L.x0 + x * L.cw, y: feetY(lane) - L.s * .3 });
    switch (ev.type) {
      case 'place': { const u = ev.unit; const p = lanePt(u.lane, u.col + .5); spark(p.x, p.y + L.s * .25, 8, [C.gold2, C.vellum3], { v: 50, r: 2 }); S.place(); if (lesson) lesson.placed.add(u.type); break; }
      case 'collect': S.collect(); break;
      case 'shoot': S.shoot(); break;
      case 'hit': { const f = ev.foe, p = lanePt(f.lane, f.x); spark(p.x, p.y, 3, [C.verm, C.gold2], { v: 40, r: 1.8, life: .35 }); S.hit(); break; }
      case 'swing': S.swing(); break;
      case 'die': { const f = ev.foe, p = lanePt(f.lane, f.x); spark(p.x, p.y, f.type === 'great' ? 40 : 12, [C.gold2, C.gold, C.cream], { v: f.type === 'great' ? 140 : 70, r: 2.6, up: 50, life: 1 }); if (f.type === 'helmet') spark(p.x, p.y, 4, [C.iron], { v: 60 }); S.die(); if (f.type === 'great') shake = 14; break; }
      case 'boom': { const u = ev.unit; parts.push({ burst: 1, x: L.x0 + (u.col + .5) * L.cw, y: feetY(u.lane) - L.s * .35, life: 0, max: .7 }); shake = Math.max(shake, 8); S.boom(); break; }
      case 'eaten': { const u = ev.unit, p = lanePt(u.lane, u.col + .5); spark(p.x, p.y, 14, [C.ink, C.ink2, C.verm], { v: 70, up: 20 }); S.nope(); break; }
      case 'mower': S.mower(); banner = { text: 'The pumice rolls!', t: 0 }; break;
      case 'foe': if (ev.foe.type === 'great') banner = { text: 'The Great Snail approaches', t: 0 }; break;
      case 'lost': shake = 10; break;
    }
  }
  g.events.length = 0;
}
let flagIdx = 0;
function update(dt) {
  if (!g) return;
  if (!paused || mode === 'title') {
    // the lesson's script
    if (lesson && g.status === 'play') {
      const st = STEPS[lesson.i];
      if (!lesson.entered) { lesson.entered = true; st.enter(g); $('coach').innerHTML = st.text(); lesson.txt = st.text(); }
      else {
        const txt = st.text(); if (txt !== lesson.txt) { lesson.txt = txt; $('coach').innerHTML = txt; }
        if (st.done(g)) { lesson.pause += dt; if (lesson.pause > 1.3) { lesson.i++; lesson.entered = false; lesson.pause = 0; lesson.placed = new Set(); S.step(); if (lesson.i >= STEPS.length) { g.status = 'won'; } } }
        else lesson.pause = 0;
      }
    }
    let rem = dt * (mode === 'title' ? 1.6 : speed);
    while (rem > 1e-6) {
      const h = Math.min(rem, 1 / 40); rem -= h;
      if (bot) bot.tick(h);
      const wasT = g.t; g.step(h);
      if (g.sched.flags) for (const ft of g.sched.flags) if (wasT < ft && g.t >= ft) banner = { text: 'A wave approaches', t: 0 };
      handleEvents();
    }
    if (g.foes.some(f => f.eating && f.hp > 0) && performance.now() - lastBite > 260) { lastBite = performance.now(); S.bite(); }
    if (mode === 'title' && g.status !== 'play') { bot = new Bot((g = new Game(pageDef, { seed: (Math.random() * 1e6) | 0 })), { skill: 1, lag: .6 }); }
    if (mode !== 'title' && g.status !== 'play' && !endShown) {
      endTimer += dt;
      if (endTimer > (g.status === 'won' ? 1.4 : 1.1)) { showEnd(g.status === 'won'); }
    }
  }
  for (const p of parts) { p.life += dt; if (!p.burst) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; p.vx *= .985; } }
  parts = parts.filter(p => p.life < p.max);
  shake = Math.max(0, shake - dt * 30);
  if (banner) { banner.t += dt; if (banner.t > 2.4) banner = null; }
}

// ---------------------------------------------------------------- drawing
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function sprite(x, y, s, fn, alpha = 1, rot = 0) { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(s, s); ctx.globalAlpha = alpha; fn(); ctx.restore(); }

function draw(now) {
  const T = now / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(pageImg, 0, 0, W, H);
  if (!g) return;
  ctx.save();
  if (shake > .1) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  ctx.drawImage(boardImg, 0, 0, W, H);

  const s = L.s;
  // progress, a gilded line under the top bar
  if (mode !== 'title') {
    const px = 20, pw = W - 40;
    ctx.fillStyle = 'rgba(42,29,20,.25)'; ctx.fillRect(px, 57, pw, 3);
    const k = g.total ? Math.min(1, g.killed / g.total) : (lesson ? lesson.i / STEPS.length : 0);
    ctx.fillStyle = C.verm; ctx.fillRect(px, 57, pw * k, 3);
  }

  // selection helpers on the board
  const showHints = selected && !cardOpen;
  if (showHints) {
    ctx.fillStyle = 'rgba(217,169,51,.16)';
    for (let l = 0; l < g.lanes; l++) for (let c = 0; c < COLS; c++) if (!g.units.some(u => u.lane === l && u.col === c)) ctx.fillRect(L.x0 + c * L.cw + 2, L.y0 + l * L.ch + 2, L.cw - 4, L.ch - 4);
  }
  const hc = hover || (cursor.show ? cursor : null);
  if (hc && !cardOpen) {
    const x = L.x0 + hc.col * L.cw, y = L.y0 + hc.lane * L.ch;
    ctx.strokeStyle = selected ? C.verm : 'rgba(42,29,20,.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.strokeRect(x + 2, y + 2, L.cw - 4, L.ch - 4); ctx.setLineDash([]);
    if (selected && !g.units.some(u => u.lane === hc.lane && u.col === hc.col)) sprite(x + L.cw / 2, feetY(hc.lane), s, () => A.unit(ctx, { type: selected, id: 1, hit: 0, fuse: .7 }, T, g.t), .5);
  }

  // the lanes, back to front
  for (let l = 0; l < g.lanes; l++) {
    const m = g.mowers[l];
    if (m.state === 'ready') sprite(L.x0 - L.stripW / 2, feetY(l) - s * .1, s * .85, () => A.pumice(ctx, {}));
    else if (m.state === 'run') {
      const px = L.x0 + m.x * L.cw; sprite(px, feetY(l) - s * .1, s * 1.15, () => A.pumice(ctx, { rot: m.x * 3 }));
      if (Math.random() < .5) spark(px, feetY(l) - s * .15, 1, [C.vellum3, C.ink2], { v: 30, r: 2.2, life: .5 });
    } else sprite(L.x0 - L.stripW / 2, feetY(l) - s * .1, s * .7, () => A.pumice(ctx, { spent: 1 }), .4);

    for (const u of g.units) if (u.lane === l) {
      const age = g.t - u.born, k = Math.min(1, age / .28), sc = k < 1 ? .5 + k * .5 + Math.sin(k * Math.PI) * .12 : 1;
      sprite(L.x0 + (u.col + .5) * L.cw, feetY(l), s * sc, () => A.unit(ctx, u, T, g.t));
    }
    for (const f of g.foes) if (f.lane === l) {
      const o = { wob: f.wob, hit: f.hit > 0, eating: f.eating }, big = FOES[f.type].big;
      if (f.hp <= 0) {
        const a = (g.t - (f.dying ?? 0)) / .6;
        if (f.rolled) sprite(fx(f), feetY(l), s * big, () => { ctx.scale(1, .3 + .7 * (1 - a)); A.foe(ctx, f.type, T, { ...o, hit: 1 }); }, 1 - a);
        else sprite(fx(f), feetY(l) - a * s * .5, s * big * (1 + a * .2), () => A.foe(ctx, f.type, T, { ...o, hit: 1 }), 1 - a, a * .25);
      } else {
        sprite(fx(f), feetY(l) + Math.sin(T * 3 + f.wob) * s * .01, s * big, () => A.foe(ctx, f.type, T, o));
        if (f.type === 'great') {
          const bw = s * 1.6, bx = fx(f) - bw / 2, by = feetY(l) - s * big * 1.0;
          ctx.fillStyle = 'rgba(42,29,20,.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 8); ctx.fillStyle = C.verm; ctx.fillRect(bx, by, bw * Math.max(0, f.hp / f.max), 4);
        }
      }
    }
    for (const b of g.bolts) if (b.lane === l) sprite(L.x0 + b.x * L.cw, feetY(l) - s * .4, s * 1.2, () => A.bolt(ctx));
  }

  // the Hare's bang, and the particles
  for (const p of parts) {
    if (p.burst) { sprite(p.x, p.y, L.cw, () => A.burst(ctx, p.life / p.max, 1)); continue; }
    const a = 1 - p.life / p.max; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + p.life * 6); ctx.fillRect(-p.r, -p.r * .6, p.r * 2, p.r * 1.2); ctx.restore(); ctx.globalAlpha = 1;
  }

  // ink blots on top
  for (const b of g.blots) {
    const p = blotPos(b), left = b.life - (g.t - b.born);
    if (!b.taken && left < 3 && Math.floor(left * 6) % 2 === 0) continue;
    sprite(p.x, p.y, Math.min(L.cw, 52) * 1.0, () => A.blot(ctx, T, { seed: b.id }), b.taken ? b.taken / .35 : 1);
  }
  ctx.restore();

  // the tray
  const list = cardList();
  for (let i = 0; i < list.length; i++) drawCard(list[i], i, T);
  if (drag && drag.moved && drag.px !== undefined) sprite(drag.px, drag.py + s * .3, s, () => A.unit(ctx, { type: drag.type, id: 1, hit: 0, fuse: .7 }, T, g.t), .8);

  // the manicule that points the way in the lesson
  if (lesson && g.status === 'play' && !cardOpen && lesson.entered && !(STEPS[lesson.i].done(g))) {
    const h = STEPS[lesson.i].hint(); if (h) {
      let x, y, rot = 0;
      if (h.card) { const i = list.indexOf(h.card), r = cardRect(i); x = r.x + r.w / 2; y = r.y - 14; rot = -Math.PI / 2; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(L.cw * .9, L.cw * .9); ctx.translate(0, 0); A.manicule(ctx, T); ctx.restore(); }
      else if (h.cell) { x = L.x0 + (h.cell[1] + .5) * L.cw; y = feetY(h.cell[0]) - s * .3; ctx.fillStyle = 'rgba(200,50,31,.22)'; ctx.fillRect(L.x0 + h.cell[1] * L.cw + 2, L.y0 + h.cell[0] * L.ch + 2, L.cw - 4, L.ch - 4); sprite(x - L.cw * .55, y, L.cw * .9, () => A.manicule(ctx, T)); }
      else if (h.blot) { const p = blotPos(h.blot); sprite(p.x - L.cw * .7, p.y, L.cw * .9, () => A.manicule(ctx, T)); }
    }
  }

  // banners
  if (banner) {
    const k = banner.t / 2.4, a = k < .12 ? k / .12 : k > .8 ? (1 - k) / .2 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = 'center'; ctx.font = `700 ${Math.round(Math.min(42, W / 11))}px "UnifrakturCook", serif`;
    const y = L.y0 + L.lanes * L.ch / 2; ctx.lineWidth = 6; ctx.strokeStyle = C.cream; ctx.lineJoin = 'round'; ctx.strokeText(banner.text, W / 2, y); ctx.fillStyle = C.verm2; ctx.fillText(banner.text, W / 2, y); ctx.restore();
  }
}

function drawCard(type, i, T) {
  const r = cardRect(i), d = UNITS[type], sel = selected === type;
  const y = r.y - (sel ? 7 : 0), cool = g.cool[type], afford = g.ink >= d.cost;
  const fl = flash[type], shakeX = fl && performance.now() - fl.t < 300 ? Math.sin((performance.now() - fl.t) / 20) * 4 : 0;
  ctx.save(); ctx.translate(shakeX, 0);
  if (sel) { ctx.shadowColor = C.gold2; ctx.shadowBlur = 14; }
  rr(ctx, r.x, y, r.w, r.h, 6); ctx.fillStyle = C.cream; ctx.fill(); ctx.shadowBlur = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = sel ? C.verm : C.lapis; ctx.stroke();
  rr(ctx, r.x + 3, y + 3, r.w - 6, r.h - 6, 4); ctx.lineWidth = 1.4; ctx.strokeStyle = C.gold; ctx.stroke();
  const tiny = r.h < 56, sc = tiny ? r.h * .74 : Math.min(r.w * .6, r.h * .5);
  sprite(tiny ? r.x + r.w * .6 : r.x + r.w / 2, y + (tiny ? r.h * .9 : r.h * .66), sc, () => A.unit(ctx, { type, id: 1, hit: 0, fuse: .7 }, T, 0), afford && !cool ? 1 : .55);
  // name and cost
  ctx.textAlign = 'center'; ctx.fillStyle = C.ink; ctx.font = `400 ${r.h < 56 ? 11 : 13}px "IM Fell English SC", serif`;
  if (r.h >= 56) ctx.fillText(d.name.toUpperCase().replace('KILLER ', ''), r.x + r.w / 2, y + r.h - 5);
  ctx.textAlign = 'left'; ctx.font = `400 ${r.h < 56 ? 15 : 17}px "IM Fell English SC", serif`; ctx.fillStyle = afford ? C.lapis2 : C.verm;
  ctx.fillText(A.toRoman(d.cost), r.x + 6, y + 17);
  ctx.textAlign = 'right'; ctx.font = '12px "IM Fell English", serif'; ctx.fillStyle = 'rgba(42,29,20,.5)'; ctx.fillText(String(i + 1), r.x + r.w - 6, y + 15);
  if (cool > 0) { const k = cool / d.cool; ctx.fillStyle = 'rgba(30,24,60,.5)'; rr(ctx, r.x + 3, y + 3, r.w - 6, (r.h - 6) * k, 3); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- hud
let lastInk = -1;
function hud() {
  if (!g || mode === 'title') return;
  const v = Math.floor(g.ink);
  if (v !== lastInk) { lastInk = v; $('inkR').textContent = A.toRoman(v); $('inkA').textContent = v; }
}

// ---------------------------------------------------------------- loop
let last = 0;
function frame(now) {
  const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
  if (L) { update(dt); hud(); draw(now); }
  requestAnimationFrame(frame);
}

async function boot() {
  try { await Promise.race([Promise.all(['400 20px "IM Fell English"', 'italic 20px "IM Fell English"', '400 20px "IM Fell English SC"', '700 20px "UnifrakturCook"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch {}
  if (DEMO) {
    begin('page', 3); bot = new Bot(g, { skill: 1, lag: .5 });
    for (let i = 0; i < 74 * 30; i++) { bot.tick(1 / 30); g.step(1 / 30); g.events.length = 0; }
    g.blots = g.blots.filter(b => g.t - b.born < 4); selected = null; flagIdx = 0;
  } else { begin('attract', 20); showTitle(); }
  if (DEBUG) window.dr = { get g() { return g; }, get lesson() { return lesson; }, get mode() { return mode; }, get L() { return L; }, begin, save, showEnd, STEPS, step: (sec) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { if (bot) bot.tick(1 / 30); g.step(1 / 30); handleEvents(); } }, blotPos, cardRect, cardAt, feetY };
  requestAnimationFrame(frame);
  window.toyboxReady?.();
}
boot();
