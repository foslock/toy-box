// Beacon: the page. Layout, input, cards, the lesson, and the per-frame drawing.
import * as G from './game.js';
import { bake, drawBoat, lanternPos, cross, mistBand, grain, INK, GOLD, VERM } from './art.js';
import { Sound } from './sound.js';

const qs = new URLSearchParams(location.search);
const DEMO = qs.has('demo'), DEBUG = qs.has('debug');
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const snd = new Sound();

const save = (() => { try { return JSON.parse(localStorage.getItem('beacon-save')) || {}; } catch { return {}; } })();
if (!Array.isArray(save.seals)) save.seals = [null, null, null, null, null];
const store = () => { try { localStorage.setItem('beacon-save', JSON.stringify(save)); } catch {} };

let mode = 'title';            // title | intro | play | pause | end | lesson | demo
let g = null, bot = null, nightIx = 0, pausedFrom = null;
let view = null, layers = { key: '' };
const beamCv = document.createElement('canvas');
let aim = null, dragging = false, hornPress = false;
const keys = { l: false, r: false };
let dawnK = 0, hold = false, lastClack = 0, clock = 0;
let lesson = null, lastKey = false;
addEventListener('keydown', () => { lastKey = true; }, true);
addEventListener('pointerdown', () => { lastKey = false; }, true);
const streaks = Array.from({ length: 34 }, (_, i) => ({ x: (i * 97) % 500, y: (i * 233) % 900, k: .6 + (i % 5) * .15 }));

// ---------------------------------------------------------------- layout

function reserveBottom() { return mode === 'lesson' && innerWidth < 760 ? 132 : 0; }
function chooseH() {
  const aw = innerWidth - 20, ah = innerHeight - 54 - 10 - reserveBottom();
  return Math.round(clamp(G.W * ah / aw, 600, 940));
}
function layout() {
  const vw = innerWidth, vh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
  const H = g ? g.H : chooseH();
  const top = 54, pad = 10, rb = reserveBottom();
  const s = Math.min((vw - pad * 2) / G.W, (vh - top - pad - rb) / H);
  const pw = G.W * s, ph = H * s;
  const ox = (vw - pw) / 2, oy = rb ? top + 2 : top + Math.max(0, (vh - top - pad - ph) / 2);
  view = { vw, vh, dpr, s, ox, oy, H, pw, ph };
  ensureLayers();
  placeHorn(); placeCoach();
  $('toast').style.top = (oy + 12) + 'px';
}
function ensureLayers() {
  if (!g) return;
  const px = view.s * view.dpr;
  const key = `${g.map.seed}|${g.H}|${px.toFixed(3)}|${g.map.rocks.length}`;
  if (key === layers.key) return;
  layers = { key, dark: bake(g.map, px, false), lit: bake(g.map, px, true) };
  beamCv.width = layers.lit.width; beamCv.height = layers.lit.height;
}
function placeHorn() {
  const h = $('horn');
  if (!g || !view) return;
  if (view.ox >= 92) {           // room beside the print: keep the button off the sea
    h.style.left = (view.ox + view.pw + 16) + 'px';
    h.style.top = (view.oy + view.ph - 72) + 'px';
    return;
  }
  const x = view.ox + 455 * view.s, y = view.oy + (g.H - 30) * view.s;
  h.style.left = Math.min(view.vw - 72, x - 32) + 'px';
  // stay on the print, so the lesson's note below it never covers the button
  h.style.top = Math.min(view.vh - 76, view.oy + view.ph - 68, y - 32) + 'px';
}
function placeCoach() {
  const c = $('coach');
  if (!view) return;
  if (view.ox >= 240) {
    const w = Math.min(320, view.ox - 26);
    Object.assign(c.style, { width: w + 'px', left: (view.ox - w - 16) + 'px', top: (view.oy + view.ph * .3) + 'px', bottom: '' });
  } else {
    const w = Math.min(440, view.vw - 20);
    Object.assign(c.style, { width: w + 'px', left: ((view.vw - w) / 2) + 'px', top: '', bottom: '8px' });
  }
}
addEventListener('resize', () => layout());

// ---------------------------------------------------------------- games

function startNight(i, seed) {
  nightIx = i;
  dawnK = 0;
  lesson = null;
  mode = 'intro';
  g = G.newGame({ night: i, H: chooseH(), seed: seed ?? (Date.now() % 100000) });
  layout();
  showIntro();
}
function startTitleBackdrop() {
  dawnK = 0;
  g = G.newGame({ night: 2, H: chooseH(), seed: 40 + Math.floor(Math.random() * 50), firstSpawn: .5 });
  bot = G.newBot(9);
  for (let k = 0; k < 30 * 18; k++) G.step(g, 1 / 30, G.botInput(g, bot, 1 / 30));
  g.events.length = 0;
  g.backdrop = true;
  nightIx = 2;
  layout();
}

