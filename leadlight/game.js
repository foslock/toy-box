// Leadlight: the rules. No DOM in here, so the headless sim can run it.
// Light is a bitmask: 1 red, 2 green, 4 blue. Beams add where they meet.

export const N = 0, E = 1, S = 2, W = 3;
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const opp = (d) => (d + 2) & 3;
// '/' (o 0) and '\' (o 1) mirrors turn a heading like this
const REFL = [[E, N, W, S], [W, S, E, N]];
export const R = 1, Gr = 2, B = 4;

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------ a board's state
// level: { w, h, fixed:[{k:'wall'|'src'|'tgt', x, y, d?, c?}], solution:[piece], start:[piece] }
// piece: { id, k:'mirror'|'split'|'filter', c?, x, y, o, lock }

export function newState(lv) {
  return { lv, pieces: lv.start.map(p => ({ ...p })), moves: 0, hints: 0 };
}
export function fixedGrid(lv) {
  const g = new Array(lv.w * lv.h).fill(null);
  lv.fixed.forEach((f, i) => { g[f.y * lv.w + f.x] = { ...f, i }; });
  return g;
}
export function pieceGrid(st) {
  const g = new Array(st.lv.w * st.lv.h).fill(null);
  for (const p of st.pieces) g[p.y * st.lv.w + p.x] = p;
  return g;
}

// ------------------------------------------------------------ light
// Returns segments (cell centre to the middle of one edge, one colour), how much
// light every target got, and the light in every cell.
export function trace(lv, pieces, fg = fixedGrid(lv)) {
  const { w, h } = lv;
  const pg = new Array(w * h).fill(null);
  for (const p of pieces) pg[p.y * w + p.x] = p;
  const segs = [], seen = new Set(), got = lv.fixed.map(() => 0), lit = new Uint8Array(w * h);
  const stack = [];
  const seg = (x, y, side, m) => { segs.push({ x, y, side, m }); lit[y * w + x] |= m; };
  for (const f of lv.fixed) if (f.k === 'src') {
    seg(f.x, f.y, f.d, f.c);
    stack.push([f.x + DX[f.d], f.y + DY[f.d], f.d, f.c]);
  }
  let guard = 0;
  while (stack.length && guard++ < 20000) {
    const [x, y, d, m] = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const key = ((y * w + x) * 4 + d) * 8 + m;
    if (seen.has(key)) continue;
    seen.add(key);
    const f = fg[y * w + x];
    if (f) {
      if (f.k === 'tgt') { seg(x, y, opp(d), m); got[f.i] |= m; }
      continue;                       // walls and lamps stop light
    }
    const p = pg[y * w + x];
    const nx = (dd) => [x + DX[dd], y + DY[dd]];
    if (!p) { seg(x, y, opp(d), m); seg(x, y, d, m); stack.push([...nx(d), d, m]); continue; }
    seg(x, y, opp(d), m);
    if (p.k === 'filter') {
      const m2 = m & p.c;
      if (!m2) continue;
      seg(x, y, d, m2); stack.push([...nx(d), d, m2]);
    } else {
      const nd = REFL[p.o][d];
      seg(x, y, nd, m); stack.push([...nx(nd), nd, m]);
      if (p.k === 'split') { seg(x, y, d, m); stack.push([...nx(d), d, m]); }
    }
  }
  return { segs, got, lit };
}

export function solved(lv, res) {
  let any = false;
  for (let i = 0; i < lv.fixed.length; i++) { const f = lv.fixed[i]; if (f.k === 'tgt') { any = true; if (res.got[i] !== f.c) return false; } }
  return any;
}
export function satisfied(lv, res) {
  let n = 0;
  lv.fixed.forEach((f, i) => { if (f.k === 'tgt' && res.got[i] === f.c) n++; });
  return n;
}
export const targetCount = (lv) => lv.fixed.reduce((n, f) => n + (f.k === 'tgt'), 0);

// ------------------------------------------------------------ moving things
export const canFlip = (p) => p.k !== 'filter';
export function flip(st, p) { if (!canFlip(p)) return false; p.o ^= 1; st.moves++; return true; }
// Drop piece p on (x, y): an empty open cell takes it, another loose piece swaps places.
export function moveTo(st, p, x, y) {
  const { lv } = st;
  if (p.lock || x < 0 || y < 0 || x >= lv.w || y >= lv.h) return false;
  if (p.x === x && p.y === y) return false;
  if (fixedGrid(lv)[y * lv.w + x]) return false;
  const q = st.pieces.find(o => o !== p && o.x === x && o.y === y);
  if (q && q.lock) return false;
  if (q) { q.x = p.x; q.y = p.y; }
  p.x = x; p.y = y; st.moves++;
  return true;
}

