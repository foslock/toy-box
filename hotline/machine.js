// The CTC-5: the operator's half. Builds the panels into #machine and checks what they do.
import { MODULES, ZONES, KEYS, ROWS, codeString } from './gen.js';
import { sfx } from './sound.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (s) => { s = Math.max(0, Math.ceil(s)); return [Math.floor(s / 60), s % 60]; };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

export function createMachine(root, shift, opts = {}) {
  const training = !!shift.training;
  const M = {
    shift, solved: {}, strikes: 0, timeLeft: shift.time, over: false, result: null, t: 0, paused: false,
    sw: shift.modules.find((m) => m.id === 'switches')?.state.start.slice(),
    dial: 0, cardSel: -1, seq: [], padDown: null,
    events: opts.onEvent || (() => {}), tickers: [],
  };
  root.innerHTML = '';
  const head = h('div', 'mhead');
  head.innerHTML = `
    <div class="brand">CTC-5<small>CENTRAL TRAFFIC CONTROL</small></div>
    ${shift.code ? `<div class="shiftcode">SHIFT ${codeString(shift.code).replace(' ', ' · ')}</div>` : '<div class="shiftcode">TRAINING</div>'}
    <div class="grow"></div>
    ${training ? '' : `<div class="clockbox"><small>ALL-GREEN IN</small><div class="nixie"><span>0</span><span>0</span><span class="colon">:</span><span>0</span><span>0</span></div></div>
    <div class="faultbox"><small>FAULTS</small><div class="faults"><i></i><i></i><i></i></div></div>`}
    <button class="mbtn" data-act="menu">MENU</button>`;
  root.append(head);
  const body = h('div', 'mbody');
  const grid = h('div', 'mgrid');
  body.append(grid);
  root.append(body);
  head.querySelector('[data-act=menu]').onclick = () => M.events('menu');

  // plate, stickers and console log
  const plate = h('div', 'plate');
  const p = shift.plate;
  plate.innerHTML = `
    <div class="serialplate"><div class="pl1">CTC-5 · COUNTY OF ALDER</div>
      <div class="pl2"><div><b>SERIAL No.</b><span class="big">${p.serial}</span></div><div><b>REV</b><span class="big">${p.rev}</span></div></div></div>
    <div class="stickers">${p.stickers.length ? p.stickers.map((s) => `<span class="sticker s${['1974 UPGRADE', 'MK II CORE', 'TELETYPE B'].indexOf(s)}">${s}</span>`).join('') : '<span class="sticker none">(no stickers)</span>'}</div>
    <div class="console" aria-live="polite"></div>`;
  grid.append(plate);
  const con = plate.querySelector('.console');
  M.log = (line, warn) => {
    const d = h('div', warn ? 'warn' : '', line);
    con.append(d);
    while (con.children.length > 4) con.firstChild.remove();
    sfx.type(Math.min(10, 3 + (line.length >> 2)));
  };

  const panels = {};
  for (const mod of shift.modules) {
    const info = MODULES[mod.id];
    const el = h('div', 'panel');
    el.dataset.id = mod.id;
    el.innerHTML = `<div class="ptitle"><span class="pnum">${info.n}</span>${info.name}<span class="oklabel">OK</span><i class="ok"></i></div><div class="pbody"></div>`;
    grid.append(el);
    panels[mod.id] = el;
    BUILD[mod.id](M, mod, el.querySelector('.pbody'));
  }
  M.panels = panels;

  M.solve = (id) => {
    if (M.solved[id]) return;
    M.solved[id] = true;
    panels[id].classList.add('done');
    sfx.relay();
    M.log(`PANEL ${MODULES[id].n} NOMINAL`);
    M.events('solved', id);
    if (shift.modules.every((m) => M.solved[m.id])) {
      M.over = true; M.result = 'win';
      setTimeout(() => { sfx.win(); M.log('SIGNAL PLAN RESTORED'); }, 500);
      setTimeout(() => M.events('end', 'win'), 1400);
    }
  };
  M.strike = (id, why) => {
    const el = panels[id];
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    sfx.buzz();
    if (training) { M.log(`PANEL ${MODULES[id].n}: NOT ACCEPTED`, true); M.events('strike', id); return; }
    M.strikes++;
    head.querySelectorAll('.faults i').forEach((b, i) => b.classList.toggle('on', i < M.strikes));
    M.log(`OPERATOR ERROR · PANEL ${MODULES[id].n} · FAULT ${M.strikes} OF 3`, true);
    M.events('strike', id);
    if (M.strikes >= 3) M.lose('faults');
  };
  M.lose = (why) => {
    if (M.over) return;
    M.over = true; M.result = why;
    sfx.alarm();
    M.log('ALL SIGNALS GREEN', true);
    setTimeout(() => M.events('end', why), 1600);
  };

  const nix = head.querySelectorAll('.nixie span:not(.colon)');
  const nixie = head.querySelector('.nixie');
  let lastShown = -1;
  M.drawClock = () => {
    if (!nix.length) return;
    const [mm, ss] = fmt(M.timeLeft);
    const k = mm * 60 + ss;
    if (k === lastShown) return;
    lastShown = k;
    const s = String(mm).padStart(2, '0') + String(ss).padStart(2, '0');
    nix.forEach((n, i) => (n.textContent = s[i]));
    nixie.classList.toggle('low', M.timeLeft <= 30);
  };
  M.tick = (dt) => {
    M.t += dt;
    for (const f of M.tickers) f(dt);
    if (M.over || M.paused || training || !M.started) return;
    M.timeLeft -= dt;
    if (M.timeLeft <= 0) { M.timeLeft = 0; M.drawClock(); M.lose('time'); return; }
    M.drawClock();
  };
  M.start = () => {
    M.started = true;
    M.log('CTC-5 ONLINE · SIGNAL PLAN CORRUPT');
    if (!training) setTimeout(() => !M.over && M.log(`ALL-GREEN IN ${fmt(M.timeLeft)[0]} MIN UNLESS CORRECTED`, true), 900);
    for (const mod of shift.modules) if (mod.id === 'teletype') setTimeout(() => !M.over && M.log(`*** FAULT ${mod.state.code} ***`), 1800);
  };
  M.drawClock();
  return M;
}

