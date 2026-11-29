// Hotline: everything both screens need, generated from a shift code.
// The machine and the binder each run makeShift(code) and get the same world.
// No DOM in here, so Node can check every seed.

export const WORDS = ['APPLE', 'ANVIL', 'BADGER', 'BANJO', 'BISCUIT', 'CANDLE', 'CARROT', 'COMET', 'DONKEY', 'ELBOW',
  'FERRY', 'FIDDLE', 'GARLIC', 'GOBLIN', 'HAMMER', 'HONEY', 'IGLOO', 'JACKET', 'KETTLE', 'LADDER', 'LEMON', 'MAGNET',
  'MITTEN', 'NOODLE', 'OTTER', 'PADDLE', 'PEACH', 'PEPPER', 'PILLOW', 'PIRATE', 'PUFFIN', 'QUILT', 'RABBIT', 'RADISH',
  'ROCKET', 'SADDLE', 'SOCKET', 'SPONGE', 'TEAPOT', 'TIGER', 'TOFFEE', 'TRUMPET', 'TULIP', 'TURNIP', 'VELVET', 'WAFFLE',
  'WALRUS', 'WIZARD', 'YOGURT', 'ZEBRA', 'BUTTON', 'CACTUS', 'DRAGON', 'FALCON', 'GIRAFFE', 'HELMET', 'LOBSTER',
  'MARBLE', 'NUTMEG', 'OYSTER', 'PICKLE', 'SPROUT', 'WHISTLE', 'KAZOO'];

export const COLORS = ['RED', 'AMBER', 'GREEN'];
export const STICKERS = ['1974 UPGRADE', 'MK II CORE', 'TELETYPE B'];
export const KEYS = ['HALT', 'STEP', 'LOAD', 'RESET'];
export const ROWS = ['TOP', 'MIDDLE', 'BOTTOM'];
export const ZONES = ['LOW', 'NORMAL', 'HIGH'];
export const REVS = ['A', 'B', 'C', 'D', 'E'];
export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const MODULES = {
  switches: { n: 1, name: 'SWITCH BANK', tab: 'SWITCHES' },
  pressure: { n: 2, name: 'PRESSURE', tab: 'PRESSURE' },
  cards: { n: 3, name: 'CARD READER', tab: 'CARDS' },
  teletype: { n: 4, name: 'FAULT KEYS', tab: 'FAULTS' },
  lamp: { n: 5, name: 'SIGNAL LAMP', tab: 'LAMP' },
};
const ORDER = ['switches', 'pressure', 'cards', 'teletype', 'lamp'];

export const AUTHORS = {
  KOWALCZYK: { name: 'B. Kowalczyk', dept: 'Systems', font: 'a', sign: 'Please initial when read. — B.K.' },
  FERRIS: { name: 'D. Ferris', dept: 'Field Service', font: 'b', sign: 'Trust me on this one. — Dale' },
  OSEI: { name: 'H. Osei', dept: 'Night Operations', font: 'c', sign: 'Night Ops accepts no responsibility. — H.O.' },
  DUFFY: { name: 'R. Duffy', dept: 'Field Service', font: 'd', sign: "Twenty years I've done this. — R. Duffy" },
};

export const SHIFTS = {
  1: { mods: 2, memos: [1, 1], time: 300, rules: 3, blurb: 'Two panels. One memo each.' },
  2: { mods: 3, memos: [1, 2], time: 420, rules: 4, blurb: 'Three panels. Memos start arguing.' },
  3: { mods: 4, memos: [2, 3], time: 540, rules: 5, blurb: 'Four panels. Duffy and the drafts.' },
  4: { mods: 5, memos: [2, 3], time: 660, rules: 6, blurb: 'The whole machine. Marge has opinions.' },
};

