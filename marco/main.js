// Marco: input, the notebook (cards, tutorial), subtitles and the loop.
import { CHAPTERS, LINES, FOUND_TALK, newGame, step, call, fireFlare, bearing, wrap } from './game.js';
import { World } from './world.js';
import { Sound } from './audio.js';

const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo'), DEBUG = Q.has('debug');
const $ = (id) => document.getElementById(id);
const canvas = $('c');
const touchy = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (touchy) document.body.classList.add('touchy');

const world = new World(canvas);
const sound = new Sound();
// the ferry bell, written where it rang so the ford can be found with the sound off
sound.onBell = (x, z) => { if (g && !paused && Math.hypot(x - g.x, z - g.z) < 75) caption('dong... (a bell, by the water)', { x, z }, 'echo', 2.6); };
let g = null;
let paused = true, hold = false;
const view = { bob: 0, torch: 0, wave: false };

// ------------------------------------------------------------------ save
const SAVE = 'marco-progress';
let save = { reached: 0, stats: [] };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(SAVE) || '{}')); } catch {}
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };

// ------------------------------------------------------------------ words for numbers (the old typeface's figures are too pretty to read)
const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = (n) => n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '') : 'a great many';
const ORD = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
function duration(sec) {
  const m = Math.round(sec / 60);
  if (sec < 45) return 'under a minute';
  if (m <= 1) return 'about a minute';
  return `about ${words(m)} minutes`;
}
const plural = (n, w) => `${words(n)} ${w}${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------------ cards
const card = $('card'), page = $('page');
let cardKeys = null;
function showCard(html, cls = '', onKey = null) {
  page.className = 'page paper ' + cls;
  page.innerHTML = html;
  card.hidden = false; card.classList.remove('leaving');
  document.body.classList.add('carded');
  paused = true; cardKeys = onKey;
  // a key already held down when the page turns can't press its button
  cardBlocked = new Set(held); cardAt = performance.now();
  stickEnd(); keys.clear();
  page.scrollTop = 0;
  const first = page.querySelector('.stamp.solid') || page.querySelector('button');
  if (first && !touchy) setTimeout(() => first.focus({ preventScroll: true }), 30);
}
function hideCard() {
  card.classList.add('leaving');
  document.body.classList.remove('carded');
  setTimeout(() => { if (card.classList.contains('leaving')) card.hidden = true; }, 500);
  paused = false; cardKeys = null; lastFrame = performance.now();
  canvas.focus?.({ preventScroll: true });
}
page.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  sound.start(); sound.chime('tick');
  ACTS[b.dataset.act]?.(b.dataset);
});

const KEYLIST = touchy
  ? '<dl class="keys"><dt>Look</dt><dd>drag on the right of the screen</dd><dt>Walk</dt><dd>hold and drag on the left</dd><dt>Call</dt><dd>the big button</dd></dl>'
  : '<dl class="keys"><dt>Walk</dt><dd><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or the arrow keys</dd><dt>Look</dt><dd>drag with the mouse, or <kbd>←</kbd> <kbd>→</kbd> <kbd>Q</kbd> <kbd>E</kbd></dd><dt>Call</dt><dd><kbd>Space</kbd>, and later <kbd>F</kbd> to whistle, <kbd>G</kbd> for a flare</dd></dl>';

function titleCard() {
  const next = Math.min(save.reached, CHAPTERS.length - 1);
  const list = CHAPTERS.map((c, i) => {
    const st = save.stats[i];
    const open = i <= save.reached;
    return `<li class="${open ? '' : 'locked'}"><span class="n">${c.roman}</span>${open ? `<button type="button" data-act="chapter" data-i="${i}">${c.name}</button>` : `<span>${c.name}</span>`}${st ? `<span class="tick">✓ found</span>` : ''}</li>`;
  }).join('');
  showCard(`
    <p class="kick">a walk in the fog, by ear</p>
    <h1>Marco</h1>
    <p style="margin-top:14px">Before you set off, you and Fen agreed on a call: you shout <i>Marco</i>, they shout <i>Polo</i>. Then the fog came down.</p>
    <p class="sm">Shout, listen for where the answer comes from, and walk to it. Fen's words are written where you heard them, so you can play without headphones, but it's best with them.</p>
    <ol class="chapters">${list}</ol>
    <div class="row">
      <button class="stamp solid" type="button" data-act="chapter" data-i="${next}">${save.reached === 0 && !save.stats[0] ? 'Set off' : save.reached >= CHAPTERS.length ? 'Walk it again' : 'Carry on: ' + CHAPTERS[next].name}</button>
    </div>
    ${KEYLIST}
    <p class="fine">Turn the sound up. Everything you hear is coming from somewhere.</p>`, 'title');
}

const POCKET = {
  heather: ['Your voice, and a bit of nerve.', 'Fen is somewhere close. Shout, and they will shout back.'],
  stones: ['Fen\'s old tin whistle. It carries more than twice as far as your voice.', 'The standing stones throw voices back. The first answer is Fen; the faint, late ones are echoes, and they come from the wrong way.'],
  farm: ['Walls muffle voices and cut how far a call carries.', 'Fen has a torch now. When they answer, look for its glow in the fog.'],
  ford: ['Near the water the river drowns your voice. Use the whistle there, or step back from the bank.', 'There\'s a way across somewhere. Listen for the ferry bell.'],
  ridge: ['The wind carries voices downwind, so answers sound further east than they really are.', 'Two flares. If Fen is near enough to see one, they\'ll walk to it.'],
};
function chapterCard(i) {
  const c = CHAPTERS[i];
  showCard(`
    <p class="kick">Chapter the ${ORD[i]} · ${c.time}</p>
    <h2>${c.name}</h2>
    <p style="margin-top:10px">${c.blurb}</p>
    <div class="pocket"><p class="kick">${i === 0 ? 'What you have' : 'New this time'}</p>${POCKET[c.id].map((l) => `<p>${l}</p>`).join('')}</div>
    <div class="row"><button class="stamp solid" type="button" data-act="go" data-i="${i}">Set off</button></div>`);
}
function foundCard() {
  const i = g.chIndex, c = g.ch, talk = FOUND_TALK[c.id];
  const n = g.calls + g.whistles;
  save.stats[i] = { t: g.t, calls: n };
  save.reached = Math.max(save.reached, i + 1);
  store();
  const last = i === CHAPTERS.length - 1;
  showCard(`
    <p class="kick">Chapter the ${ORD[i]} · found</p>
    <h2>${c.name}</h2>
    <ul class="talk" style="margin-top:12px">${talk.map(([w, l]) => `<li class="${w === 'You' ? 'you' : ''}"><b>${w}</b>${l}</li>`).join('')}</ul>
    <p class="sm">Found in ${duration(g.t)}, after ${plural(n, n === g.whistles ? 'whistle' : 'call')}.</p>
    <div class="row">${last ? '<button class="stamp solid" type="button" data-act="ending">Sit down for tea</button>' : `<button class="stamp solid" type="button" data-act="chapter" data-i="${i + 1}">On to ${CHAPTERS[i + 1].name}</button>`}</div>`);
}
function endingCard() {
  const n = save.stats.filter(Boolean).length, tot = save.stats.reduce((a, s) => a + (s ? s.t : 0), 0), calls = save.stats.reduce((a, s) => a + (s ? s.calls : 0), 0);
  showCard(`
    <p class="kick">the end of the walk</p>
    <h2>Tea at the cairn</h2>
    <p style="margin-top:10px">The fog thins as the light goes, and for a minute you can see the whole moor: the heather, the stones, the roofless farm, the river, all of it. Fen pours two cups from the flask and hands you the one without the chip.</p>
    <p><i>Same time next year?</i> says Fen. <i>I’ll bring a rope.</i></p>
    <p class="sm">${n === CHAPTERS.length ? 'Five chapters' : plural(n, 'chapter')} in ${duration(tot)}, and ${plural(calls, 'call')} into the fog.</p>
    <div class="row"><button class="stamp solid" type="button" data-act="title">Back to the notebook</button></div>`);
}
function menuCard() {
  if (!g) return;
  showCard(`
    <p class="kick">the notebook</p>
    <h2>${g.ch.name}</h2>
    <p class="sm" style="margin-top:8px">You've been out ${duration(g.t)} and called ${plural(g.calls + g.whistles, 'time')}.</p>
    <div class="row" style="flex-direction:column">
      <button class="stamp solid" type="button" data-act="resume">Back to the walk</button>
      <button class="stamp" type="button" data-act="restart">Start this chapter again</button>
      <button class="stamp" type="button" data-act="mute">${sound.muted ? 'Sound on' : 'Sound off'}</button>
      <button class="stamp" type="button" data-act="title">All chapters</button>
    </div>
    ${KEYLIST}`, '', (k) => { if (k === 'Escape') ACTS.resume(); });
}
const ACTS = {
  chapter: (d) => chapterCard(+d.i),
  go: (d) => { startChapter(+d.i); hideCard(); },
  resume: () => hideCard(),
  restart: () => { startChapter(g.chIndex); hideCard(); },
  mute: () => { sound.setMuted(!sound.muted); menuCard(); },
  title: () => titleCard(),
  ending: () => endingCard(),
};

// ------------------------------------------------------------------ tutorial (chapter one)
const note = $('note');
let tut = null;
const TUT = [
  { id: 'look', text: touchy ? 'Drag on the right side of the screen to look around.' : 'Drag with the mouse, or press <kbd>←</kbd> <kbd>→</kbd>, to look around.' },
  { id: 'call', text: touchy ? 'Shout for Fen: tap <b>Call</b>.' : 'Shout for Fen: press <kbd>Space</kbd> or click <b>Call</b>.' },
  { id: 'turn', text: 'Fen answered. Their words sit where the voice came from: turn until they\'re at the top of the screen.' },
  { id: 'walk', text: touchy ? 'Walk that way: hold and drag on the left side. Call again whenever you lose them.' : 'Walk that way with <kbd>W</kbd> or <kbd>↑</kbd>. Call again whenever you lose them.' },
  { id: 'meet', text: 'There\'s a shape in the fog. Go and say hello.' },
];
function tutSet(i) {
  tut.i = i;
  if (i >= TUT.length) { note.classList.add('out'); tut = null; return; }
  note.classList.remove('done', 'out');
  note.innerHTML = `<span class="step">step ${words(i + 1)} of five</span>${TUT[i].text}`;
}
function tutDone(id) {
  if (!tut || TUT[tut.i].id !== id || tut.wait) return;
  note.classList.add('done'); sound.chime('tick'); tut.wait = true;
  setTimeout(() => { if (!tut) return; tut.wait = false; tutSet(tut.i + 1); }, 900);
}
const tutIndex = (id) => TUT.findIndex((t) => t.id === id);
function tutTick() {
  if (!tut || tut.wait) return;
  // steps done out of order still count: skip ahead to where the player already is
  if (lastReply && tut.i < tutIndex('turn')) { tutSet(tutIndex('turn')); return; }
  if (Math.hypot(g.fen.x - g.x, g.fen.z - g.z) < 13 && tut.i < tutIndex('walk')) { tutSet(tutIndex('meet')); return; }
  const id = TUT[tut.i].id;
  if (id === 'look' && tut.looked > 0.8) tutDone('look');
  if (id === 'turn' && lastReply && Math.abs(wrap(bearing(g.x, g.z, lastReply.x, lastReply.z) - g.yaw)) < 0.33) tutDone('turn');
  if (id === 'walk' && Math.hypot(g.fen.x - g.x, g.fen.z - g.z) < 13) tutDone('walk');
}

// ------------------------------------------------------------------ chapters
let lastReply = null;
function startChapter(i) {
  g = newGame(i, (Math.random() * 1e6) | 0);
  world.build(g);
  sound.start(); sound.setPlace(g.ch);
  document.body.style.setProperty('--fog', '#' + g.ch.fog.toString(16).padStart(6, '0'));
  $('chap').hidden = false; $('chapN').textContent = g.ch.roman; $('chapName').textContent = g.ch.name;
  $('bWhistle').hidden = !g.ch.tools.includes('whistle');
  $('bFlare').hidden = !g.ch.tools.includes('flare');
  updateFlares();
  clearSubs(); lastReply = null; view.torch = 0; view.wave = false;
  $('moveHint').textContent = touchy ? 'hold & drag here to walk' : '';
  $('moveHint').classList.toggle('gone', !touchy || i > 1);
  if (i === 0) { tut = { i: 0, looked: 0, wait: false }; tutSet(0); } else { tut = null; note.classList.add('out'); }
  foundAt = null;
  clearTimeout(hintTimer); $('compass').classList.remove('hinting');
}
function updateFlares() {
  if (!g) return;
  $('flareN').textContent = g.flares;
  $('bFlare').classList.toggle('empty', g.flares <= 0);
}

// ------------------------------------------------------------------ subtitles placed by direction
const subsEl = $('subs');
const subs = [];
function caption(text, at, kind = 'fen', life = 5) {
  const el = document.createElement('div');
  el.className = 'sub ' + (kind === 'echo' ? 'echo' : 'scrap');
  el.innerHTML = (kind === 'fen' ? '<span class="who">Fen</span>' : '') + esc(text) + '<span class="arrow"></span>';
  subsEl.appendChild(el);
  const s = { el, at, t: 0, life, w: 0, h: 0 };
  subs.push(s);
  requestAnimationFrame(() => { s.w = el.offsetWidth; s.h = el.offsetHeight; el.classList.add('on'); });
  // one of Fen's lines at a time: a new one takes the old one's place
  if (kind === 'fen') for (const o of subs) if (o !== s && o.fen && !o.gone) o.life = Math.min(o.life, o.t);
  s.fen = kind === 'fen';
  $('live').textContent = kind === 'echo' ? '' : 'Fen: ' + text;
}
function clearSubs() { for (const s of subs) s.el.remove(); subs.length = 0; }
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
function placeSubs(dt) {
  const W = innerWidth, H = innerHeight;
  const cx = W / 2, cy = H * 0.53, rx = Math.min(W * 0.36, W / 2 - 130), ry = H * 0.27;
  const yMax = H - (touchy ? 190 : 60);
  // keep Fen's words below the tutorial note, which asks you to bring them to the top
  const yMin = note.classList.contains('out') ? 70 : Math.max(70, note.getBoundingClientRect().bottom + 8);
  for (let i = subs.length - 1; i >= 0; i--) {
    const s = subs[i];
    s.t += dt;
    if (s.t > s.life && !s.gone) { s.gone = true; s.el.classList.add('fade'); setTimeout(() => s.el.remove(), 1300); }
    if (s.t > s.life + 1.4) { subs.splice(i, 1); continue; }
    const rel = wrap(bearing(g.x, g.z, s.at.x, s.at.z) - g.yaw);
    let x = cx - Math.sin(rel) * rx, y = cy - Math.cos(rel) * ry;
    const w = s.w || 200, h = s.h || 50;
    x = Math.max(8 + w / 2, Math.min(W - 8 - w / 2, x));
    y = Math.max(yMin + h / 2, Math.min(yMax - h / 2, y));
    s.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px)`;
    const a = s.el.querySelector('.arrow');
    if (a) {
      // distance from the middle of the scrap to its edge, in the direction of the voice
      const sn = Math.abs(Math.sin(rel)), cs = Math.abs(Math.cos(rel));
      const edge = Math.min(sn > 1e-3 ? w / 2 / sn : 1e9, cs > 1e-3 ? h / 2 / cs : 1e9);
      a.style.transform = `rotate(${(-rel * 180 / Math.PI).toFixed(1)}deg)`; a.style.setProperty('--off', `${-(edge + 3).toFixed(1)}px`);
    }
  }
}
const said = $('said');
let saidT = 0;
function sayLine(text, who = 'You') {
  said.innerHTML = (who ? `<span class="who">${who}</span>` : '') + esc(text);
  said.classList.add('on'); saidT = 2.6 + text.length * 0.03;
}