// ---------- per-panel builders ----------
const BUILD = {
  switches(M, mod, el) {
    el.innerHTML = `<div class="lamps">${mod.state.lamps.map((c) => `<i class="jewel ${c}" title="${c}"></i>`).join('')}</div>
      <div class="toggles">${M.sw.map((u, i) => `<button class="toggle" aria-pressed="${u}" aria-label="Switch ${i + 1}"><span class="ud">UP</span><span class="base"></span><span class="lever"></span><span class="tn">${i + 1}</span></button>`).join('')}</div>
      <button class="bigbtn" data-a="set">SET</button>`;
    el.querySelectorAll('.toggle').forEach((b, i) => {
      b.onclick = () => { M.sw[i] = !M.sw[i]; b.setAttribute('aria-pressed', M.sw[i]); sfx.toggle(); M.events('act', 'switches'); };
    });
    el.querySelector('[data-a=set]').onclick = () => {
      if (M.over || M.solved.switches) return;
      sfx.press();
      if (same(M.sw, mod.solution)) M.solve('switches'); else M.strike('switches');
    };
  },

  pressure(M, mod, el) {
    const zoneArc = (a0, a1, col) => {
      const P = (v, r) => { const a = Math.PI * (1 - v / 100); return [105 + r * Math.cos(a), 108 - r * Math.sin(a)]; };
      const [x0, y0] = P(a0, 88), [x1, y1] = P(a1, 88);
      return `<path d="M${x0} ${y0} A88 88 0 0 1 ${x1} ${y1}" stroke="${col}" stroke-width="16" fill="none"/>`;
    };
    const lab = (v, t) => { const a = Math.PI * (1 - v / 100); return `<text x="${105 + 54 * Math.cos(a)}" y="${108 - 54 * Math.sin(a) + 4}" text-anchor="middle" font-size="12" font-weight="700" letter-spacing="1" fill="#f1e6cc">${t}</text>`; };
    el.innerHTML = `<svg class="gauge" viewBox="0 0 210 118" font-family="Barlow Condensed">
        <path d="M10 108 A95 95 0 0 1 200 108 Z" fill="#efe6cf"/><path d="M14 108 A91 91 0 0 1 196 108" fill="none" stroke="#2b1f19" stroke-width="3"/>
        ${zoneArc(0, 32, '#c9c1ad')}${zoneArc(32, 68, '#4f9a3a')}${zoneArc(68, 100, '#c3381e')}
        <g fill="#2b1f19">${[...Array(11)].map((_, i) => { const a = Math.PI * (1 - i / 10); return `<rect x="-1" y="-6" width="2" height="12" transform="translate(${105 + 74 * Math.cos(a)} ${108 - 74 * Math.sin(a)}) rotate(${90 - i * 18})"/>`; }).join('')}</g>
        <g style="paint-order:stroke" stroke="#2b1f19" stroke-width="3">${lab(16, 'LOW')}${lab(50, 'NORMAL')}${lab(84, 'HIGH')}</g>
        <g class="needle"><path d="M103 108 L105 30 L107 108 Z" fill="#1a120c"/></g><circle cx="105" cy="108" r="7" fill="#2b1f19"/></svg>
      <div class="dialwrap"><div class="knob" tabindex="0" role="slider" aria-label="Dial" aria-valuemin="0" aria-valuemax="9" aria-valuenow="0"><div class="ptr"></div></div></div>
      <button class="bigbtn" data-a="engage">ENGAGE</button>`;
    const wrap = el.querySelector('.dialwrap');
    const knob = el.querySelector('.knob');
    const ptr = knob.querySelector('.ptr');
    const nums = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const b = h('button', 'dialnum', i);
      b.style.left = 98 + 82 * Math.cos(a) + 'px';
      b.style.top = 98 + 82 * Math.sin(a) + 'px';
      b.onclick = () => set(i);
      b.setAttribute('aria-label', 'Dial ' + i);
      wrap.append(b); nums.push(b);
    }
    const set = (v) => {
      v = ((v % 10) + 10) % 10;
      if (v !== M.dial) sfx.tick();
      M.dial = v;
      ptr.style.transform = `rotate(${v * 36}deg)`;
      knob.setAttribute('aria-valuenow', v);
      nums.forEach((n, i) => n.classList.toggle('on', i === v));
      M.events('act', 'pressure');
    };
    set(0);
    knob.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(M.dial + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(M.dial - 1); e.preventDefault(); }
      if (/^[0-9]$/.test(e.key)) set(+e.key);
    });
    knob.addEventListener('pointerdown', (e) => {
      knob.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const r = knob.getBoundingClientRect();
        const a = Math.atan2(ev.clientY - (r.top + r.height / 2), ev.clientX - (r.left + r.width / 2)) + Math.PI / 2;
        set(Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 10) % 10);
      };
      const up = () => { knob.removeEventListener('pointermove', move); knob.removeEventListener('pointerup', up); knob.removeEventListener('pointercancel', up); };
      knob.addEventListener('pointermove', move); knob.addEventListener('pointerup', up); knob.addEventListener('pointercancel', up);
    });
    const needle = el.querySelector('.needle');
    M.tickers.push(() => {
      const v = mod.state.needle + Math.sin(M.t * 2.3) * 1.6 + Math.sin(M.t * 7.1) * 0.6;
      needle.setAttribute('transform', `rotate(${(v / 100) * 180 - 90} 105 108)`);
    });
    el.querySelector('[data-a=engage]').onclick = () => {
      if (M.over || M.solved.pressure) return;
      sfx.press();
      if (M.dial === mod.solution) M.solve('pressure'); else M.strike('pressure');
    };
  },

  cards(M, mod, el) {
    el.innerHTML = `<div class="hopper">${mod.state.cards.map((c, i) => `<div class="cardcol"><button class="card ${c.clip ? '' : 'noclip'}" aria-label="Card ${i + 1}"><span class="prog">PROG ${c.prog}</span>
        ${c.holes.map((row) => `<span class="hrow">${row.map((x) => `<i class="${x ? 'h' : ''}"></i>`).join('')}</span>`).join('')}</button><div class="slotno">${i + 1}</div></div>`).join('')}</div>
      <div class="label">PICK A CARD · THEN FEED</div>
      <button class="bigbtn" data-a="feed">FEED</button>`;
    const cards = el.querySelectorAll('.card');
    cards.forEach((b, i) => (b.onclick = () => { M.cardSel = M.cardSel === i ? -1 : i; cards.forEach((c, k) => c.classList.toggle('sel', k === M.cardSel)); sfx.card(); M.events('act', 'cards'); }));
    el.querySelector('[data-a=feed]').onclick = () => {
      if (M.over || M.solved.cards || M.cardSel < 0) { sfx.tick(); return; }
      sfx.feed();
      if (M.cardSel === mod.solution) M.solve('cards');
      else { M.strike('cards'); }
      M.cardSel = -1; cards.forEach((c) => c.classList.remove('sel'));
    };
  },

  teletype(M, mod, el) {
    el.innerHTML = `<div class="tape">FAULT ${mod.state.code}</div><div class="progress"><i></i><i></i><i></i></div>
      <div class="keys">${KEYS.map((k, i) => `<button class="key k${i}">${k}</button>`).join('')}</div>`;
    const prog = el.querySelectorAll('.progress i');
    const show = () => prog.forEach((p, i) => p.classList.toggle('on', i < M.seq.length));
    el.querySelectorAll('.key').forEach((b, i) => (b.onclick = () => {
      if (M.over || M.solved.teletype) return;
      sfx.press();
      M.seq.push(KEYS[i]);
      const n = M.seq.length;
      if (mod.solution[n - 1] !== KEYS[i]) { M.seq = []; show(); M.strike('teletype'); return; }
      show();
      M.events('act', 'teletype');
      if (n === mod.solution.length) M.solve('teletype');
    }));
  },

  lamp(M, mod, el) {
    el.innerHTML = `<i class="jewel bigjewel off"></i><div class="label">THREE BLINKS · THEN A REST</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button>${n}</button>`).join('')}</div>`;
    const lamp = el.querySelector('.jewel');
    // short 0.25s, long 0.85s, gaps 0.4s, rest 1.8s
    const steps = [];
    for (const c of mod.state.pat) { steps.push([1, c === 'S' ? 0.25 : 0.85]); steps.push([0, 0.4]); }
    steps[steps.length - 1][1] = 1.8;
    const total = steps.reduce((a, s) => a + s[1], 0);
    let lit = null;
    M.tickers.push(() => {
      if (M.solved.lamp) { if (lit !== false) { lamp.className = 'jewel bigjewel off'; lit = false; } return; }
      let t = (M.t + 0.6) % total, on = 0;
      for (const [o, d] of steps) { if (t < d) { on = o; break; } t -= d; }
      if (!!on !== lit) { lit = !!on; lamp.className = 'jewel bigjewel ' + (lit ? 'lit' : 'off'); }
    });
    el.querySelectorAll('.pad button').forEach((b, i) => (b.onclick = () => {
      if (M.over || M.solved.lamp) return;
      sfx.press();
      if (i + 1 === mod.solution) M.solve('lamp'); else M.strike('lamp');
    }));
  },
};
