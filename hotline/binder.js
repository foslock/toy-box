// The binder: the hotline's half. Typewritten procedures with memos stapled behind them.
import { MODULES, AUTHORS, MONTHS, ROWS, condText, codeString } from './gen.js';
import { sfx } from './sound.js';

const UPDN = (pat) => pat.map((b) => (b ? 'UP' : 'DN')).join(' ');
const dateStr = (d) => `${d.d} ${MONTHS[d.m]} ${d.y}`;
const SRC = {
  serial: 'the LAST DIGIT of the serial number',
  stickers: 'the NUMBER OF STICKERS on the plate (no stickers = 0)',
  rev: 'the REV letter as a number (A=1, B=2, C=3, D=4, E=5)',
};

// what a memo tells you to do, in the voice of a memo
function instr(mod, m) {
  const v = m.value;
  switch (mod.id) {
    case 'switches':
      if (m.param === 'reverse') return v ? 'Since the bank was rewired, Table S must be read <b>RIGHT TO LEFT</b>: the last mark in the row is switch 1.' : 'Table S is read <b>LEFT TO RIGHT</b>, as printed. Ignore anything you have heard about reading it backwards.';
      if (m.param === 'invert') return v ? 'The switch bank on these was mounted upside down. Set every switch <b>THE OPPOSITE WAY</b> to Table S.' : 'The bank has been remounted the right way up. Set the switches <b>EXACTLY AS</b> Table S shows, no flipping.';
      return `There is a typing error in Table S. The row for <b>${v.combo.join(' · ')}</b> should read <b>${UPDN(v.pat)}</b>.`;
    case 'pressure':
      if (m.param === 'source') return `For step 2, do not use what it says. Use <b>${SRC[v]}</b>.`;
      return `The <b>${m.param.slice(1)}</b> zone number is now <b>${v}</b>.`;
    case 'cards':
      if (m.param === 'row') return `Since the reader heads were moved, count the <b>${v}</b> row of holes instead.`;
      return v === 'FEWEST' ? 'Feed the card with the <b>FEWEST</b> holes in that row, not the most. The other way jams the reader.' : 'Feed the card with the <b>MOST</b> holes in that row, like it says.';
    case 'teletype':
      if (m.param === 'reverse') return v ? 'Key sequences from Table T go in <b>BACKWARDS</b>, last key first. The keyboard is mirrored.' : 'Key sequences go in <b>FORWARDS</b>, first key first, as printed. The backwards business was a misunderstanding.';
      return `Table T is wrong for <b>FAULT ${v.code}</b>. It should be <b>${v.seq.join(', ')}</b>.`;
    case 'lamp':
      if (m.param === 'swap') return v ? 'The lamp relay was rewired: what looks <b>LONG</b> is really short and what looks <b>SHORT</b> is really long. Swap them before using Table L.' : 'The relay has been put back. <b>LONG means long</b>, short means short. Use Table L as the operator reads it.';
      return v ? `The keypad was refitted wrongly. Press the key <b>${v} HIGHER</b> than Table L says (after 9 comes 1).` : 'The keypad is fine. Press <b>exactly the key</b> Table L says.';
  }
}
function stickyInstr(mod, m) {
  return instr(mod, m).replace(/<\/?b>/g, '').replace(/^Since [^,:]*,? ?/, '').replace(/^The keypad was refitted wrongly\. /, '');
}
const SUBJECTS = ['RE: %', '% (AGAIN)', 'CORRECTION — %', 'RE: RE: %', '% — PLEASE READ', 'URGENT: %'];

