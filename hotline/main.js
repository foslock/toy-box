import { makeShift, makeTraining, randomCode, parseCode, codeString, WORDS, SHIFTS, MODULES, ROWS } from './gen.js';
import { createMachine } from './machine.js';
import { createBinder } from './binder.js';
import { unlock, sfx, setMuted } from './sound.js';

const Q = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const machineEl = $('#machine'), binderEl = $('#binder'), slips = $('#slips'), coach = $('#coach');
const SAVE = 'hotline-v1';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} };
save.cleared ||= {};

const G = { mode: null, machine: null, binder: null, shift: null, code: null, tut: null };
window.HL = G;

// ---------- views ----------
function setView(v) {
  document.body.classList.remove('v-none', 'v-machine', 'v-binder', 'v-both', 'show-binder');
  document.body.classList.add('v-' + v);
  sideTo('m');
}
function sideTo(s) {
  document.body.classList.toggle('show-binder', s === 'b');
  document.querySelectorAll('#solotabs button').forEach((b) => b.classList.toggle('on', b.dataset.v === s));
  G.side = s;
  G.tut?.check();
}
document.querySelectorAll('#solotabs button').forEach((b) => (b.onclick = () => { sfx.page(); sideTo(b.dataset.v); }));
const narrow = () => innerWidth < 1000;

// ---------- slips ----------
function slip(html, over = false) {
  slips.hidden = false;
  slips.classList.toggle('over', over);
  slips.innerHTML = `<div class="slip">${html}</div>`;
  slips.scrollTop = 0;
  const first = slips.querySelector('.opt, .sbtn:not(.ghost), input');
  if (first && !('ontouchstart' in window)) first.focus({ preventScroll: true });
  return slips.querySelector('.slip');
}
function closeSlips() { slips.hidden = true; slips.innerHTML = ''; }
const on = (sel, f) => slips.querySelectorAll(sel).forEach((b) => b.addEventListener('click', (e) => { unlock(); f(b, e); }));

function title() {
  teardown();
  setView('none');
  slip(`<h2>WHILE YOU WERE OUT</h2><div class="hstamp">HOTLINE</div>
    <div class="f">FOR <span class="hw">the night operator</span></div>
    <div class="f">FROM <span class="hw">the basement (the CTC-5)</span></div>
    <div class="f">TIME <span class="hw">3:10 am</span> &nbsp; EXT <span class="hw">4471</span></div>
    <div class="chk"><span class="x">TELEPHONED</span><span>CALLED TO SEE YOU</span><span class="x">PLEASE CALL</span><span class="x">URGENT</span></div>
    <div class="msg">MESSAGE <span class="hw">The traffic computer is acting up again. One of you goes down to the machine, one of you stays by the phone with the binder. Talk it through.</span></div>
    <div class="opts">
      <button class="opt ${save.trained ? 'tick' : ''}" data-go="training">Training shift<small>One screen. Marge walks you through both halves.</small></button>
      <button class="opt" data-go="machine">I'm at the machine<small>Pick a shift and read the code to your partner.</small></button>
      <button class="opt" data-go="binder">I'm on the hotline<small>Type the code your partner reads you. Their machine stays on their screen.</small></button>
      <button class="opt" data-go="solo">Both, by myself<small>Machine and binder on one screen.</small></button>
    </div>`);
  on('[data-go]', (b) => {
    const g = b.dataset.go;
    if (g === 'training') startTraining();
    if (g === 'machine') pickShift('machine');
    if (g === 'solo') pickShift('solo');
    if (g === 'binder') enterCode();
  });
}

function pickShift(mode) {
  slip(`<h2>WHICH SHIFT?</h2>
    <p class="note">${mode === 'solo' ? 'Just you tonight. The clock still runs.' : 'Your partner opens this page on their own phone and picks "I\'m on the hotline".'}</p>
    <div class="opts">${[1, 2, 3, 4].map((s) => `<button class="opt ${save.cleared[s] ? 'tick' : ''}" data-s="${s}">Shift ${s} · ${Math.round(SHIFTS[s].time / 60)} minutes<small>${SHIFTS[s].blurb}</small></button>`).join('')}</div>
    <div class="row2"><button class="sbtn ghost" data-back>Back</button></div>`);
  on('[data-s]', (b) => {
    const code = randomCode(+b.dataset.s);
    if (mode === 'solo') startShift(code, 'solo');
    else showCode(code);
  });
  on('[data-back]', title);
}