// ------------------------------------------------------------ hints
const same = (a, b) => a.k === b.k && (a.c || 0) === (b.c || 0);
const fits = (p, s) => p.x === s.x && p.y === s.y && same(p, s) && (p.k === 'filter' || p.o === s.o);
// What to do next: flip a piece that is in the right cell, or carry one to where it belongs.
export function hint(st) {
  const sol = st.lv.solution, used = new Set(), slots = [];
  for (const s of sol) {
    const m = st.pieces.find(p => !used.has(p) && fits(p, s));
    if (m) used.add(m); else slots.push(s);
  }
  if (!slots.length) return null;
  // a piece already in a slot's cell, wrong way up: flip it
  for (const s of slots) {
    const p = st.pieces.find(p => !used.has(p) && p.x === s.x && p.y === s.y && same(p, s));
    if (p) return { type: 'flip', piece: p, slot: s };
  }
  for (const s of slots) {
    let best = null, bd = 1e9;
    for (const p of st.pieces) {
      if (used.has(p) || p.lock || !same(p, s)) continue;
      const d = Math.abs(p.x - s.x) + Math.abs(p.y - s.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) return { type: best.k !== 'filter' && best.o !== s.o ? 'move+flip' : 'move', piece: best, slot: s };
  }
  return null;
}

// ------------------------------------------------------------ making windows

function open(lv, pieces, x, y) {
  return x >= 0 && y >= 0 && x < lv.w && y < lv.h && !lv.fixed.some(f => f.x === x && f.y === y) && !pieces.some(p => p.x === x && p.y === y);
}

// Build a window backwards from its answer, so it can always be solved:
// lamps, then glass dropped where beams already pass, then targets where light lands.
export function generate(seed, prm) {
  const { w, h } = prm;
  for (let attempt = 0; attempt < 600; attempt++) {
    const rand = rng(seed * 7919 + attempt * 104729 + 13);
    const ri = (n) => Math.floor(rand() * n);
    const pick = (a) => a[ri(a.length)];
    const lv = { w, h, fixed: [], solution: [], start: [] };
    const taken = (x, y) => lv.fixed.some(f => f.x === x && f.y === y);
    // lamps on the border, shining in
    const edge = [];
    for (let x = 0; x < w; x++) { edge.push([x, 0, S], [x, h - 1, N]); }
    for (let y = 0; y < h; y++) { edge.push([0, y, E], [w - 1, y, W]); }
    let ok = true;
    for (let i = 0; i < prm.src.length; i++) {
      const c = prm.src[i];
      let tries = 0, e;
      do { e = pick(edge); tries++; } while (tries < 60 && (taken(e[0], e[1]) || lv.fixed.some(f => f.k === 'src' && Math.abs(f.x - e[0]) + Math.abs(f.y - e[1]) < 2) || (e[0] === 0 || e[0] === w - 1) && (e[1] === 0 || e[1] === h - 1)));
      if (tries >= 60) { ok = false; break; }
      lv.fixed.push({ k: 'src', x: e[0], y: e[1], d: e[2], c });
    }
    if (!ok) continue;
    for (let i = 0; i < prm.walls; i++) {
      const x = ri(w), y = ri(h);
      if (taken(x, y)) continue;
      lv.fixed.push({ k: 'wall', x, y });
    }
    // glass
    const sol = [];
    let id = 1, fail = false;
    for (const kind of prm.glass) {
      const res = trace(lv, sol);
      const cells = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const m = res.lit[y * w + x];
        if (m && open(lv, sol, x, y)) cells.push([x, y, m]);
      }
      if (!cells.length) { fail = true; break; }
      let placed = false;
      for (let t = 0; t < 40 && !placed; t++) {
        const [x, y, m] = pick(cells);
        if (kind === 'filter') {
          const opts = [1, 2, 4, 3, 5, 6].filter(c => (m & c) && (m & ~c) && (prm.mix || [1, 2, 4].includes(c)));
          if (!opts.length) continue;
          sol.push({ id: id++, k: 'filter', c: pick(opts), x, y, o: 0, lock: false });
        } else {
          sol.push({ id: id++, k: kind, x, y, o: ri(2), lock: false });
        }
        placed = true;
      }
      if (!placed) { fail = true; break; }
    }
    if (fail) continue;
    // targets
    for (let i = 0; i < prm.targets; i++) {
      const res = trace(lv, sol);
      const cells = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const m = res.lit[y * w + x];
        if (m && open(lv, sol, x, y)) cells.push([x, y, m]);
      }
      if (!cells.length) { fail = true; break; }
      let placed = false;
      for (let t = 0; t < 40 && !placed; t++) {
        const [x, y, m] = pick(cells);
        lv.fixed.push({ k: 'tgt', x, y, c: m });
        const r2 = trace(lv, sol);
        // a target belongs where a beam ends: nothing else may go dark because of it
        let keeps = true;
        for (let j = 0; j < res.lit.length; j++) if (res.lit[j] && j !== y * w + x && !r2.lit[j]) { keeps = false; break; }
        if (keeps && lv.fixed.every((f, j) => f.k !== 'tgt' || r2.got[j] === f.c)) placed = true;
        else lv.fixed.pop();
      }
      if (!placed) { fail = true; break; }
    }
    if (fail) continue;
    const nT = targetCount(lv);
    if (nT < 2) continue;
    // every piece must matter
    const base = trace(lv, sol).got;
    let matter = true;
    for (const p of sol) {
      const g2 = trace(lv, sol.filter(q => q !== p)).got;
      if (g2.every((v, i) => v === base[i])) { matter = false; break; }
    }
    if (!matter) continue;
    // every lamp must matter too
    // lock some pieces where they stand
    const order = sol.slice().sort(() => rand() - .5);
    const nLock = Math.min(Math.floor(sol.length * prm.lock), sol.length - 2);
    for (let i = 0; i < nLock; i++) order[i].lock = true;
    // scramble
    for (let s = 0; s < 40; s++) {
      const start = sol.map(p => ({ ...p }));
      for (const p of start) if (p.k !== 'filter') p.o = ri(2);
      for (const p of start) {
        if (p.lock) continue;
        for (let t = 0; t < 60; t++) {
          const x = ri(w), y = ri(h);
          if (open(lv, start.filter(q => q !== p), x, y) && !(prm.near && Math.abs(x - p.x) + Math.abs(y - p.y) > prm.near)) { p.x = x; p.y = y; break; }
        }
      }
      // pieces must not share a cell
      const keys = new Set(start.map(p => p.x + ',' + p.y));
      if (keys.size !== start.length) continue;
      const r = trace(lv, start);
      if (solved(lv, r)) continue;
      if (satisfied(lv, r) > Math.floor(nT / 2)) continue;
      if (start.filter((p, i) => p.x !== sol[i].x || p.y !== sol[i].y).length < Math.min(2, sol.filter(p => !p.lock).length)) continue;
      lv.solution = sol;
      lv.start = start;
      return lv;
    }
  }
  return null;
}