function procedure(mod, shift) {
  const b = mod.base;
  switch (mod.id) {
    case 'switches':
      return `<ol><li>Have the operator read the <b>three lamps</b> above the switches, left to right.</li>
        <li>Find that row in <b>TABLE S</b>.</li>
        <li>Set switches 1 to 6 to match the row, left to right. <b>UP</b> is up, <b>DN</b> is down.</li>
        <li>Press <b>SET</b>.</li></ol>
        <div class="tt">TABLE S</div><table><tr><th>LAMPS</th><th>SWITCHES 1–6</th></tr>
        ${mod.table.map((r) => `<tr><td>${r.combo.join(' · ')}</td><td>${UPDN(r.pat)}</td></tr>`).join('')}</table>`;
    case 'pressure':
      return `<ol><li>Have the operator read the <b>gauge</b>: is the needle in LOW, NORMAL or HIGH?</li>
        <li>Take ${SRC[b.source]}.</li>
        <li>Add the zone number: <b>LOW ${b.zLOW}</b>, <b>NORMAL ${b.zNORMAL}</b>, <b>HIGH ${b.zHIGH}</b>.</li>
        <li>If that comes to 10 or more, drop the tens (13 → 3).</li>
        <li>Turn the <b>dial</b> to it and press <b>ENGAGE</b>.</li></ol>`;
    case 'cards':
      return `<ol><li>There are four punch cards in the hopper, numbered <b>1 to 4</b> from the left. Each has three rows of holes.</li>
        <li>Have the operator count the holes in the <b>${b.row}</b> row of every card.</li>
        <li>Feed the card with the <b>MOST</b> holes in that row: tap it, then <b>FEED</b>.</li></ol>`;
    case 'teletype':
      return `<ol><li>The teletype tape on panel 4 shows a <b>FAULT</b> code.</li>
        <li>Find it in <b>TABLE T</b>.</li>
        <li>Have the operator press the keys in order. A wrong key resets the whole sequence (and counts as a fault).</li></ol>
        <div class="tt">TABLE T</div><table><tr><th>FAULT</th><th>KEYS, IN ORDER</th></tr>
        ${mod.table.map((r) => `<tr><td>${r.code}</td><td>${r.seq.join(', ')}</td></tr>`).join('')}</table>`;
    case 'lamp':
      return `<ol><li>The signal lamp blinks <b>three times</b>, then rests. Have the operator call each blink <b>SHORT</b> or <b>LONG</b>.</li>
        <li>Find the pattern in <b>TABLE L</b> and have them press that key.</li></ol>
        <div class="tt">TABLE L</div><table><tr><th>BLINKS</th><th>KEY</th></tr>
        ${mod.table.map((r) => `<tr><td>${r.pat.split('').map((c) => (c === 'S' ? 'SHORT' : 'LONG')).join(' · ')}</td><td>${r.n}</td></tr>`).join('')}</table>`;
  }
}

function memoHTML(mod, m, i) {
  if (m.sticky) return `<div class="sticky ${i % 2 ? 'left' : ''}">${MODULES[mod.id].tab.toLowerCase()}: ${stickyInstr(mod, m)}<br>— M.</div>`;
  const a = AUTHORS[m.author];
  const subj = SUBJECTS[(i + mod.id.length) % SUBJECTS.length].replace('%', MODULES[mod.id].name);
  return `<div class="memo f${a.font}">
    <div class="mh">INTER-OFFICE MEMORANDUM</div>
    <div class="mf"><span>TO:</span><span>Hotline staff</span><span>FROM:</span><span>${a.name}, ${a.dept}</span><span>DATE:</span><span>${dateStr(m.date)}</span><span>RE:</span><span>${subj}</span></div>
    ${m.draft ? '<span class="stamp">DRAFT</span>' : ''}
    <div class="applies">Applies to ${condText(m.cond)}.</div>
    <div>${instr(mod, m)}</div>
    <div class="sig">${a.sign}</div></div>`;
}

function rulesHTML(shift) {
  const r = shift.rules;
  const items = [
    'Get the operator to read you the <b>PLATE</b> first: the serial number, the REV letter and every sticker. You will need it.',
    'Each panel has its own page. Follow the procedure on it.',
    'Memos are stapled behind the procedures. A memo only counts if it <b>applies to this machine</b>. If it counts, it beats the procedure.',
  ];
  if (r >= 4) items.push('If two memos that count disagree about the same thing, the <b>NEWER</b> one wins.');
  if (r >= 5) items.push('Nothing from <b>R. DUFFY</b> counts. He doesn\'t work here any more. <b>DRAFT</b>s don\'t count either.');
  if (r >= 6) items.push('If one of my <b>sticky notes</b> disagrees with anything, procedure or memo, my note wins. — M.');
  return items.map((x) => `<li>${x}</li>`).join('');
}