function showCode(code) {
  slip(`<h2>READ THIS OUT</h2>
    <div class="codebig"><span>SHIFT CODE</span>${code.shift} · ${WORDS[code.a]} · ${WORDS[code.b]}</div>
    <p>Your partner types it into their binder. Once they've got the READ FIRST page open, start the clock.</p>
    <div class="row2"><button class="sbtn" data-start>Start the clock</button></div>
    <div class="row2"><button class="sbtn ghost" data-new>Different code</button><button class="sbtn ghost" data-back>Back</button></div>`);
  on('[data-start]', () => startShift(code, 'machine'));
  on('[data-new]', () => showCode(randomCode(code.shift)));
  on('[data-back]', () => pickShift('machine'));
}

function enterCode(prefill = '') {
  const s = slip(`<h2>THE HOTLINE</h2>
    <p>Your partner is at the machine. Type the shift code they read you: a number and two words.</p>
    <input id="codein" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="2 PEACH ANVIL" value="${prefill}">
    <div class="heard" id="heard">&nbsp;</div>
    <div class="row2"><button class="sbtn" data-open disabled>Open the binder</button><button class="sbtn ghost" data-back>Back</button></div>`);
  const inp = s.querySelector('#codein'), heard = s.querySelector('#heard'), go = s.querySelector('[data-open]');
  const upd = () => {
    const c = parseCode(inp.value);
    const bits = [c.shift ? 'shift ' + c.shift : '', c.a != null ? WORDS[c.a].toLowerCase() : '', c.b != null ? WORDS[c.b].toLowerCase() : ''].filter(Boolean);
    heard.textContent = bits.length ? 'heard: ' + bits.join(' · ') : ' ';
    go.disabled = !c.ok;
    return c;
  };
  inp.addEventListener('input', upd);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (upd().ok) go.click(); } });
  upd();
  on('[data-open]', () => { const c = upd(); if (c.ok) openBinderOnly(c); });
  on('[data-back]', title);
}

// ---------- running a shift ----------
function teardown() {
  G.machine = null; G.binder = null; G.tut = null; G.mode = null;
  machineEl.innerHTML = ''; binderEl.innerHTML = '';
  coach.hidden = true;
  document.body.classList.remove('coaching');
  sfx.hum(false);
}

function startShift(code, mode) {
  teardown();
  closeSlips();
  G.code = code; G.mode = mode;
  G.shift = makeShift(code);
  setView(mode === 'solo' ? 'both' : 'machine');
  G.machine = createMachine(machineEl, G.shift, { onEvent: machineEvent });
  if (mode === 'solo') G.binder = createBinder(binderEl, G.shift, { onEvent: binderEvent });
  G.machine.start();
  sfx.hum(true);
}

function openBinderOnly(code) {
  teardown();
  closeSlips();
  G.code = code; G.mode = 'binder';
  G.shift = makeShift(code);
  setView('binder');
  G.binder = createBinder(binderEl, G.shift, { onEvent: binderEvent, hangup: true });
  sfx.ring();
}

function machineEvent(type, arg) {
  if (type === 'menu') return pauseMenu();
  if (type === 'end') return endSlip(arg);
  G.tut?.on(type, arg);
}
function binderEvent(type, arg) {
  if (type === 'hangup') return confirmHang();
  G.tut?.on(type, arg);
}

function pauseMenu() {
  if (!G.machine || G.machine.over) return;
  G.machine.paused = true;
  slip(`<h2>ON HOLD</h2><p class="note">${G.tut ? 'Training. No clock, no faults.' : 'The clock is stopped while this is up.'}</p>
    <div class="opts"><button class="opt" data-res>Back to the machine</button>
    ${G.shift.code ? `<button class="opt" data-code>Show the shift code<small>${codeString(G.shift.code).replace(' ', ' · ')}</small></button>` : ''}
    <button class="opt" data-mute>${document.body.dataset.muted ? 'Sound on' : 'Sound off'}</button>
    <button class="opt" data-quit>${G.tut ? 'Leave training' : 'Walk away'}<small>${G.tut ? 'Back to the message slip.' : 'Ends the shift. Everything goes green.'}</small></button></div>`, true);
  on('[data-res]', () => { closeSlips(); G.machine.paused = false; });
  on('[data-code]', (b) => { b.querySelector('small').style.fontSize = '20px'; });
  on('[data-mute]', () => { const m = !document.body.dataset.muted; if (m) document.body.dataset.muted = '1'; else delete document.body.dataset.muted; setMuted(m); closeSlips(); G.machine.paused = false; });
  on('[data-quit]', title);
}
function confirmHang() {
  slip(`<h2>HANG UP?</h2><p>The binder closes. You can open it again with the same code.</p>
    <div class="row2"><button class="sbtn" data-y>Hang up</button><button class="sbtn ghost" data-n>Keep reading</button></div>`, true);
  on('[data-y]', title);
  on('[data-n]', closeSlips);
}