// ------------------------------------------------------------ the windows

const wall = (x, y) => ({ k: 'wall', x, y });
const src = (x, y, d, c) => ({ k: 'src', x, y, d, c });
const tgt = (x, y, c) => ({ k: 'tgt', x, y, c });
const pc = (id, k, x, y, o = 0, c = 0, lock = false) => ({ id, k, x, y, o, c, lock });

// Lesson windows are drawn by hand. The strings are what the glazier says as you go.
const LESSON = [
  { name: 'A Bend', w: 5, h: 5,
    fixed: [src(0, 2, E, 7), tgt(3, 0, 7)],
    solution: [pc(1, 'mirror', 3, 2, 0)],
    start: [pc(1, 'mirror', 3, 2, 1)],
    say: ['A lamp shines on the left, and a pale roundel waits at the top. The mirror sends the light the wrong way. <b>Tap the mirror</b> to turn it.'] },
  { name: 'Carried Over', w: 5, h: 5,
    fixed: [src(0, 4, E, 7), tgt(4, 1, 7)],
    solution: [pc(1, 'mirror', 4, 4, 0)],
    start: [pc(1, 'mirror', 1, 1, 0)],
    say: ['This mirror is the right way round, but in the wrong place. <b>Drag it</b> into the beam, at the foot of the roundel’s column.'] },
  { name: 'Ruby Glass', w: 5, h: 5,
    fixed: [src(0, 2, E, 7), tgt(4, 2, 1)],
    solution: [pc(1, 'filter', 2, 2, 0, 1)],
    start: [pc(1, 'filter', 2, 0, 0, 1)],
    say: ['White light holds every colour, and this roundel wants only red. <b>Drag the ruby pane</b> into the beam. Coloured glass keeps its own colour and stops the rest.'] },
  { name: 'Amber', w: 5, h: 5,
    fixed: [src(0, 1, E, 1), src(0, 3, E, 2), tgt(4, 2, 3)],
    solution: [pc(1, 'mirror', 4, 1, 1), pc(2, 'mirror', 4, 3, 0)],
    start: [pc(1, 'mirror', 2, 0, 0), pc(2, 'mirror', 2, 4, 1)],
    say: ['Two lamps, red and green. Where beams meet, they add: red and green make <b>amber</b>. Bring both beams down into the roundel.'] },
  { name: 'Halves', w: 5, h: 5,
    fixed: [src(0, 2, E, 7), tgt(4, 2, 7), tgt(2, 0, 7)],
    solution: [pc(1, 'split', 2, 2, 0)],
    start: [pc(1, 'split', 3, 4, 1)],
    say: ['A half-silvered pane lets light through <i>and</i> bounces it. One pane can feed both roundels. Stuck on a later window? The <b>lamp button</b> shows you where a piece belongs.'] },
];