export function createBinder(root, shift, opts = {}) {
  const B = { page: 'first', events: opts.onEvent || (() => {}) };
  root.innerHTML = '';
  const tabs = document.createElement('div');
  tabs.className = 'tabs';
  const pages = document.createElement('div');
  pages.className = 'pages';
  root.append(tabs, pages);
  const list = [{ id: 'first', tab: 'READ FIRST' }, ...shift.modules.map((m) => ({ id: m.id, tab: `${MODULES[m.id].n} ${MODULES[m.id].tab}` }))];
  for (const p of list) {
    const b = document.createElement('button');
    b.className = 'tab'; b.dataset.p = p.id; b.textContent = p.tab;
    b.onclick = () => B.show(p.id);
    tabs.append(b);
  }
  if (opts.hangup) {
    const b = document.createElement('button');
    b.className = 'tab hang'; b.textContent = 'HANG UP';
    b.onclick = () => B.events('hangup');
    tabs.append(b);
  }
  let scribN = 0;
  const scrib = () => {
    const s = shift.scribbles[scribN++ % shift.scribbles.length];
    return `<span class="scrib" style="transform:rotate(${(scribN % 2 ? -1 : 1) * (2 + scribN % 3)}deg)">${s}</span>`;
  };
  B.html = {};
  B.html.first = `<h1>CTC-5 Hotline · Read First</h1><div class="sub">Night operations binder · keep by the phone</div>
    ${scrib()}
    <ol class="rules">${rulesHTML(shift)}</ol>
    <p>Three wrong moves on the machine and it goes to ALL-GREEN on its own. So does running out of time. Nobody wants that. Take it slow and read it back.</p>
    ${shift.code ? `<div class="checkline">This binder is set up for <b>SHIFT ${codeString(shift.code).replace(' ', ' · ')}</b>. The top of the operator's machine should say the same. If it doesn't, one of you typed the code wrong.</div>` : ''}
    <div class="sticky">Ask for the plate FIRST. Every time. — M.</div><div class="ring"></div>`;
  for (const mod of shift.modules) {
    const info = MODULES[mod.id];
    const ordered = mod.memos.filter((m) => !m.sticky).sort((a, b) => (a.id < b.id ? -1 : 1));
    const stickies = mod.memos.filter((m) => m.sticky);
    B.html[mod.id] = `<h1>Panel ${info.n} · ${info.name}</h1><div class="sub">Procedure ${info.n}-A · revised ${['MAR', 'JUN', 'OCT', 'JAN', 'AUG'][info.n - 1]} 1972</div>
      ${info.n % 2 ? scrib() : ''}
      ${procedure(mod, shift)}
      ${stickies.map((m, i) => memoHTML(mod, m, i)).join('')}
      ${ordered.length ? `<div class="tt">MEMOS ON FILE (${ordered.length})</div>` : '<div class="tt">NO MEMOS ON FILE</div>'}
      ${ordered.map((m, i) => memoHTML(mod, m, i)).join('')}
      ${info.n % 2 ? '' : '<div class="ring" style="top:auto;bottom:60px"></div>'}`;
  }
  const els = {};
  for (const p of list) {
    const a = document.createElement('article');
    a.className = 'page'; a.dataset.p = p.id; a.innerHTML = B.html[p.id]; a.hidden = true;
    pages.append(a); els[p.id] = a;
  }
  const scrollMem = {};
  B.show = (id, quiet) => {
    if (!els[id]) return;
    scrollMem[B.page] = pages.scrollTop;
    B.page = id;
    for (const [k, e] of Object.entries(els)) e.hidden = k !== id;
    tabs.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.p === id));
    pages.scrollTop = scrollMem[id] || 0;
    if (!quiet) sfx.page();
    tabs.querySelector(`[data-p="${id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    B.events('page', id);
  };
  B.list = list;
  B.tabs = tabs;
  B.show('first', true);
  return B;
}