function answerText(mod) {
  const s = mod.solution;
  switch (mod.id) {
    case 'switches': return s.map((b) => (b ? 'UP' : 'DN')).join(' ');
    case 'pressure': return 'dial ' + s;
    case 'cards': return 'card ' + (s + 1);
    case 'teletype': return s.join(', ');
    case 'lamp': return 'key ' + s;
  }
}

function endSlip(result) {
  const M = G.machine;
  if (!M) return;
  sfx.hum(false);
  if (G.tut) { G.tut.finish(); return; }
  const win = result === 'win';
  if (win) { save.cleared[G.shift.shift] = true; store(); }
  const used = G.shift.time - M.timeLeft;
  const mm = Math.floor(used / 60), ss = String(Math.floor(used % 60)).padStart(2, '0');
  const missed = G.shift.modules.filter((m) => !M.solved[m.id]);
  const next = Math.min(4, G.shift.shift + 1);
  slip(`<h2>WHILE YOU WERE OUT</h2><div class="hstamp" style="top:44px">${win ? 'FIXED' : 'GREEN'}</div>
    <div class="f">FOR <span class="hw">the night operator</span></div>
    <div class="f">RE <span class="hw">shift ${G.shift.shift} · ${WORDS[G.code.a].toLowerCase()} ${WORDS[G.code.b].toLowerCase()}</span></div>
    <div class="chk"><span class="${win ? 'x' : ''}">SIGNALS NORMAL</span><span class="${win ? '' : 'x'}">ALL GREEN</span><span class="${M.strikes ? 'x' : ''}">${M.strikes} FAULT${M.strikes === 1 ? '' : 'S'}</span><span class="x">${mm}:${ss} ON THE CLOCK</span></div>
    <div class="msg">MESSAGE <span class="hw">${win
      ? (M.strikes === 0 ? 'Not one fault. Marge says she has never seen that. She is lying, but still.' : 'Traffic plan back by itself. The county never knew. Go home.')
      : result === 'time' ? 'Every light in the county went green at 4:00 sharp. The phones have not stopped.' : 'Three faults and the CTC-5 gave up and went ALL-GREEN. Two fender benders and a very confused milk float.'}</span></div>
    ${missed.length ? `<p><b>What the machine wanted:</b></p><ul class="answers">${missed.map((m) => `<li>Panel ${MODULES[m.id].n}: ${answerText(m)}</li>`).join('')}</ul>` : ''}
    <div class="row2">${win && G.shift.shift < 4 ? `<button class="sbtn" data-next>Shift ${next}</button>` : ''}<button class="sbtn ${win && G.shift.shift < 4 ? 'ghost' : ''}" data-again>Same code again</button></div>
    <div class="row2"><button class="sbtn ghost" data-new>New code</button><button class="sbtn ghost" data-menu>Message slip</button></div>`, true);
  const go = (code) => (G.mode === 'solo' ? startShift(code, 'solo') : showCode(code));
  on('[data-next]', () => go(randomCode(next)));
  on('[data-again]', () => (G.mode === 'solo' ? startShift(G.code, 'solo') : startShift(G.code, 'machine')));
  on('[data-new]', () => go(randomCode(G.shift.shift)));
  on('[data-menu]', title);
}

// ---------- training: Marge on a sticky note ----------
function startTraining() {
  teardown();
  closeSlips();
  G.mode = 'training';
  G.shift = makeTraining();
  setView('both');
  G.machine = createMachine(machineEl, G.shift, { onEvent: machineEvent });
  G.binder = createBinder(binderEl, G.shift, { onEvent: binderEvent });
  G.machine.start();
  sfx.hum(true);
  G.tut = tutorial();
}