// ---------------------------------------------------------------- input

function pointerAim(e) {
  if (!g || !view || (mode !== 'play' && mode !== 'lesson')) return;
  aim = G.aimAngle(g, (e.clientX - view.ox) / view.s, (e.clientY - view.oy) / view.s);
}
cv.addEventListener('pointerdown', (e) => {
  snd.init();
  dragging = true;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  pointerAim(e);
});
cv.addEventListener('pointermove', (e) => { if (dragging || e.pointerType === 'mouse') pointerAim(e); });
const up = () => { dragging = false; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('horn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); snd.init(); hornPress = true; });
$('horn').addEventListener('click', (e) => { if (e.detail === 0) hornPress = true; });   // keyboard activation
$('pauseBtn').addEventListener('click', () => { if (mode === 'play' || mode === 'lesson') pause(); });

addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;
  snd.init();
  const k = e.key;
  if (!$('veil').hidden) {
    if (k === 'Enter' || k === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      const f = document.activeElement;
      if (f && f.closest && f.closest('#card') && f.tagName === 'BUTTON') f.click();
      else $('card').querySelector('.btn')?.click();
    } else if ((k === 'Escape' || k === 'p') && mode === 'pause') { e.preventDefault(); resume(); }
    return;
  }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') { keys.l = true; aim = null; e.preventDefault(); }
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') { keys.r = true; aim = null; e.preventDefault(); }
  else if (k === ' ' || k === 'h' || k === 'H') { e.preventDefault(); if (!e.repeat) hornPress = true; }
  else if (k === 'Escape' || k === 'p' || k === 'P') { if (mode === 'play' || mode === 'lesson') pause(); }
});
addEventListener('keyup', (e) => {
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.l = false;
  if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.r = false;
});
addEventListener('blur', () => { keys.l = keys.r = false; dragging = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && (mode === 'play' || mode === 'lesson') && !DEBUG) pause(); });

function playerInput() {
  const inp = { horn: hornPress };
  hornPress = false;
  if (keys.l || keys.r) inp.turn = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  else if (aim != null) inp.target = aim;
  return inp;
}

// ---------------------------------------------------------------- cards

const LAMP = `<svg viewBox="0 0 30 30" fill="currentColor"><path d="M12 25l1.6-13h2.8L18 25z"/><rect x="11.5" y="8" width="7" height="3.2"/><path d="M11 8l4-4 4 4z"/><path d="M3 6l7 3.4v1L3 13zM27 6l-7 3.4v1L27 13z" opacity=".75"/><rect x="8" y="25" width="14" height="2.4"/></svg>`;
const stamps = (n, big) => `<div class="stamps${big ? ' big' : ''}">${[0, 1, 2].map(k => `<i class="stamp${n != null && k < n ? ' on' : ''}"></i>`).join('')}</div>`;

function card(html, buttons) {
  const c = $('card');
  c.innerHTML = html + (buttons.length ? `<div class="row">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div>` : '');
  c.querySelectorAll('.row .btn').forEach((el) => el.addEventListener('click', () => { snd.init(); buttons[+el.dataset.i].fn(); }));
  $('veil').hidden = false;
  $('veil').scrollTop = 0;
  if (lastKey) setTimeout(() => { if (!$('veil').hidden) c.querySelector('.row .btn')?.focus({ preventScroll: true }); }, 30);
}
function hideCard() { $('veil').hidden = true; }