// ---------- seeded random ----------
export function mulberry(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const mk = (rand) => ({
  r: rand,
  int: (a, b) => a + Math.floor(rand() * (b - a + 1)),
  pick: (arr) => arr[Math.floor(rand() * arr.length)],
  chance: (p) => rand() < p,
  shuffle: (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
});

// ---------- codes ----------
export function codeString(c) { return `${c.shift} ${WORDS[c.a]} ${WORDS[c.b]}`; }
export function parseCode(str) {
  const s = String(str || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const d = s.match(/[1-4]/);
  const words = s.replace(/[0-9]/g, ' ').split(' ').filter((w) => w.length >= 3);
  const find = (w) => WORDS.findIndex((x) => x.startsWith(w.slice(0, 3)));
  const idx = words.map(find).filter((i) => i >= 0);
  return { shift: d ? +d[0] : null, a: idx[0] ?? null, b: idx[1] ?? null, ok: !!d && idx.length >= 2 };
}
export function randomCode(shift, rand = Math.random) {
  return { shift, a: Math.floor(rand() * WORDS.length), b: Math.floor(rand() * WORDS.length) };
}

// ---------- plate & conditions ----------
const lastDigit = (p) => +p.serial[p.serial.length - 1];
export function condTrue(c, p) {
  switch (c.k) {
    case 'all': return true;
    case 'sticker': return p.stickers.includes(c.v);
    case 'nosticker': return !p.stickers.includes(c.v);
    case 'odd': return lastDigit(p) % 2 === 1;
    case 'even': return lastDigit(p) % 2 === 0;
    case 'revFrom': return REVS.indexOf(p.rev) >= REVS.indexOf(c.v);
    case 'revBefore': return REVS.indexOf(p.rev) < REVS.indexOf(c.v);
  }
  return false;
}
export function condText(c) {
  switch (c.k) {
    case 'all': return 'ALL CTC-5 machines';
    case 'sticker': return `machines with the ${c.v} sticker`;
    case 'nosticker': return `machines WITHOUT the ${c.v} sticker`;
    case 'odd': return 'serial numbers ending in an ODD digit';
    case 'even': return 'serial numbers ending in an EVEN digit';
    case 'revFrom': return `REV ${c.v} and later`;
    case 'revBefore': return `anything older than REV ${c.v}`;
  }
}
function condPool() {
  const out = [];
  for (const s of STICKERS) { out.push({ k: 'sticker', v: s }); out.push({ k: 'nosticker', v: s }); }
  out.push({ k: 'odd' }, { k: 'even' });
  for (const v of ['B', 'C', 'D']) out.push({ k: 'revFrom', v });
  for (const v of ['C', 'D', 'E']) out.push({ k: 'revBefore', v });
  return out;
}

// ---------- memo resolution ----------
export const dateNum = (d) => d.y * 400 + d.m * 32 + d.d;
export function memoCounts(m, plate, rules) {
  if (m.sticky) return true;
  if (rules >= 5 && (m.author === 'DUFFY' || m.draft)) return false;
  return condTrue(m.cond, plate);
}
export function resolve(mod, plate, rules, memos = mod.memos) {
  const params = { ...mod.base };
  const winners = {};
  const by = {};
  for (const m of memos) (by[m.param] ||= []).push(m);
  for (const [param, list] of Object.entries(by)) {
    const valid = list.filter((m) => memoCounts(m, plate, rules));
    if (!valid.length) continue;
    let w = valid.find((m) => m.sticky);
    if (!w) {
      // rule 4 (newer wins) only exists from shift 2; before that there's never more than one memo per panel
      w = valid.slice().sort((a, b) => dateNum(b.date) - dateNum(a.date))[0];
    }
    params[param] = w.value;
    winners[param] = w.id;
  }
  return { params, winners };
}

// ---------- the five panels ----------
const flipBits = (b) => b.map((x) => !x);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const seqKey = (s) => s.join(',');

export const PANELS = {
  switches: {
    make(R) {
      const combos = [];
      while (combos.length < 6) {
        const c = [R.pick(COLORS), R.pick(COLORS), R.pick(COLORS)];
        if (!combos.some((x) => same(x, c))) combos.push(c);
      }
      const pats = [];
      while (pats.length < 6) {
        const p = Array.from({ length: 6 }, () => R.chance(0.5));
        const n = p.filter(Boolean).length;
        if (n < 2 || n > 4 || same(p, p.slice().reverse()) || pats.some((x) => same(x, p))) continue;
        pats.push(p);
      }
      const table = combos.map((combo, i) => ({ combo, pat: pats[i] }));
      const lamps = R.pick(combos);
      let start;
      do start = Array.from({ length: 6 }, () => R.chance(0.5)); while (false);
      return { state: { lamps, start }, table, base: { reverse: false, invert: false, row: null } };
    },
    params: ['reverse', 'invert', 'row'],
    alt(R, mod, param, cur) {
      if (param === 'row') {
        let p;
        do p = Array.from({ length: 6 }, () => R.chance(0.5)); while (mod.table.some((r) => same(r.pat, p)) || p.filter(Boolean).length < 2 || p.filter(Boolean).length > 4);
        return { combo: mod.state.lamps, pat: p };
      }
      return !cur;
    },
    solve(mod, P) {
      const row = mod.table.find((r) => same(r.combo, mod.state.lamps));
      let pat = P.row && same(P.row.combo, mod.state.lamps) ? P.row.pat : row.pat;
      if (P.reverse) pat = pat.slice().reverse();
      if (P.invert) pat = flipBits(pat);
      return pat;
    },
    key: (sol) => sol.map((b) => (b ? 'U' : 'D')).join(''),
  },

  pressure: {
    make(R) {
      const zone = R.pick(ZONES);
      const zi = ZONES.indexOf(zone);
      const needle = [R.int(6, 28), R.int(36, 64), R.int(72, 94)][zi];
      const z = R.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
      return { state: { zone, needle }, base: { source: R.pick(['serial', 'stickers', 'rev']), zLOW: z[0], zNORMAL: z[1], zHIGH: z[2] } };
    },
    params: ['source', 'zone'],
    // a "zone" memo always talks about the zone the needle is in, or a neighbour as noise
    alt(R, mod, param, cur, P) {
      if (param === 'source') return R.pick(['serial', 'stickers', 'rev'].filter((s) => s !== cur));
      return null;
    },
    solve(mod, P, plate) {
      const src = P.source === 'serial' ? lastDigit(plate) : P.source === 'stickers' ? plate.stickers.length : REVS.indexOf(plate.rev) + 1;
      return (src + P['z' + mod.state.zone]) % 10;
    },
    key: (sol) => String(sol),
  },

  cards: {
    make(R) {
      const counts = ROWS.map(() => R.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 4));
      const progs = R.shuffle([104, 118, 125, 131, 147, 152, 166, 173, 189, 196, 203, 214, 228, 237, 241, 259]).slice(0, 4);
      const cards = progs.map((prog, ci) => ({
        prog,
        clip: R.chance(0.5),
        holes: ROWS.map((_, ri) => { const cols = R.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, counts[ri][ci]); return Array.from({ length: 8 }, (_, k) => cols.includes(k)); }),
      }));
      return { state: { cards }, base: { row: R.pick(ROWS), pick: 'MOST' } };
    },
    params: ['row', 'pick'],
    alt(R, mod, param, cur) {
      if (param === 'row') return R.pick(ROWS.filter((r) => r !== cur));
      return cur === 'MOST' ? 'FEWEST' : 'MOST';
    },
    solve(mod, P) {
      const ri = ROWS.indexOf(P.row);
      const n = mod.state.cards.map((c) => c.holes[ri].filter(Boolean).length);
      const t = P.pick === 'MOST' ? Math.max(...n) : Math.min(...n);
      return n.indexOf(t);
    },
    key: (sol) => String(sol),
  },

  teletype: {
    make(R) {
      const codes = [];
      while (codes.length < 6) {
        const c = R.pick('FHKMPRTWX'.split('')) + R.int(2, 9);
        if (!codes.includes(c)) codes.push(c);
      }
      const table = codes.map((code) => {
        let seq;
        do seq = [R.pick(KEYS), R.pick(KEYS), R.pick(KEYS)]; while (seq[0] === seq[2] || (seq[0] === seq[1] && seq[1] === seq[2]));
        return { code, seq };
      });
      return { state: { code: R.pick(codes) }, table, base: { reverse: false, entry: null } };
    },
    params: ['reverse', 'entry'],
    alt(R, mod, param, cur) {
      if (param === 'entry') {
        let seq;
        do seq = [R.pick(KEYS), R.pick(KEYS), R.pick(KEYS)]; while (seq[0] === seq[2] || mod.table.some((r) => seqKey(r.seq) === seqKey(seq)));
        return { code: mod.state.code, seq };
      }
      return !cur;
    },
    solve(mod, P) {
      let seq = P.entry && P.entry.code === mod.state.code ? P.entry.seq : mod.table.find((r) => r.code === mod.state.code).seq;
      if (P.reverse) seq = seq.slice().reverse();
      return seq;
    },
    key: (sol) => seqKey(sol),
  },

  lamp: {
    make(R) {
      const pats = ['SSS', 'SSL', 'SLS', 'SLL', 'LSS', 'LSL', 'LLS', 'LLL'];
      const nums = R.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 8);
      const table = pats.map((p, i) => ({ pat: p, n: nums[i] }));
      let pat;
      do pat = R.pick(pats); while (pat === 'SLS' || pat === 'LSL'); // swapping these is still readable but keep it interesting
      return { state: { pat }, table, base: { swap: false, add: 0 } };
    },
    params: ['swap', 'add'],
    alt(R, mod, param, cur) {
      if (param === 'add') return R.pick([0, 1, 2, 3].filter((x) => x !== cur));
      return !cur;
    },
    solve(mod, P) {
      const p = P.swap ? mod.state.pat.split('').map((c) => (c === 'S' ? 'L' : 'S')).join('') : mod.state.pat;
      const n = mod.table.find((r) => r.pat === p).n;
      return ((n - 1 + P.add) % 9) + 1;
    },
    key: (sol) => String(sol),
  },
};