function tutorial() {
  const T = { i: 0, flags: {} };
  const plate = () => machineEl.querySelector('.plate');
  const panel = (id) => machineEl.querySelector(`.panel[data-id=${id}]`);
  const tab = (id) => binderEl.querySelector(`.tab[data-p=${id}]`);
  const side = (want) => (narrow() && G.side !== want ? want : null);
  // each step: text, highlight, done() to auto-advance, or a button
  const steps = [
    { say: () => `Evening. I'm Marge. Normally one of you is down here at the machine and one of you is on the phone with this binder. Tonight you're doing both, so you can see how it goes.`, btn: 'Go on' },
    { say: () => `Everything starts with the <b>plate</b>: serial number, REV letter, stickers. The binder can't see it, so whoever's at the machine reads it out.`, hl: plate, want: 'm', btn: 'Got it' },
    { say: () => `Now the binder. ${narrow() ? 'Tap BINDER at the bottom, then open' : 'Open'} the <b>READ FIRST</b> tab.`, hl: () => tab('first'), want: 'b', done: () => G.binder.page === 'first' && (!narrow() || G.side === 'b') && T.flags.sawFirst },
    { say: () => `Rule 3 is the big one: a memo only counts if it applies to <i>this</i> machine. Now open <b>1 SWITCHES</b>.`, hl: () => tab('switches'), want: 'b', done: () => G.binder.page === 'switches' },
    { say: () => `Read the three lamps on panel 1 (amber, green, green) and find that row in Table S. Then scroll down: there's a memo stapled behind it.`, want: 'b', btn: 'Found it' },
    { say: () => `The memo applies to machines with the <b>1974 UPGRADE</b> sticker. Ours has one. So it counts: read the row <b>right to left</b>.`, hl: plate, btn: 'Right to left' },
    { say: () => `So: UP UP DN UP DN DN, backwards, is <b>DN DN UP DN UP UP</b>. ${narrow() ? 'Back to the MACHINE tab, set' : 'Set'} switches 1 to 6 like that, then press <b>SET</b>.`, hl: () => panel('switches'), want: 'm', done: () => G.machine.solved.switches },
    { say: () => `Green light. Panel 3 next. ${narrow() ? 'In the binder' : 'Over in the binder'}, open <b>3 CARDS</b>. This time there are two memos and they disagree.`, hl: () => tab('cards'), want: 'b', done: () => G.binder.page === 'cards' },
    { say: () => `Both say "all machines", so both count. Rule 4: when two that count disagree, the <b>newer</b> one wins. Compare the dates.`, want: 'b', btn: 'Newer one wins' },
    { say: () => `1977 beats 1975, so count the <b>MIDDLE</b> row. The card with the most holes there: tap it, then <b>FEED</b>.`, hl: () => panel('cards'), want: 'm', done: () => G.machine.solved.cards },
  ];
  const wrong = {
    switches: `Not quite. Row for AMBER · GREEN · GREEN, read backwards: DN DN UP DN UP UP. No fault in training.`,
    cards: `Not that one. MIDDLE row, most holes. Count carefully. No fault in training.`,
  };
  let hl = null;
  const render = (extra) => {
    const st = steps[T.i];
    if (!st) return;
    hl?.classList.remove('hl');
    hl = st.hl ? st.hl() : null;
    hl?.classList.add('hl');
    coach.hidden = false;
    document.body.classList.add('coaching');
    coach.innerHTML = `<div class="who">— from the desk of Marge, night supervisor</div>${extra || st.say()}
      <div>${st.btn ? `<button class="cbtn" data-next>${st.btn}</button>` : ''}${T.i === 0 ? '<button class="cbtn ghost" data-skip>Skip training</button>' : ''}</div>`;
    coach.querySelector('[data-next]')?.addEventListener('click', () => { unlock(); next(); });
    coach.querySelector('[data-skip]')?.addEventListener('click', () => { save.trained = true; store(); title(); });
    // on a phone, ping the half you need
    document.querySelectorAll('#solotabs button').forEach((b) => b.classList.toggle('ping', !!(st.want && narrow() && G.side !== st.want && b.dataset.v === st.want)));
    if (hl && (!narrow() || G.side === st.want || !st.want)) hl.scrollIntoView({ block: narrow() && hl.classList.contains('panel') ? 'start' : 'nearest', behavior: 'smooth' });
  };
  const next = () => { T.i++; if (T.i < steps.length) render(); };
  T.check = () => {
    const st = steps[T.i];
    if (st?.done && st.done()) next();
    else if (st) render(T.lastExtra);
  };
  T.on = (type, arg) => {
    if (type === 'page' && arg === 'first') T.flags.sawFirst = true;
    if (type === 'strike') { T.lastExtra = wrong[arg]; render(T.lastExtra); return; }
    if (type === 'solved') T.lastExtra = null;
    const st = steps[T.i];
    if (st?.done && st.done()) { T.lastExtra = null; next(); }
  };
  T.finish = () => {
    hl?.classList.remove('hl');
    coach.hidden = true;
    document.body.classList.remove('coaching');
    save.trained = true; store();
    slip(`<h2>WHILE YOU WERE OUT</h2>
      <div class="msg">MESSAGE <span class="hw">That's the job. On a real shift there's a clock, three faults and it all goes green, and the binder is on someone else's phone, so you'll be reading things out loud. Later shifts add Duffy (ignore him), drafts (ignore those) and my sticky notes (don't ignore those). — Marge</span></div><div class="hstamp inline">TRAINED</div>
      <div class="row2"><button class="sbtn" data-menu>Back to the message slip</button></div>`, true);
    on('[data-menu]', title);
  };
  render();
  return T;
}