// ------------------------------------------------------------------ actions
function doCall(kind) {
  if (!g || paused || g.found) return;
  if (!call(g, kind)) { press(kind); return; }
  press(kind);
  if (kind === 'whistle') { sound.whistle(null, { gain: 0.6 }); sayLine('(two notes on the whistle)'); }
  else { sound.voice('you', null, { gain: 0.6 }); sayLine('Marco!'); }
  if (tut && TUT[tut.i].id === 'call') tut.called = true;
}
function doFlare() {
  if (!g || paused || g.found) return;
  if (!fireFlare(g)) return;
  sound.flare(); updateFlares(); sayLine('(you fire a flare into the fog)', '');
}
function press(kind) {
  const b = kind === 'whistle' ? $('bWhistle') : $('bCall');
  b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120);
}
for (const [id, fn] of [['bCall', () => doCall('call')], ['bWhistle', () => doCall('whistle')], ['bFlare', doFlare]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.start(); fn(); });
  b.addEventListener('click', (e) => { if (e.detail === 0) fn(); });     // keyboard activation
}
$('menuBtn').addEventListener('click', () => { sound.start(); if (!card.hidden && !card.classList.contains('leaving')) return; menuCard(); });

// ------------------------------------------------------------------ events from the world
let foundAt = null;
function handle(ev) {
  for (const e of ev) {
    if (e.type === 'reply') {
      sound.voice('fen', { x: e.x, z: e.z }, { gain: e.quiet ? 0.5 : e.idle ? 0.75 : 1, muffle: e.muffle, mask: e.mask, pitch: e.idle ? 1.12 : 1 });
      caption(e.text, { x: e.x, z: e.z }, 'fen', 4.2 + e.text.length * 0.035);
      if (!e.quiet) lastReply = { x: e.x, z: e.z, t: g.t };
      if (tut && TUT[tut.i].id === 'call' && !e.idle) tutDone('call');
      if (e.hint) { const c = $('compass'); c.classList.add('hinting'); hintAng = bearing(g.x, g.z, e.trueX, e.trueZ); clearTimeout(hintTimer); hintTimer = setTimeout(() => c.classList.remove('hinting'), 7000); }
    } else if (e.type === 'echo') {
      const at = { x: e.x, z: e.z };
      if (e.what === 'whistle') sound.whistle(at, { gain: e.gain, echo: true });
      else sound.voice(e.what === 'reply' ? 'fen' : 'you', at, { gain: e.gain * 0.8, echo: true });
      caption(e.text, at, 'echo', 2.4);
    } else if (e.type === 'nothing' || e.type === 'note') {
      sayLine(e.text, '');
    } else if (e.type === 'torch') {
      view.torch = 6;
    } else if (e.type === 'found') {
      foundAt = performance.now();
      view.wave = true;
      sound.chime('found');
      if (tut) { note.classList.add('done'); setTimeout(() => note.classList.add('out'), 900); tut = null; }
    }
  }
}
let hintAng = 0, hintTimer = 0;