function nextNight() {
  const i = save.seals.findIndex((s) => s == null);
  return i < 0 ? 4 : i;
}
function showTitle() {
  mode = 'title';
  $('hud').hidden = true; $('horn').hidden = true; $('coach').hidden = true;
  snd.setSea(.12);
  if (!g || !g.backdrop) startTitleBackdrop();
  const n = nextNight();
  const done = save.seals.every((s) => s != null);
  const list = G.NIGHTS.map((d, i) => {
    const open = i === 0 || save.seals[i - 1] != null;
    return `<button class="nightbtn" data-n="${i}" ${open ? '' : 'disabled'}><span class="n">${ROMAN[i]}</span><span class="t">${d.name.replace('The ', '')}<small>${d.sub}</small></span>${stamps(save.seals[i])}</button>`;
  }).join('');
  const buttons = save.lesson
    ? [{ label: done ? 'Play the fifth night again' : `Carry on: Night ${ROMAN[n]}`, cls: 'red', fn: () => startNight(n) }, { label: 'The lesson', cls: 'alt', fn: startLesson }]
    : [{ label: 'Begin with the lesson', cls: 'red', fn: startLesson }, { label: 'Skip to the first night', cls: 'alt', fn: () => startNight(0) }];
  card(`<div class="seal">${LAMP}</div><h1>Beacon</h1><div class="sub">Five nights keeping the light on the Point</div>
    <p>Boats come home in the dark and can't see the rocks. <b>A boat can only see its way while your lamp is on it.</b> Leave it in the dark and it holds its course, wherever that leads.</p>`, buttons);
  const row = $('card').querySelector('.row');
  row.insertAdjacentHTML('afterend', `<div class="nights">${list}</div>`);
  $('card').querySelectorAll('.nightbtn').forEach((b) => b.addEventListener('click', () => { snd.init(); startNight(+b.dataset.n); }));
}

function showIntro() {
  const d = G.NIGHTS[nightIx];
  $('hud').hidden = false; $('horn').hidden = false; $('coach').hidden = true;
  updateHud();
  card(`<div class="seal">${LAMP}</div><h2>${d.name}</h2><div class="sub">${d.sub}</div><p>${d.note}</p>
    <p class="keys">Drag anywhere and the lamp turns to face your finger. With a mouse, just point; or use ← →. Space or the red button sounds the horn.</p>`,
    [{ label: 'Light the lamp', cls: 'red', fn: () => { hideCard(); mode = 'play'; aim = null; snd.setSea(.2); } }, { label: 'Chart', cls: 'alt', fn: showTitle }]);
}

function pause() {
  if (mode !== 'play' && mode !== 'lesson') return;
  pausedFrom = mode; mode = 'pause';
  keys.l = keys.r = false;
  const sb = () => `Sound: ${snd.on ? 'on' : 'off'}`;
  card(`<h2>Paused</h2><div class="sub">${pausedFrom === 'lesson' ? 'The lesson' : G.NIGHTS[nightIx].name}</div>`,
    [{ label: 'Carry on', cls: 'red', fn: resume },
     { label: pausedFrom === 'lesson' ? 'Start the lesson over' : 'Start the night over', cls: 'alt', fn: () => pausedFrom === 'lesson' ? startLesson() : startNight(nightIx) },
     { label: 'Chart', cls: 'alt', fn: showTitle },
     { label: sb(), cls: 'alt', fn: () => { snd.toggle(); [...$('card').querySelectorAll('.btn')].pop().textContent = sb(); } }]);
}
function resume() { hideCard(); mode = pausedFrom || 'play'; if (document.activeElement?.id === 'pauseBtn') document.activeElement.blur(); }

function endNight(won) {
  mode = 'end';
  const d = G.NIGHTS[nightIx];
  if (won) {
    const s = G.seals(g);
    save.seals[nightIx] = Math.max(save.seals[nightIx] ?? 0, s);
    store();
    snd.dawn();
    const last = nightIx === G.NIGHTS.length - 1;
    const total = save.seals.reduce((a, b) => a + (b || 0), 0);
    setTimeout(() => {
      if (mode !== 'end') return;
      const stats = `<div class="stats"><span>Boats home</span><b>${g.home}</b><span>Cargo landed</span><b>${g.cargo}</b><span>Wrecks</span><b>${g.wrecks || 'none'}</b></div>`;
      if (last) {
        card(`<div class="seal">${LAMP}</div><h2>The season's end</h2><div class="sub">Dawn after the fifth night</div>${stamps(s, true)}${stats}
          <p>The mail is in, the herring are landed, and the harbourmaster sends up a ham. Your log holds <b>${total} of 15</b> seals.</p>`,
          [{ label: 'Chart', cls: 'red', fn: showTitle }, { label: 'Play this night again', cls: 'alt', fn: () => startNight(nightIx) }]);
      } else {
        card(`<h2>Dawn</h2><div class="sub">${d.name} is over</div>${stamps(s, true)}${stats}
          <p>${s === 3 ? 'Not a timber lost. The harbour is full.' : s === 2 ? 'One wreck on the rocks, and every other boat home.' : 'Two wrecks. A hard night, but the port stayed open.'}</p>`,
          [{ label: `On to Night ${ROMAN[nightIx + 1]}`, cls: 'red', fn: () => startNight(nightIx + 1) }, { label: 'Play it again', cls: 'alt', fn: () => startNight(nightIx) }, { label: 'Chart', cls: 'alt', fn: showTitle }]);
      }
    }, 2600);
  } else {
    setTimeout(() => {
      if (mode !== 'end') return;
      card(`<h2>The port is shut</h2><div class="sub">Three wrecks on ${d.name.toLowerCase()}</div>
        <p>The harbourmaster has closed the harbour until morning. ${g.home ? `${g.home} boat${g.home === 1 ? '' : 's'} got in before the third wreck.` : 'Not one boat got in.'}</p>
        <p class="keys">Watch for red crosses: each one is a boat in the dark about to strike. Hold the light on it until it turns, and save the horn for when two need you at once.</p>`,
        [{ label: 'Try the night again', cls: 'red', fn: () => startNight(nightIx) }, { label: 'Chart', cls: 'alt', fn: showTitle }]);
    }, 1400);
  }
}