// ---------- keys ----------
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (!slips.hidden && (e.key === 'Enter' || e.key === ' ') && document.activeElement?.closest?.('#slips') == null) {
    const b = slips.querySelector('.sbtn:not(.ghost), .opt'); if (b) { e.preventDefault(); b.click(); }
    return;
  }
  if (e.key === 'Escape') {
    if (!slips.hidden && G.machine) { slips.querySelector('[data-res]')?.click(); return; }
    if (!slips.hidden && G.mode === 'binder') { slips.querySelector('[data-n]')?.click(); return; }
    if (G.machine && !G.machine.over) pauseMenu();
    return;
  }
  if (!slips.hidden) return;
  if (G.binder && /^[0-9]$/.test(e.key) && (G.mode === 'binder' || e.altKey || !document.activeElement?.closest?.('#machine'))) {
    const p = G.binder.list[+e.key === 0 ? 0 : (+e.key - 1)];
    if (p && e.key !== '0') { G.binder.show(p.id); if (G.mode !== 'binder' && narrow()) sideTo('b'); }
  }
  if (G.mode && G.mode !== 'binder' && G.mode !== 'machine' && (e.key === 'Tab' && e.shiftKey === false && e.ctrlKey)) sideTo(G.side === 'm' ? 'b' : 'm');
});
document.addEventListener('pointerdown', unlock, { capture: true });

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (!G.hold && G.machine) G.machine.tick(dt);
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.machine && !G.machine.over && G.mode !== 'training' && slips.hidden) pauseMenu();
});
addEventListener('resize', () => G.tut?.check());

// ---------- start ----------
if (Q.has('demo')) {
  // the board's preview: one person running shift 3 on a laptop, a couple of panels in
  const code = { shift: 4, a: WORDS.indexOf('PEACH'), b: WORDS.indexOf('ANVIL') };
  startShift(code, 'solo');
  sfx.hum(false);
  const M = G.machine;
  M.timeLeft = 412;
  M.drawClock();
  M.log('PANEL 1 NOMINAL');
  M.solved.switches = true; M.panels.switches.classList.add('done');
  M.strikes = 1; machineEl.querySelectorAll('.faults i')[0].classList.add('on');
  M.t = 3.2;
  const cards = machineEl.querySelectorAll('.card'); cards[1]?.classList.add('sel');
  G.binder.show('cards', true);
  closeSlips();
  G.hold = Q.has('hold');
} else if (Q.has('debug') && Q.get('shift')) {
  const c = parseCode(Q.get('shift'));
  startShift(c.ok ? c : randomCode(+Q.get('shift') || 1), Q.get('mode') || 'solo');
} else title();
requestAnimationFrame(frame);
window.toyboxReady?.();
