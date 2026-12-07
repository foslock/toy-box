// Bonspiel: the ice. Physics, rules and the opponents' thinking. No DOM, so Node can run it.
//
// World units are metres. x runs across the sheet (0 is the centre line, + is right),
// y runs up the sheet from the release point (y = 0) to the tee line (y = T).

export const T = 24;               // release point to the tee line
export const HOUSE = 1.83;         // radius of the twelve-foot ring
export const R = 0.19;              // stone radius (a little larger than life, so it reads on a phone)
export const HALF = 2.375;         // half the sheet's width
export const HOG = T - 6.4;        // far hog line: a stone must get past it
export const BACK = T + HOUSE;     // back line: a stone wholly past it is out
export const END_Y = BACK + 1.2;   // the painted end of the sheet

export const A0 = 0.75;            // how hard the ice slows a stone (m/s²)
export const SWEEP_A = 0.8;       // sweeping multiplies that by this…
export const CURL_K = 0.24;        // sideways pull from the spin
export const SWEEP_CURL = 0.5;     // …and this, the curl
export const SNOW_A = 1.5;         // a full snow patch adds this much more drag
export const STONES = 4;           // stones per player per end
export const ENDS = 4;

export const vFor = (stop) => Math.sqrt(2 * A0 * Math.max(0.5, stop));

// Weight is the distance the stone would slide in a straight line on clear ice.
export const W_MIN = HOG - 1.5, W_MAX = T + 11;
export const WEIGHTS = [
  { name: 'Guard', from: W_MIN, to: T - HOUSE - 0.4 },
  { name: 'Draw', from: T - HOUSE - 0.4, to: T + HOUSE - 0.2 },
  { name: 'Back', from: T + HOUSE - 0.2, to: T + 3.6 },
  { name: 'Tap', from: T + 3.6, to: T + 7 },
  { name: 'Hit', from: T + 7, to: W_MAX },
];
export const weightName = (w) => (WEIGHTS.find((b) => w < b.to) || WEIGHTS[WEIGHTS.length - 1]).name;

// ------------------------------------------------------------------ randomness

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const f = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  f.gauss = () => { let u = 0, v = 0; while (!u) u = f(); while (!v) v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  return f;
}

// ------------------------------------------------------------------ the sheet

export function newSheet() { return { stones: [], snow: [], active: -1, nextId: 1, t: 0, events: [] }; }

export function cloneSheet(sh) {
  return { stones: sh.stones.map((s) => ({ ...s })), snow: sh.snow.map((p) => ({ ...p })), active: sh.active, nextId: sh.nextId, t: sh.t, events: [] };
}

export function placeStone(sh, team, x, y) {
  const s = { id: sh.nextId++, team, x, y, vx: 0, vy: 0, spin: 0, ang: Math.random() * 6, out: false, gone: 0, touched: false, thrown: false, hit: 0 };
  sh.stones.push(s);
  return s;
}

// A throw: aim is where the line crosses the tee line, w the weight, spin +1 curls left, -1 right.
export function launch(sh, team, th) {
  const s = placeStone(sh, team, 0, 0);
  const dx = th.aim, dy = T, d = Math.hypot(dx, dy), v = vFor(th.w);
  s.vx = dx / d * v; s.vy = dy / d * v; s.spin = th.spin; s.thrown = true; s.ang = th.spin > 0 ? 0.2 : -0.2;
  sh.active = s.id;
  return s;
}

export const moving = (s) => !s.out && (s.vx !== 0 || s.vy !== 0);
export const anyMoving = (sh) => sh.stones.some(moving);

function snowAt(sh, x, y) {
  let d = 0;
  for (const p of sh.snow) {
    const q = Math.hypot(x - p.x, y - p.y);
    if (q < p.r) d = Math.max(d, p.d * Math.min(1, (p.r - q) / 0.35));
  }
  return d;
}