// ------------------------------------------------------------------ input: keys
const keys = new Set(), held = new Set();
let cardBlocked = new Set(), cardAt = 0;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const fresh = !held.has(e.code);
  held.add(e.code);
  if (!card.hidden && !card.classList.contains('leaving')) {
    if (cardKeys && e.code === 'Escape' && fresh) { e.preventDefault(); cardKeys('Escape'); return; }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (e.repeat || !fresh || cardBlocked.has(e.code) || performance.now() - cardAt < 450) return;
      const b = document.activeElement?.closest?.('button[data-act]') || page.querySelector('.stamp.solid');
      if (b) b.click();
    }
    return;
  }
  sound.start();
  if (e.code === 'Escape') { e.preventDefault(); menuCard(); return; }
  if (e.repeat) { if (/Arrow|Key[WASDQE]/.test(e.code)) e.preventDefault(); return; }
  if (e.code === 'Space' || e.code === 'Digit1') { e.preventDefault(); doCall('call'); return; }
  if ((e.code === 'KeyF' || e.code === 'Digit2') && g?.ch.tools.includes('whistle')) { doCall('whistle'); return; }
  if ((e.code === 'KeyG' || e.code === 'Digit3') && g?.ch.tools.includes('flare')) { doFlare(); return; }
  keys.add(e.code);
  if (/Arrow/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => { keys.delete(e.code); held.delete(e.code); cardBlocked.delete(e.code); });