// ---------------------------------------------------------------- toasts & hud

let toastT = 0;
function toast(msg, sec = 2.4) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); toastT = sec; }
const BOAT = (lost) => `<svg viewBox="0 0 22 16"><path d="M2 9h18l-3 5H5z" fill="${lost ? 'none' : '#221d18'}" stroke="#221d18" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 9V2l6 6z" fill="${lost ? 'none' : '#f1ead8'}" stroke="#221d18" stroke-width="1.3" stroke-linejoin="round"/>${lost ? '<path d="M3 3l16 11M19 3L3 14" stroke="#c4432b" stroke-width="2.6" stroke-linecap="round"/>' : ''}</svg>`;
let hudKey = '';
function updateHud() {
  if (!g) return;
  const name = g.scripted ? 'Lesson' : `Night ${ROMAN[nightIx]}`;
  const sub = g.scripted ? 'on the Point' : G.NIGHTS[nightIx].sub;
  const key = `${name}|${g.wrecks}|${g.home}|${sub}`;
  if (key !== hudKey) {
    hudKey = key;
    $('night').innerHTML = `${name}<small>${sub}</small>`;
    $('wrecks').innerHTML = [0, 1, 2].map((k) => BOAT(k < g.wrecks)).join('');
    $('home').innerHTML = `${g.home}<span>home</span>`;
  }
  $('clock').style.visibility = g.scripted ? 'hidden' : 'visible';
  $('wrecks').style.visibility = g.scripted ? 'hidden' : 'visible';
  $('moon').style.left = (clamp(g.t / g.def.len, 0, 1) * 100) + '%';
  const h = $('horn');
  h.style.setProperty('--cd', (g.hornCd / G.HORN_CD * 100).toFixed(1) + '%');
  h.classList.toggle('cool', g.hornCd > 0);
}

// ---------------------------------------------------------------- the lesson