// Advance by dt. sweep is how hard the active stone is being swept, 0..1.
export function step(sh, dt, sweep = 0) {
  sh.t += dt;
  for (const s of sh.stones) {
    if (!moving(s)) continue;
    const sp = Math.hypot(s.vx, s.vy);
    const sw = s.id === sh.active ? sweep : 0;
    const snow = sh.snow.length ? snowAt(sh, s.x, s.y) : 0;
    const a = A0 * (1 + SNOW_A * snow) * (1 - (1 - SWEEP_A) * sw);
    const ux = s.vx / sp, uy = s.vy / sp;
    let ns = sp - a * dt;
    if (ns <= 0.004) { s.vx = s.vy = 0; continue; }
    if (s.spin) {
      // the curl: a sideways pull that grows as the stone slows
      const lat = s.spin * CURL_K / (sp + 0.3) * (1 - (1 - SWEEP_CURL) * sw);
      const th = lat * dt / ns, c = Math.cos(th), si = Math.sin(th);
      s.vx = (ux * c - uy * si) * ns; s.vy = (ux * si + uy * c) * ns;
    } else { s.vx = ux * ns; s.vy = uy * ns; }
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.ang += (s.spin || 0.15) * dt * 1.1 * Math.min(1, sp);
    if (sw > 0 && snow > 0) for (const p of sh.snow) if (Math.hypot(s.x - p.x, s.y - p.y) < p.r) p.d = Math.max(0, p.d - 0.9 * dt * sw);
  }
  if (sh.snow.length) sh.snow = sh.snow.filter((p) => p.d > 0.02);
  collide(sh);
  for (const s of sh.stones) {
    if (s.out) continue;
    if (Math.abs(s.x) + R > HALF || s.y - R > BACK) { out(sh, s, Math.abs(s.x) + R > HALF ? 'side' : 'back'); continue; }
    if (s.thrown && !moving(s) && s.y + R < HOG && !s.touched) out(sh, s, 'hog');
  }
}

function out(sh, s, why) { s.out = true; s.vx = s.vy = 0; sh.events.push({ k: 'out', id: s.id, why, x: s.x, y: s.y }); }