addEventListener('blur', () => { keys.clear(); held.clear(); stickEnd(); });

// ------------------------------------------------------------------ input: pointer (drag to look, left-thumb stick on touch)
const stick = $('stick');
let stickId = null, sx0 = 0, sy0 = 0, sdx = 0, sdy = 0;
const looks = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (paused) return;
  sound.start();
  canvas.setPointerCapture?.(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && stickId === null) {
    stickId = e.pointerId; sx0 = e.clientX; sy0 = e.clientY; sdx = sdy = 0;
    stick.style.left = sx0 + 'px'; stick.style.top = sy0 + 'px'; stick.classList.add('on');
    stick.style.setProperty('--sx', '0px'); stick.style.setProperty('--sy', '0px');
    $('moveHint').classList.add('gone');
    return;
  }
  looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) {
    let dx = e.clientX - sx0, dy = e.clientY - sy0; const L = Math.hypot(dx, dy), M = 46;
    if (L > M) { dx *= M / L; dy *= M / L; }
    sdx = dx / M; sdy = dy / M;
    stick.style.setProperty('--sx', dx + 'px'); stick.style.setProperty('--sy', dy + 'px');
    return;
  }
  const p = looks.get(e.pointerId);
  if (!p || !g || paused) return;
  const k = e.pointerType === 'touch' ? 0.0062 : 0.0045;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  g.yaw = wrap(g.yaw - dx * k); g.pitch = Math.max(-0.55, Math.min(0.5, g.pitch - dy * k));
  if (tut) tut.looked += Math.abs(dx * k);
  p.x = e.clientX; p.y = e.clientY;
});
const endPtr = (e) => {
  if (e.pointerId === stickId) stickEnd();
  looks.delete(e.pointerId);
  if (!looks.size) canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function stickEnd() { stickId = null; sdx = sdy = 0; stick.classList.remove('on'); looks.clear(); canvas.classList.remove('dragging'); }

function readInput() {
  let fwd = 0, side = 0, turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  if (keys.has('KeyA')) side -= 1;
  if (keys.has('KeyD')) side += 1;
  if (keys.has('ArrowLeft') || keys.has('KeyQ')) turn += 1;
  if (keys.has('ArrowRight') || keys.has('KeyE')) turn -= 1;
  if (stickId !== null) {
    const m = Math.hypot(sdx, sdy);
    if (m > 0.12) { fwd += -sdy; side += sdx * 0.8; }
  }
  if (tut && turn) tut.looked += Math.abs(turn) * 0.03;
  return { fwd, side, turn };
}

// ------------------------------------------------------------------ loop
let lastFrame = performance.now(), stepT = 0;
function resize() {
  const w = innerWidth, h = innerHeight;
  world.resize(w, h);
}
addEventListener('resize', resize);
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!g) return;
  if (!paused && !hold) tick(dt);
  render(paused ? 0 : dt);
}
function tick(dt) {
  const inp = readInput();
  const ev = step(g, dt, inp);
  handle(ev);
  const moving = !g.found && (Math.abs(inp.fwd) + Math.abs(inp.side) > 0.1);
  if (moving) {
    view.bob += dt * 7.5;
    stepT -= dt; if (stepT <= 0) { stepT = 0.52; sound.step(g.ch.river && Math.abs(g.x - 52) < 4); }
  }
  view.torch = Math.max(0, view.torch - dt);
  tutTick();
  sound.update(g, dt);
  saidT -= dt; if (saidT <= 0) said.classList.remove('on');
  $('bCall').classList.toggle('cool', g.cool > 0);
  $('bWhistle').classList.toggle('cool', g.cool > 0);
  if (foundAt && performance.now() - foundAt > 2600) { foundAt = null; foundCard(); }
}
function render(dt) {
  world.frame(g, dt, view);
  placeSubs(dt);
  $('rose').setAttribute('transform', `rotate(${(g.yaw * 180 / Math.PI).toFixed(1)})`);
  $('cHint').setAttribute('transform', `rotate(${((g.yaw - hintAng) * 180 / Math.PI).toFixed(1)})`);
}