function startLesson() {
  hideCard();
  mode = 'lesson';
  nightIx = 0; dawnK = 0;
  const H = chooseH();
  const sp = [{ x: 70, y: -18 }, { x: G.W + 18, y: H * .3 }, { x: -18, y: H * .34 }, { x: 420, y: -18 }];
  const M = { x: 340, y: H - 72 };
  const on = (s, t, r) => ({ x: s.x + (M.x - s.x) * t, y: s.y + (M.y - s.y) * t, r });
  const fixed = { spawns: sp, rocks: [on(sp[0], .45, 26), on(sp[1], .42, 24), on(sp[2], .4, 22), on(sp[3], .5, 24), { x: 110, y: H * .72, r: 17 }, { x: 290, y: H * .18, r: 16 }] };
  g = G.newGame({ night: 0, H, seed: 7, fixed, scripted: true, speedMul: .8 });
  g.beam = -Math.PI / 2;
  lesson = { step: -1, t: 0, swung: 0, last: g.beam, ships: [], horn: false, retry: 0 };
  $('hud').hidden = false; $('horn').hidden = false;
  layout();
  lessonGo(0);
}
const COACH = [
  ['The lamp', 'You keep the light on the Point. <b>Drag anywhere</b> and the lamp turns to face your finger. With a mouse, just point; or use the ← → keys. Give it a swing.'],
  ['A boat in the dark', 'A skiff is coming home and can\'t see the rocks. <b>Hold your light on it</b> for a moment, until its skipper sees the way.'],
  ['Show it home', 'Now it can see. It steers round the rock and follows the gold dots to the harbour. Keep it in your light until it\'s in.'],
  ['The red cross', 'A lugger from the east. In the dark a boat holds its course, and <b>a red cross marks where it will strike</b>. Get your light on it first.'],
  ['The foghorn', 'Two at once, far apart. <b>Sound the horn</b> (the red button, or Space) and every boat stops dead for three seconds while you swing between them.'],
];
function coach(i, extra) {
  const c = $('coach');
  const [k, txt] = COACH[i];
  c.innerHTML = `<span class="k">${k}</span>${extra || txt}`;
  c.hidden = false;
  c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
}
function lessonSpawn(step) {
  const sp = g.map.spawns, H = g.H, M = g.map.M;
  const at = (s, t) => [s.x + (M.x - s.x) * t, s.y + (M.y - s.y) * t];
  if (step === 1) lesson.ships = [G.spawnShip(g, 'skiff', sp[0].x, sp[0].y)];
  if (step === 3) lesson.ships = [G.spawnShip(g, 'lugger', sp[1].x, sp[1].y)];
  if (step === 4) {
    const [x, y] = at(sp[3], .2);
    lesson.ships = [G.spawnShip(g, 'skiff', sp[2].x, sp[2].y), G.spawnShip(g, 'skiff', x, y)];
  }
  void H;
}
function lessonGo(step) {
  lesson.step = step; lesson.t = 0;
  if (step < COACH.length) coach(step);
  if (step === 1 || step === 3 || step === 4) lessonSpawn(step);
  if (step === 4) lesson.horn = false;
  if (step === 5) {
    $('coach').hidden = true;
    save.lesson = true; store();
    setTimeout(() => {
      if (mode !== 'lesson') return;
      mode = 'end';
      card(`<div class="seal">${LAMP}</div><h2>That's the job</h2><div class="sub">Five nights on the Point</div>
        <p>${lesson.horn ? 'Light them, show them home, and use the horn when two need you at once.' : 'You managed that without the horn. It\'s there for when two boats need you at once.'}
        Each night is busier than the last. <b>Three wrecks in one night and the harbourmaster shuts the port.</b></p>`,
        [{ label: 'Begin the first night', cls: 'red', fn: () => startNight(0) }, { label: 'Chart', cls: 'alt', fn: showTitle }]);
    }, 900);
  }
}
function lessonTick(dt) {
  const L = lesson;
  L.t += dt;
  if (L.retry > 0) {
    L.retry -= dt;
    if (L.retry <= 0) { g.ships = g.ships.filter((s) => s.state !== 'sea'); lessonGo(L.step === 2 ? 1 : L.step); }
    return;
  }
  const sh = L.ships;
  if (sh.some((s) => s.state === 'wreck')) {
    L.retry = 2.2;
    const again = L.step === 4 ? 'Wrecked. When you see two red crosses, sound the horn first, then swing.' : 'Wrecked. Get the light on it sooner, and keep it there.';
    $('coach').innerHTML = `<span class="k">Lost</span>${again} Here it comes again.`;
    return;
  }
  switch (L.step) {
    case 0:
      L.swung += Math.abs(g.beam - L.last); L.last = g.beam;
      if (L.swung > .9 && L.t > 1.2) lessonGo(1);
      break;
    case 1: if (sh[0].guided > 0) lessonGo(2); break;
    case 2: if (sh[0].state === 'home') lessonGo(3); break;
    case 3: if (sh[0].state === 'home') lessonGo(4); break;
    case 4: if (sh.every((s) => s.state === 'home')) lessonGo(5); break;
  }
}

// ---------------------------------------------------------------- events

function handleEvents() {
  const loud = mode === 'play' || mode === 'lesson';
  for (const e of g.events) {
    if (!loud) continue;
    switch (e.type) {
      case 'catch': snd.catch_(); break;
      case 'home': snd.bell(e.ship.type === 'steamer' ? .8 : e.ship.type === 'lugger' ? .9 : 1.05); break;
      case 'wreck': snd.wreck(); if (mode === 'play') toast(g.wrecks >= G.LIVES ? 'Three wrecks' : `A ${e.ship.type} on the rocks`); break;
      case 'horn': snd.horn(); if (lesson) lesson.horn = true; break;
      case 'mail': toast('The mail steamer is in sight', 3); break;
      case 'dawn': if (mode === 'play') endNight(true); break;
      case 'fail': if (mode === 'play') endNight(false); break;
    }
  }
  g.events.length = 0;
  if (loud) {
    for (const s of g.ships) {
      if (s.state !== 'sea') continue;
      if (s.danger && !s._warned && s.danger.t < 3.2) {
        s._warned = true;
        if (clock - lastClack > .7) { snd.clack(2); lastClack = clock; }
      } else if (!s.danger) s._warned = false;
    }
  }
}

// ---------------------------------------------------------------- loop