export function solveModule(mod, plate, rules, memos) {
  const { params } = resolve(mod, plate, rules, memos);
  return PANELS[mod.id].solve(mod, params, plate);
}

// ---------- shift ----------
function makePlate(R) {
  let serial = String(R.int(1, 9));
  for (let i = 0; i < 4; i++) serial += R.int(0, 9);
  const stickers = STICKERS.filter(() => R.chance(0.5));
  return { serial, rev: R.pick(REVS), stickers };
}

function memoValue(R, mod, param, cur, plate) {
  if (mod.id === 'pressure' && param === 'zone') return null;
  return PANELS[mod.id].alt(R, mod, param, cur);
}

export function makeMemos(R, mod, plate, shift, cfg) {
  const rules = cfg.rules;
  const panel = PANELS[mod.id];
  const n = R.int(cfg.memos[0], cfg.memos[1]);
  const memos = [];
  const years = R.shuffle([1973, 1974, 1975, 1976, 1977, 1978, 1979]);
  const pool = condPool();
  // which params get touched: with 2+ memos, usually two of them fight over one thing
  const params = [];
  const first = R.pick(panel.params);
  params.push(first);
  for (let i = 1; i < n; i++) params.push(shift >= 2 && R.chance(0.7) ? first : R.pick(panel.params));
  const authors = shift >= 3 ? ['KOWALCZYK', 'FERRIS', 'OSEI', 'DUFFY'] : ['KOWALCZYK', 'FERRIS', 'OSEI'];
  let lastVal = {};
  for (let i = 0; i < n; i++) {
    const param = params[i];
    let value, zone;
    if (mod.id === 'pressure' && param === 'zone') {
      zone = mod.state.zone;
      const cur = lastVal['z' + zone] ?? mod.base['z' + zone];
      value = R.pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== cur));
      lastVal['z' + zone] = value;
    } else {
      const cur = lastVal[param] !== undefined ? lastVal[param] : mod.base[param];
      value = memoValue(R, mod, param, cur, plate);
      lastVal[param] = value;
    }
    const year = shift >= 4 && i > 0 && R.chance(0.35) ? memos[i - 1].date.y : years[i];
    const date = { y: year, m: R.int(0, 11), d: R.int(1, 28) };
    // two memos on the same day would leave "newer wins" with no answer
    while (memos.some((x) => dateNum(x.date) === dateNum(date))) date.d = R.int(1, 28);
    const cond = shift === 1 ? R.pick(pool) : R.chance(0.25) ? { k: 'all' } : R.pick(pool);
    memos.push({
      id: `${mod.id}-${i}`, param: zone ? 'z' + zone : param, value, cond, date,
      author: R.pick(authors), draft: shift >= 3 && R.chance(0.22), sticky: false,
    });
  }
  if (shift >= 4 && R.chance(0.55)) {
    const param = R.pick(panel.params);
    let value, p = param;
    if (mod.id === 'pressure' && param === 'zone') {
      p = 'z' + mod.state.zone;
      value = R.pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== mod.base[p]));
    } else value = memoValue(R, mod, param, lastVal[param] !== undefined ? lastVal[param] : mod.base[param], plate);
    memos.push({ id: `${mod.id}-s`, param: p, value, cond: { k: 'all' }, date: null, author: 'MARGE', draft: false, sticky: true });
  }
  return memos;
}