// [w, h, lamps, walls, glass, targets, locked share]
// A target soaks up the beam that ends on it, so targets <= lamps + half-silvered panes.
const M = 'mirror', S_ = 'split', F = 'filter';
const WINDOWS = [
  [5, 5, [7, 7], 1, [M, M], 2, 0],
  [6, 5, [7, 7], 1, [M, M, M], 2, 0],
  [6, 5, [7], 2, [M, F, S_], 2, 0],
  [6, 6, [7, 7], 2, [M, M, F, M], 2, 0],
  [6, 6, [7, 1], 2, [M, S_, F, M], 3, 0],

  [6, 6, [7, 7], 3, [M, S_, F, F, M], 3, .25],
  [6, 6, [1, 2, 4], 3, [M, M, M, M, M], 3, .2],
  [7, 6, [7, 7], 3, [M, S_, F, F, M, M], 3, .25],
  [7, 6, [1, 2], 3, [M, M, M, S_, M, M], 3, .25],
  [7, 7, [7, 7], 4, [M, S_, F, F, M, M], 3, .3],

  [7, 7, [1, 2, 4], 4, [M, M, M, M, M, M], 3, .3],
  [7, 7, [7, 7], 4, [S_, F, S_, F, M, M, M], 4, .3],
  [7, 7, [7, 7, 1], 5, [M, S_, F, F, M, M, M], 4, .3],
  [7, 7, [7, 7, 7], 5, [S_, S_, F, F, M, M, M], 5, .3],
  [7, 8, [7, 7, 7], 5, [S_, S_, F, F, F, M, M, M], 5, .35],
];
const BAYS = ['The Lesson', 'The Nave', 'The Choir', 'The Rose Window'];
export const LEVELS = LESSON.length + WINDOWS.length;
export const BAY_NAMES = BAYS;
export const bayOf = (i) => i < 5 ? 0 : 1 + Math.floor((i - 5) / 5);
export const nameOf = (i) => i < 5 ? LESSON[i].name : ['Quarry', 'Crossing', 'Choir Screen', 'Vestry', 'Lancet', 'Transept', 'Clerestory', 'Triptych', 'Ambulatory', 'Chantry', 'Reredos', 'Lady Chapel', 'Apse', 'Crossing Tower', 'Rose Window'][i - 5];

const cache = new Map();
export function level(i) {
  if (cache.has(i)) return cache.get(i);
  let lv;
  if (i < 5) {
    const L = LESSON[i];
    lv = { ...L, fixed: L.fixed.slice(), lesson: true };
  } else {
    const [w, h, src, walls, glass, targets, lock] = WINDOWS[i - 5];
    lv = generate(i * 31 + 5, { w, h, src, walls, glass, targets, lock, mix: i >= 10, near: 0 });
    if (!lv) throw new Error('no window for ' + i);
    lv.lesson = false;
  }
  lv.index = i;
  cache.set(i, lv);
  return lv;
}