// ------------------------------------------------------------------ boot
resize();
if (DEMO) {
  // the preview: inside the stone circle, Fen waving through the fog
  g = newGame(1, 3);
  g.ch = Object.assign({}, g.ch, { density: 0.05 });
  world.build(g);
  world.scene.fog.density = 0.045;
  g.x = 3; g.z = -42; g.yaw = 0.12; g.pitch = 0.02;
  g.fen.x = -0.5; g.fen.z = -52; g.fen.sit = false; g.fen.moving = false; g.fen.wait = 1e9; g.fen.yaw = bearing(-0.5, -52, 3, -42);
  view.wave = true;
  $('chap').hidden = false; $('chapN').textContent = 'II'; $('chapName').textContent = 'The Stones';
  $('bWhistle').hidden = false;
  card.hidden = true; paused = false; hold = true;
  caption(LINES.first.stones[0], { x: -0.5, z: -52 }, 'fen', 999);
  caption('...olo...', { x: -21, z: -50 }, 'echo', 999);
  sayLine('Marco!');
  saidT = 999;
} else {
  titleCard();
  // a quiet scene behind the title
  g = newGame(Math.min(save.reached, CHAPTERS.length - 1), 1);
  world.build(g);
}
requestAnimationFrame((t) => { lastFrame = t; frame(t); window.toyboxReady?.(); });

if (DEBUG) {
  window.marco = {
    get g() { return g; }, world, sound, startChapter, hideCard, foundCard,
    set hold(v) { hold = v; }, get hold() { return hold; },
    ff(sec, inp = {}) { for (let t = 0; t < sec; t += 0.05) { handle(step(g, 0.05, inp)); } render(0.05); },
    call: doCall, flare: doFlare,
  };
}