// every memo has to matter: reading it wrong (applying it when it doesn't count,
// or skipping it when it does) must change the answer
export function memoMatters(mod, plate, rules) {
  const P = PANELS[mod.id];
  const { params, winners } = resolve(mod, plate, rules);
  const sol = P.key(P.solve(mod, params, plate));
  for (const m of mod.memos) {
    let alt;
    if (Object.values(winners).includes(m.id)) alt = resolve(mod, plate, rules, mod.memos.filter((x) => x !== m)).params;
    else alt = { ...params, [m.param]: m.value };
    if (P.key(P.solve(mod, alt, plate)) === sol) return false;
  }
  return true;
}

export function makeShift(code) {
  const shift = code.shift;
  const cfg = SHIFTS[shift];
  const seed = (shift * 7919 + code.a * 131 + code.b * 17) ^ 0x5bd1e995;
  const R = mk(mulberry(seed));
  for (let attempt = 0; attempt < 400; attempt++) {
    const plate = makePlate(R);
    const ids = shift >= 4 ? ORDER.slice() : R.shuffle(ORDER).slice(0, cfg.mods).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    const modules = [];
    let ok = true;
    for (const id of ids) {
      let mod;
      let good = false;
      for (let t = 0; t < 60 && !good; t++) {
        const m = PANELS[id].make(R);
        mod = { id, ...m };
        mod.memos = makeMemos(R, mod, plate, shift, cfg);
        good = memoMatters(mod, plate, cfg.rules);
      }
      if (!good) { ok = false; break; }
      modules.push(mod);
    }
    if (!ok) continue;
    // a shift should have at least one memo that counts and one that doesn't
    const all = modules.flatMap((m) => m.memos);
    const counting = all.filter((m) => memoCounts(m, plate, cfg.rules)).length;
    if (counting === 0 || counting === all.length) continue;
    for (const m of modules) m.solution = solveModule(m, plate, cfg.rules, m.memos);
    // don't let the switches start already set to the answer
    const sw = modules.find((m) => m.id === 'switches');
    if (sw && sw.solution.every((x, i) => x === sw.state.start[i])) sw.state.start[0] = !sw.state.start[0];
    return { code, shift, plate, modules, rules: cfg.rules, time: cfg.time, scribbles: R.shuffle(SCRIBBLES).slice(0, 6) };
  }
  throw new Error('could not build shift');
}