function tick(dt) {
  clock += dt;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('on'); }
  if (!g) return;
  if (mode === 'title' || mode === 'demo') {
    G.step(g, dt, G.botInput(g, bot, dt));
    handleEvents();
    if (g.over && mode === 'title') { g.over = null; g.wrecks = 0; g.t = 0; }
  } else if (mode === 'play' || mode === 'lesson') {
    G.step(g, dt, playerInput());
    handleEvents();
    if (mode === 'lesson' && lesson) lessonTick(dt);
  } else if (mode === 'end') {
    G.step(g, dt, {});
    g.events.length = 0;
  }
  if (g.over === 'dawn') dawnK = Math.min(1, dawnK + dt / 2.4);
  if (mode !== 'title') updateHud();
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .05); last = now;
  try {
    if (!hold) tick(dt);
    render(clock);
  } catch (err) { console.error(err); }
}

// ---------------------------------------------------------------- drawing

function wedge(x, L, a, hw, R) {
  x.beginPath(); x.moveTo(L.x, L.y); x.arc(L.x, L.y, R, a - hw, a + hw); x.closePath();
}

function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (!g || !view) return;
  ensureLayers();
  const { dpr, s, ox, oy } = view, H = g.H, px = s * dpr, L = g.map.L;
  ctx.setTransform(px, 0, 0, px, ox * dpr, oy * dpr);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, G.W, H); ctx.clip();
  ctx.drawImage(layers.dark, 0, 0, G.W, H);

  // the lit block, cut to the beam and fading with distance
  const bx = beamCv.getContext('2d');
  bx.setTransform(1, 0, 0, 1, 0, 0);
  bx.globalCompositeOperation = 'source-over';
  bx.clearRect(0, 0, beamCv.width, beamCv.height);
  bx.drawImage(layers.lit, 0, 0);
  bx.globalCompositeOperation = 'destination-in';
  bx.setTransform(px, 0, 0, px, 0, 0);
  const gr = bx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 950);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.4, 'rgba(0,0,0,.9)'); gr.addColorStop(1, 'rgba(0,0,0,.5)');
  bx.fillStyle = gr; wedge(bx, L, g.beam, G.HW, 1500); bx.fill();
  ctx.drawImage(beamCv, 0, 0, G.W, H);
  if (dawnK > 0) { ctx.globalAlpha = dawnK; ctx.drawImage(layers.lit, 0, 0, G.W, H); ctx.globalAlpha = 1; }

  // foam breaking on every rock
  ctx.lineCap = 'round';
  for (let i = 0; i < g.map.rocks.length; i++) {
    const k = g.map.rocks[i];
    const ph = (t * .5 + i * .37) % 1;
    ctx.strokeStyle = `rgba(220,225,215,${.35 * (1 - ph)})`;
    ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]);
    const f = 1 + (4 + ph * 9) / k.r;
    ctx.beginPath(); k.pts.forEach(([a, b], j) => j ? ctx.lineTo(k.x + a * f, k.y + b * f) : ctx.moveTo(k.x + a * f, k.y + b * f)); ctx.closePath(); ctx.stroke();
  }
  ctx.setLineDash([]);

  // wreckage left on the rocks
  for (const w of g.wreckage) {
    if (w.t < 2.6) continue;
    ctx.strokeStyle = 'rgba(120,90,60,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w.x - 6, w.y + 2); ctx.lineTo(w.x + 5, w.y - 1); ctx.moveTo(w.x - 2, w.y + 5); ctx.lineTo(w.x + 7, w.y + 4); ctx.stroke();
  }

  // gale streaks
  if (g.def.gale) {
    const c = g.cur, n = Math.hypot(c.x, c.y) || 1;
    ctx.strokeStyle = 'rgba(210,220,230,.22)'; ctx.lineWidth = 1.2;
    for (const st of streaks) {
      const x = ((st.x + t * c.x * 5 * st.k) % 540 + 540) % 540 - 20, y = (st.y % H + t * c.y * 3 + H) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + c.x / n * 22, y + c.y / n * 22); ctx.stroke();
    }
  }

  // planned courses and warnings
  for (const sh of g.ships) {
    if (sh.state !== 'sea') continue;
    if (sh.guided > 0 && sh.path) {
      ctx.strokeStyle = GOLD; ctx.globalAlpha = clamp(sh.guided / G.GLOW, 0, 1) * .85;
      ctx.lineWidth = 2.2; ctx.setLineDash([1, 7]);
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y);
      let left = 200, px0 = sh.x, py0 = sh.y;
      for (let i = sh.pi + 1; i < sh.path.length && left > 0; i++) {
        const [x, y] = sh.path[i], d = Math.hypot(x - px0, y - py0);
        if (d > left) { ctx.lineTo(px0 + (x - px0) * left / d, py0 + (y - py0) * left / d); break; }
        ctx.lineTo(x, y); left -= d; px0 = x; py0 = y;
      }
      ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if (sh.danger) {
      const d = sh.danger, pulse = .6 + .4 * Math.sin(t * (6 + 8 / (d.t + .3)));
      ctx.strokeStyle = VERM; ctx.globalAlpha = .75; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(d.x, d.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      cross(ctx, d.x, d.y, 6 + 2 * pulse, .7 + .3 * pulse);
    }
  }

  // boats
  for (const sh of g.ships) drawShip(sh, t);

  // fog banks: night colour, and pale where the lamp falls on them
  if (g.mist.length) {
    for (const m of g.mist) mistBand(ctx, m, dawnK > .5, t);
    ctx.save(); wedge(ctx, L, g.beam, G.HW, 1500); ctx.clip();
    for (const m of g.mist) mistBand(ctx, m, true, t);
    ctx.restore();
    for (const sh of g.ships) {
      if (sh.state !== 'sea' || !G.inMist(g, sh.x, sh.y)) continue;
      const [lx, ly] = lanternPos(sh);
      glow(sh.x + lx, sh.y + ly, sh.danger && Math.floor(t * 4) % 2 ? VERM : '#ffcf7a', .8);
    }
  }

  // the beam itself: a pale cut edge and a wash of gold
  ctx.save();
  wedge(ctx, L, g.beam, G.HW, 1500);
  const wash = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 700);
  wash.addColorStop(0, 'rgba(250,228,150,.32)'); wash.addColorStop(1, 'rgba(250,228,150,.04)');
  ctx.fillStyle = wash; ctx.fill();
  ctx.strokeStyle = 'rgba(250,228,160,.45)'; ctx.lineWidth = 1.2;
  for (const sgn of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x + Math.cos(g.beam + sgn * G.HW) * 1500, L.y + Math.sin(g.beam + sgn * G.HW) * 1500); ctx.stroke();
  }
  ctx.restore();
  const lg = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 26);
  lg.addColorStop(0, 'rgba(255,240,190,.95)'); lg.addColorStop(.35, 'rgba(250,215,120,.5)'); lg.addColorStop(1, 'rgba(250,215,120,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(L.x, L.y, 26, 0, 7); ctx.fill();

  // foghorn: sound lines rolling out from the Point
  if (g.horn > 0) {
    const e = G.HORN_T - g.horn;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const r = e * 240 - k * 50;
      if (r < 10) continue;
      ctx.globalAlpha = clamp(1 - r / 800, 0, .5);
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(L.x, L.y, r, Math.PI * 1.02, Math.PI * 1.98 + .4); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  ctx.restore();

  // cartouche
  drawCartouche(H);

  // paper and wood grain over the whole print, then the frame
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = .55;
  ctx.fillStyle = grain(ctx);
  ctx.fillRect(ox, oy, view.pw, view.ph);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5; ctx.strokeRect(ox - 1.5, oy - 1.5, view.pw + 3, view.ph + 3);
  ctx.lineWidth = 1; ctx.strokeRect(ox - 6.5, oy - 6.5, view.pw + 13, view.ph + 13);
}

function glow(x, y, col, a) {
  const r = 9;
  const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
  gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.globalAlpha = a * .55; ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.globalAlpha = a; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawShip(sh, t) {
  const T = G.TYPES[sh.type];
  const lit = sh.state === 'sea' ? Math.max(sh.lit ? 1 : 0, clamp(sh.guided / G.GLOW, 0, 1)) : dawnK;
  const la = Math.max(lit, dawnK);
  let alpha = 1, sink = 0, tilt = 0;
  if (sh.state === 'home') alpha = clamp(1 - sh.st / .9, 0, 1);
  if (sh.state === 'wreck') { sink = Math.min(sh.st, 2.6) * 6; tilt = Math.min(sh.st * .7, .7); alpha = clamp(1 - (sh.st - 1.6) / 1.2, 0, 1); }
  if (alpha <= 0) return;
  const bob = Math.sin(t * 2.2 + sh.wob) * .8;
  ctx.save();
  ctx.globalAlpha = alpha;
  // wake, drawn in the boat's true heading
  if (sh.state === 'sea') {
    const sp = Math.hypot(sh.vx || 0, sh.vy || 0), h = Math.atan2(sh.vy || 0, sh.vx || 1);
    if (sp > 2) {
      const bx = sh.x - Math.cos(h) * T.len * .45, by = sh.y + 2 - Math.sin(h) * T.len * .2;
      ctx.strokeStyle = la > .5 ? 'rgba(240,240,230,.7)' : 'rgba(110,130,160,.4)'; ctx.lineWidth = 1.3;
      for (const sg of [-1, 1]) {
        const a = h + Math.PI + sg * .32, len = 8 + sp * .45;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a) * len, by + Math.sin(a) * len * .6); ctx.stroke();
      }
    }
  } else if (sh.state === 'wreck' && sh.st < 1.6) {
    ctx.strokeStyle = `rgba(240,240,230,${.8 * (1 - sh.st / 1.6)})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y + 2, 6 + sh.st * 22, 3 + sh.st * 9, 0, 0, 7); ctx.stroke();
  }
  ctx.translate(sh.x, sh.y + bob);
  if (sink) { ctx.beginPath(); ctx.rect(-40, -60, 80, 62); ctx.clip(); ctx.translate(0, sink); ctx.rotate(tilt * (Math.cos(sh.hdg) < 0 ? -1 : 1)); }
  ctx.scale(1.2, 1.2);
  drawBoat(ctx, sh, t, false);
  if (la > 0) { ctx.globalAlpha = alpha * la; drawBoat(ctx, sh, t, true); ctx.globalAlpha = alpha; }
  ctx.scale(1 / 1.2, 1 / 1.2);
  // masthead lantern in the dark
  if (sh.state === 'sea' && la < .6) {
    const [lx, ly] = lanternPos(sh);
    ctx.restore(); ctx.save();
    glow(sh.x + lx * 1.2, sh.y + bob + ly * 1.2, sh.danger && Math.floor(t * 4) % 2 ? VERM : '#ffcf7a', 1 - la);
  }
  ctx.restore();
  // the light catching: a gold ring filling while the skipper looks up
  if (sh.state === 'sea' && sh.lit && sh.seen < 1 && sh.seen > 0) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(sh.x, sh.y - T.len * .3, T.len * .62, -Math.PI / 2, -Math.PI / 2 + sh.seen * Math.PI * 2); ctx.stroke();
  }
}

function drawCartouche(H) {
  const x = 12, y = H - 44, w = 150, h = 30;
  ctx.save();
  ctx.fillStyle = '#f0e6cc'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = .7; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  ctx.fillStyle = INK; ctx.textBaseline = 'middle';
  ctx.font = '17px "Zen Antique", Georgia, serif';
  ctx.fillText('Beacon', x + 10, y + h / 2 + 1);
  ctx.font = '500 11px "Shippori Mincho", Georgia, serif';
  const label = g.scripted ? 'the lesson' : `night ${ROMAN[nightIx]}`;
  ctx.fillText(label, x + 76, y + h / 2 + 1);
  // the printer's seal
  ctx.fillStyle = VERM; ctx.fillRect(x + w + 6, y + 3, 22, 22);
  ctx.fillStyle = '#f3e7cc';
  ctx.beginPath(); ctx.moveTo(x + w + 15, y + 21); ctx.lineTo(x + w + 16, y + 11); ctx.lineTo(x + w + 18, y + 11); ctx.lineTo(x + w + 19, y + 21); ctx.closePath(); ctx.fill();
  ctx.fillRect(x + w + 14.5, y + 8, 5, 2.5);
  ctx.beginPath(); ctx.moveTo(x + w + 13, y + 8); ctx.lineTo(x + w + 17, y + 5); ctx.lineTo(x + w + 21, y + 8); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- start

function boot() {
  if (DEMO) {
    mode = 'demo';
    nightIx = 2;
    g = G.newGame({ night: 2, H: chooseH(), seed: +(qs.get('seed') || 8), firstSpawn: .3 });
    bot = G.newBot(5);
    for (let k = 0; k < 30 * +(qs.get('ff') || 53); k++) G.step(g, 1 / 30, G.botInput(g, bot, 1 / 30));
    g.events.length = 0;
    $('hud').hidden = false; $('horn').hidden = false;
    layout(); updateHud();
  } else {
    showTitle();
  }
  requestAnimationFrame((n) => { last = n; frame(n); });
  window.toyboxReady?.();
}

if (DEBUG) {
  window.bc = {
    get g() { return g; }, get mode() { return mode; }, get lesson() { return lesson; }, get view() { return view; },
    set hold(v) { hold = v; }, G, save,
    ff(sec, dt = 1 / 30) { for (let k = 0; k < sec / dt; k++) tick(dt); render(clock); },
    step(dt = 1 / 30) { tick(dt); render(clock); },
    startNight, startLesson, showTitle, pause,
  };
}

boot();