function collide(sh) {
  const st = sh.stones;
  for (let i = 0; i < st.length; i++) {
    const a = st[i]; if (a.out) continue;
    for (let j = i + 1; j < st.length; j++) {
      const b = st[j]; if (b.out) continue;
      if (!moving(a) && !moving(b)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      const push = (2 * R - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      if (rel <= 0) continue;
      const j2 = rel * (1 + 0.9) / 2;
      a.vx -= j2 * nx; a.vy -= j2 * ny; b.vx += j2 * nx; b.vy += j2 * ny;
      // a struck stone goes straight; the striker keeps a little of its turn
      b.spin = 0; a.spin *= 0.4;
      a.touched = b.touched = true;
      for (const s of [a, b]) { if (Math.hypot(s.vx, s.vy) < 0.004) s.vx = s.vy = 0; }
      sh.events.push({ k: 'hit', a: a.id, b: b.id, v: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

// Run until everything stops. sweepFn(sheet) returns the sweep for each step.
export function settle(sh, dt = 1 / 120, sweepFn = null, maxT = 40) {
  const t0 = sh.t;
  while (anyMoving(sh) && sh.t - t0 < maxT) step(sh, dt, sweepFn ? sweepFn(sh) : 0);
  return sh;
}

// Where would this stone stop on its own (no more sweeping, nothing in the way)?
export function restPoint(sh, s, dt = 1 / 60) {
  const lone = { stones: [{ ...s }], snow: sh.snow.map((p) => ({ ...p })), active: s.id, t: 0, events: [] };
  const path = [];
  let k = 0;
  while (moving(lone.stones[0]) && k < 3000) { step(lone, dt, 0); if (++k % 6 === 0) path.push([lone.stones[0].x, lone.stones[0].y]); }
  const e = lone.stones[0];
  return { x: e.x, y: e.y, out: e.out, path };
}

// The aiming preview: the path of a throw on its own, cut where it first meets another stone.
export function preview(sh, th) {
  const lone = { stones: [], snow: sh.snow.map((p) => ({ ...p })), active: -1, nextId: 999, t: 0, events: [] };
  const s = launch(lone, 0, th);
  const others = sh.stones.filter((o) => !o.out);
  const path = [[0, 0]];
  let k = 0, meet = null;
  while (moving(s) && k < 4000) {
    step(lone, 1 / 60, 0); k++;
    if (k % 3 === 0) path.push([s.x, s.y]);
    for (const o of others) if (Math.hypot(o.x - s.x, o.y - s.y) < 2 * R) { meet = o; break; }
    if (meet) break;
  }
  path.push([s.x, s.y]);
  return { path, x: s.x, y: s.y, out: s.out, meet: meet ? meet.id : 0 };
}

// ------------------------------------------------------------------ scoring

export const inHouse = (s) => !s.out && Math.hypot(s.x, s.y - T) <= HOUSE + R;
export const toTee = (s) => Math.hypot(s.x, s.y - T);

export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => toTee(a) - toTee(b));
  if (!live.length) return { team: -1, pts: 0, counting: [] };
  const team = live[0].team, counting = [];
  for (const s of live) { if (s.team !== team) break; counting.push(s.id); }
  return { team, pts: counting.length, counting };
}

// ------------------------------------------------------------------ the match

export function newMatch(opts = {}) {
  return {
    ends: opts.ends || ENDS, stones: opts.stones || STONES, end: 0,
    hammer: opts.hammer ?? 0,       // the team with the last stone this end
    scores: [[], []],               // per end
    thrown: 0,                      // stones thrown this end
    snowy: !!opts.snowy,
    sheet: newSheet(),
    over: false,
  };
}

export const total = (m, t) => m.scores[t].reduce((a, b) => a + b, 0);
export const throwerOf = (m) => ((m.thrown % 2 === 0) ? 1 - m.hammer : m.hammer);
export const leftFor = (m, t) => m.stones - Math.floor((m.thrown + (t === m.hammer ? 0 : 1)) / 2);

// Call once all the stones have stopped. Returns what the end came to, or null if it goes on.
export function afterThrow(m) {
  m.thrown++;
  m.sheet.active = -1;
  if (m.thrown < m.stones * 2) return null;
  const sc = scoreEnd(m.sheet.stones);
  m.scores[0].push(sc.team === 0 ? sc.pts : 0);
  m.scores[1].push(sc.team === 1 ? sc.pts : 0);
  // the side that scores throws first next end; a blank end keeps the hammer where it was
  if (sc.team >= 0) m.hammer = 1 - sc.team;
  return sc;
}

export function nextEnd(m, rand = Math.random) {
  m.end++;
  const a = total(m, 0), b = total(m, 1);
  if (m.end >= m.ends && a !== b) { m.over = true; return false; }
  m.thrown = 0;
  m.sheet = newSheet();
  if (m.snowy) m.sheet.snow = snowfall(rand, 2 + Math.floor(rand() * 2));
  return true;
}

export function snowfall(rand, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({ x: (rand() * 2 - 1) * 1.5, y: 6 + rand() * (HOG - 5), r: 0.7 + rand() * 0.6, d: 0.6 + rand() * 0.4 });
  }
  return out;
}

// ------------------------------------------------------------------ the opponents

export const RIVALS = [
  { key: 'klaas', name: 'Klaas the Miller', short: 'Klaas', board: 'Klaas', line: 0.24, weight: 1.15, takeouts: false, guards: false, ends: 3, snowy: false,
    say: 'Big hands, gentle stones. He only ever draws to the rings.' },
  { key: 'hendrik', name: 'Dominee Hendrik', short: 'Hendrik', board: 'Hendrik', line: 0.15, weight: 0.8, takeouts: true, guards: true, ends: 4, snowy: true,
    say: 'The parson. He guards well and preaches about it. Snow on the canal.' },
  { key: 'brouwer', name: 'Widow Brouwer', short: 'the Widow', board: 'Widow', line: 0.085, weight: 0.5, takeouts: true, guards: true, ends: 4, snowy: true,
    say: 'Forty winters on this canal. She will clear your stones and not say sorry.' },
];
// the player's hand: a little wobble, so the brooms matter
export const PLAYER = { line: 0.11, weight: 0.75 };

export function jitter(th, hand, rand) {
  return { aim: th.aim + rand.gauss() * hand.line, w: th.w + rand.gauss() * hand.weight, spin: th.spin };
}

// How good is this layout for team t?
function judge(stones, t, m, after) {
  const sc = scoreEnd(stones);
  let e = sc.team === t ? sc.pts : sc.team >= 0 ? -sc.pts : 0;
  if (after <= 0) return e;
  const hammer = m.hammer === t;
  // early in the end the rings are only a promise
  e *= 0.55 + 0.45 * (1 - after / (m.stones * 2));
  if (!hammer && sc.team < 0) e -= 0.15;
  if (hammer && sc.team < 0 && after < 3) e += 0.1;
  for (const s of stones) {
    if (s.out) continue;
    if (s.y < T - HOUSE - R && s.y > HOG && Math.abs(s.x) < 1.2) {
      // a guard covers whatever is behind it
      const covers = stones.some((o) => !o.out && inHouse(o) && o.team === s.team && Math.abs(o.x - s.x) < 0.5 && o.y > s.y);
      e += (s.team === t ? 1 : -1) * (covers ? 0.35 : (s.team === t && !hammer ? 0.12 : 0.05));
    }
    if (inHouse(s) && toTee(s) < 0.6) e += s.team === t ? 0.15 : -0.15;
  }
  return e;
}

// Pick a throw for team t. Returns {aim, w, spin, target}: target is where a draw should stop.
export function think(m, t, rival, rand = Math.random) {
  const sh = m.sheet;
  const after = m.stones * 2 - m.thrown - 1;
  const ws = [];
  if (rival.guards) for (let w = T - 5.4; w < T - HOUSE - 0.4; w += 0.7) ws.push(w);
  for (let w = T - HOUSE - 0.2; w <= T + HOUSE - 0.3; w += 0.32) ws.push(w);
  if (rival.takeouts) ws.push(T + 4.5, T + 8, T + 11);
  const cands = [];
  for (const spin of [1, -1]) {
    for (let aim = -1.7; aim <= 1.71; aim += 0.1) {
      for (const w of ws) {
        const g = cloneSheet(sh);
        launch(g, t, { aim, w, spin });
        settle(g, 1 / 60, null, 30);
        const thrown = g.stones[g.stones.length - 1];
        cands.push({ aim, w, spin, e: judge(g.stones, t, m, after), x: thrown.x, y: thrown.y });
      }
    }
  }
  cands.sort((a, b) => b.e - a.e);
  // a few of the best, tried the way this rival would actually throw them
  const top = cands.slice(0, 10);
  const r2 = rng(Math.floor(rand() * 1e9));
  for (const c of top) {
    let sum = 0;
    for (let k = 0; k < 5; k++) {
      const g = cloneSheet(sh);
      const th = jitter(c, { line: rival.line * 0.8, weight: rival.weight * 0.5 }, r2);
      launch(g, t, th);
      settle(g, 1 / 60, aiSweeper(c), 30);
      sum += judge(g.stones, t, m, after);
    }
    c.score = sum / 5;
  }
  top.sort((a, b) => b.score - a.score);
  const pick = top[0];
  return { aim: pick.aim, w: pick.w, spin: pick.spin, target: pick.w <= T + HOUSE ? { x: pick.x, y: pick.y } : null };
}

// The rival's brooms: sweep while the stone looks short of where it was meant to stop.
export function aiSweeper(plan) {
  if (!plan || plan.w > T + HOUSE) return () => 0;
  return (sh) => {
    const s = sh.stones.find((q) => q.id === sh.active);
    if (!s || !moving(s)) return 0;
    const sp = Math.hypot(s.vx, s.vy);
    const ahead = sp * sp / (2 * A0 * (1 + SNOW_A * snowAt(sh, s.x, s.y)));
    const stopY = s.y + (s.vy / sp) * ahead;
    const want = plan.target ? plan.target.y : plan.y;
    return stopY < want - 0.12 ? 1 : 0;
  };
}