// ---------- training: written by hand so Marge can talk about it ----------
export function makeTraining() {
  const plate = { serial: '40731', rev: 'B', stickers: ['1974 UPGRADE'] };
  const U = true, D = false;
  const sw = {
    id: 'switches',
    state: { lamps: ['AMBER', 'GREEN', 'GREEN'], start: [D, D, D, D, D, D] },
    table: [
      { combo: ['RED', 'RED', 'AMBER'], pat: [U, D, D, U, U, D] },
      { combo: ['GREEN', 'AMBER', 'RED'], pat: [D, U, U, D, U, D] },
      { combo: ['AMBER', 'GREEN', 'GREEN'], pat: [U, U, D, U, D, D] },
      { combo: ['GREEN', 'GREEN', 'RED'], pat: [D, D, U, U, D, U] },
      { combo: ['AMBER', 'AMBER', 'GREEN'], pat: [U, D, U, D, D, U] },
      { combo: ['RED', 'GREEN', 'AMBER'], pat: [D, U, D, D, U, U] },
    ],
    base: { reverse: false, invert: false, row: null },
    memos: [{ id: 'switches-0', param: 'reverse', value: true, cond: { k: 'sticker', v: '1974 UPGRADE' }, date: { y: 1974, m: 8, d: 12 }, author: 'KOWALCZYK', draft: false, sticky: false }],
  };
  const h = (s) => s.split('').map((c) => c === 'o');
  const cards = {
    id: 'cards',
    state: {
      cards: [
        { prog: 118, clip: true, holes: [h('.o..o..o'), h('o.......'), h('.oo.o.oo')] },
        { prog: 203, clip: false, holes: [h('o.oo.o.o'), h('..o..o..'), h('o.......')] },
        { prog: 147, clip: true, holes: [h('..o.....'), h('o.o.oo.o'), h('.o..o...')] },
        { prog: 259, clip: false, holes: [h('.o.o....'), h('.o..o.o.'), h('...o.o..')] },
      ],
    },
    base: { row: 'TOP', pick: 'MOST' },
    memos: [
      { id: 'cards-0', param: 'row', value: 'BOTTOM', cond: { k: 'all' }, date: { y: 1975, m: 2, d: 3 }, author: 'FERRIS', draft: false, sticky: false },
      { id: 'cards-1', param: 'row', value: 'MIDDLE', cond: { k: 'all' }, date: { y: 1977, m: 10, d: 21 }, author: 'KOWALCZYK', draft: false, sticky: false },
    ],
  };
  const modules = [sw, cards];
  for (const m of modules) m.solution = solveModule(m, plate, 4, m.memos);
  return { code: null, training: true, shift: 0, plate, modules, rules: 4, time: 0, scribbles: ['who keeps taking my stapler', 'ext. 4471 = pizza'] };
}

export const SCRIBBLES = [
  'who keeps taking my stapler', 'ext. 4471 = pizza', 'Dale is wrong (again)', 'DO NOT LEAN ON PANEL 3',
  'coffee machine fixed!!', 'is anyone reading these?', "Brenda's birthday Fri — card in drawer", 'lights out 6:15',
  'nice doodle Gary', 'BRING BACK THE OLD CHAIRS', 'don\'t feed the cat in the boiler room', 'Kevin owes me $4',
];
