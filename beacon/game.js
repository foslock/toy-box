// Beacon: the rules. No DOM here, so Node can run the same game for balance sims.
//
// The keeper turns one lamp. A boat inside the beam can see the way and steers round
// the rocks to the harbour; a boat in the dark holds its course and drifts with the sea.
// Lit boats never wreck. Three wrecks in a night and the harbourmaster shuts the port.

export const W = 500;                 // world width; height is chosen per night to fit the screen
export const GLOW = 1.1;              // seconds a boat remembers the way after the light leaves it
export const CATCH = .32;     // how long the light must rest on a boat before its skipper sees the way
export const HW = 0.17;               // half-width of the beam (radians)
export const TURN = 2.7;              // fastest the lamp can swing (rad/s)
export const HORN_T = 3.2;            // how long every boat heaves to
export const HORN_CD = 9;             // foghorn recharge
export const LIVES = 3;
export const A_MIN = -Math.PI + 0.06, A_MAX = 0.7;   // the lamp can dip toward the harbour
const CS = 10;                        // path grid cell
const CLEAR = 15;                     // how close to a rock a planned course may pass
const CHAN_X = 340, CHAN_HW = 22;     // the harbour channel

export const TYPES = {
  skiff:   { len: 24, speed: 34, turn: 2.6, value: 1, name: 'skiff' },
  lugger:  { len: 30, speed: 25, turn: 1.7, value: 2, name: 'lugger' },
  steamer: { len: 40, speed: 18, turn: 1.1, value: 3, name: 'steamer' },
};

export const NIGHTS = [
  { name: 'The First Night', sub: 'Calm water', len: 105, gap: [9.5, 7], maxAt: 3,
    mix: { skiff: .55, lugger: .45 }, rocks: 8, wander: .10, mist: 0, gale: 0,
    note: 'A few boats on calm water. Light each one past the rocks.' },
  { name: 'The Second Night', sub: 'The herring fleet', len: 125, gap: [10, 7], maxAt: 6,
    mix: { skiff: 1 }, bunch: 3, rocks: 10, wander: .13, mist: 0, gale: 0,
    note: 'The fishing boats come home in threes, close together. Light the bunch, not one boat.' },
  { name: 'The Third Night', sub: 'Sea fog', len: 135, gap: [8, 5.5], maxAt: 5,
    mix: { skiff: .45, lugger: .4, steamer: .15 }, rocks: 10, wander: .11, mist: 3, gale: 0,
    note: 'Fog banks drift across. A boat inside the fog only sees your light once it is close to the Point.' },
  { name: 'The Fourth Night', sub: 'A westerly gale', len: 135, gap: [8, 5.5], maxAt: 5,
    mix: { skiff: .4, lugger: .4, steamer: .2 }, rocks: 11, wander: .14, mist: 0, gale: 10,
    note: 'The wind pushes every boat in the dark toward the east. Lit boats hold their course.' },
  { name: 'The Fifth Night', sub: 'The mail steamer', len: 150, gap: [7.5, 5.5], maxAt: 5,
    mix: { skiff: .45, lugger: .35, steamer: .2 }, rocks: 12, wander: .13, mist: 2, gale: 6, mail: true,
    note: 'Fog and wind together, the busiest night of the year, and the mail steamer is due.' },
];

export function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// ---------------------------------------------------------------- the map

export function makeMap(H, seed, def, fixed) {
  const rng = rngOf(seed * 7919 + 13);
  const L = { x: 210, y: H - 104 };            // the lamp room
  const M = { x: CHAN_X, y: H - 72 };          // harbour mouth
  const B = { x: CHAN_X, y: H - 12 };          // inner basin
  const ph1 = rng() * 6, ph2 = rng() * 6;
  const shore = new Float32Array(W + 1);
  for (let x = 0; x <= W; x++) {
    let y = H - 58 + 7 * Math.sin(x * .031 + ph1) + 4 * Math.sin(x * .083 + ph2);
    y -= 46 * Math.exp(-(((x - 210) / 40) ** 2));            // the Point
    y -= 10 * Math.exp(-(((x - 470) / 50) ** 2));
    if (Math.abs(x - CHAN_X) < CHAN_HW) y = H + 60;
    shore[x] = y;
  }
  const map = { W, H, L, M, B, shore, rocks: [], spawns: [], seed };
  if (fixed) {
    for (const r of fixed.rocks) map.rocks.push(rockShape(r.x, r.y, r.r, rng));
    map.spawns = fixed.spawns;
  } else {
    // where boats come from: three along the top, one each side
    const sp = [
      { x: 70 + rng() * 50, y: -18 }, { x: 220 + rng() * 60, y: -18 }, { x: 380 + rng() * 60, y: -18 },
      { x: -18, y: H * (.22 + rng() * .16) }, { x: W + 18, y: H * (.24 + rng() * .16) },
    ];
    map.spawns = sp;
    const ok = (x, y, r, gap) => {
      if (x < 22 || x > W - 22 || y < 60 || y > H - 160) return false;
      if (dist(x, y, L.x, L.y) < 92 + r) return false;
      if (dist(x, y, M.x, M.y) < 100 + r) return false;
      for (const s of sp) if (dist(x, y, clamp(s.x, 0, W), clamp(s.y, 0, H)) < 46 + r) return false;
      for (const o of map.rocks) if (dist(x, y, o.x, o.y) < o.r + r + gap) return false;
      return true;
    };
    // a blocker on each boat's straight line home, so a boat left in the dark meets one
    for (const s of sp) {
      for (let tries = 0; tries < 40; tries++) {
        const t = .3 + rng() * .4, r = 17 + rng() * 13;
        const dx = M.x - s.x, dy = M.y - s.y, n = Math.hypot(dx, dy);
        const off = (rng() - .5) * 16;
        const x = s.x + dx * t - dy / n * off, y = s.y + dy * t + dx / n * off;
        if (ok(x, y, r, 40)) { map.rocks.push(rockShape(x, y, r, rng)); break; }
      }
    }
    let guard = 0;
    // a short sea (a wide screen) gets fewer rocks, so it is no more crowded than a tall one
    const want = Math.round(def.rocks * clamp((H - 220) / 580, .75, 1));
    while (map.rocks.length < want && guard++ < 400) {
      const r = 13 + rng() * 22, x = 22 + rng() * (W - 44), y = 60 + rng() * (H - 220);
      if (ok(x, y, r, 42)) {
        map.rocks.push(rockShape(x, y, r, rng));
        if (rng() < .45) {                                         // a smaller stone beside it
          const a = rng() * 6.28, r2 = 7 + rng() * 5;
          map.rocks.push(rockShape(x + Math.cos(a) * (r + r2 * .6), y + Math.sin(a) * (r + r2 * .6), r2, rng));
        }
      }
    }
  }
  buildGrid(map);
  if (!fixed) {
    // every way in must have a way home; drop the newest rock until it does
    for (let k = 0; k < 30; k++) {
      const bad = map.spawns.some(s => !findPath(map, clamp(s.x, 8, W - 8), clamp(s.y, 8, H - 8)));
      if (!bad) break;
      map.rocks.pop();
      buildGrid(map);
    }
  }
  return map;
}

function rockShape(x, y, r, rng) {
  const n = 7 + Math.floor(rng() * 4), pts = [];
  const a0 = rng() * 6.28;
  for (let i = 0; i < n; i++) {
    const a = a0 + i / n * Math.PI * 2 + (rng() - .5) * .35;
    const rr = r * (.84 + rng() * .28);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return { x, y, r, cr: r * .9, pts, moss: rng(), shade: rng() * 6.28 };
}

export function shoreAt(map, x) { return map.shore[clamp(Math.round(x), 0, W)]; }
export function inChannel(x) { return Math.abs(x - CHAN_X) < CHAN_HW - 3; }
export function isLand(map, x, y) { return y > shoreAt(map, x); }

function buildGrid(map) {
  const cols = Math.ceil(W / CS), rows = Math.ceil(map.H / CS);
  const cost = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * CS + CS / 2, y = j * CS + CS / 2;
    let c = 1;
    if (Math.abs(x - CHAN_X) <= 12 && y > map.H - 120) c = 1;
    else if (y > shoreAt(map, x) - 18 || y > shoreAt(map, x - 8) - 18 || y > shoreAt(map, x + 8) - 18) c = Infinity;
    if (c !== Infinity) for (const r of map.rocks) {
      const d = dist(x, y, r.x, r.y) - r.r;
      if (d < CLEAR) { c = Infinity; break; }
      if (d < 42) c += (42 - d) / 22;
    }
    cost[j * cols + i] = c;
  }
  map.grid = { cols, rows, cost };
}

const cellOf = (map, x, y) => {
  const { cols, rows } = map.grid;
  return [clamp(Math.floor(x / CS), 0, cols - 1), clamp(Math.floor(y / CS), 0, rows - 1)];
};
const free = (map, x, y) => {
  if (x < 0 || x > W || y < 0 || y > map.H) return false;
  const [i, j] = cellOf(map, x, y);
  return map.grid.cost[j * map.grid.cols + i] < 2.2;
};
function lineClear(map, ax, ay, bx, by) {
  const n = Math.ceil(dist(ax, ay, bx, by) / 4);
  for (let k = 1; k < n; k++) if (!free(map, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false;
  return true;
}

// A* from (x,y) to the basin, then pulled taut.
export function findPath(map, x, y) {
  const { cols, rows, cost } = map.grid;
  let [si, sj] = cellOf(map, x, y);
  if (cost[sj * cols + si] === Infinity) {       // starting hard by a rock: step out first
    let best = null, bd = 1e9;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
      const i = si + di, j = sj + dj;
      if (i < 0 || j < 0 || i >= cols || j >= rows || cost[j * cols + i] === Infinity) continue;
      const d = di * di + dj * dj;
      if (d < bd) { bd = d; best = [i, j]; }
    }
    if (!best) return null;
    [si, sj] = best;
  }
  const [gi, gj] = cellOf(map, map.B.x, map.B.y);
  const N = cols * rows, gS = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1);
  const heap = [], push = (k, f) => {
    heap.push([f, k]); let c = heap.length - 1;
    while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let c = 0;
      for (;;) {
        const l = 2 * c + 1, r = l + 1; let m = c;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m;
      }
    }
    return top;
  };
  const s0 = sj * cols + si, goal = gj * cols + gi;
  gS[s0] = 0; push(s0, 0);
  const closed = new Uint8Array(N);
  let found = false;
  while (heap.length) {
    const [, k] = pop();
    if (closed[k]) continue; closed[k] = 1;
    if (k === goal) { found = true; break; }
    const i = k % cols, j = (k / cols) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
      const nk = nj * cols + ni, c = cost[nk];
      if (c === Infinity || closed[nk]) continue;
      if (di && dj && (cost[j * cols + ni] === Infinity || cost[nj * cols + i] === Infinity)) continue;
      const step = (di && dj ? 1.414 : 1) * (c + cost[k]) / 2;
      const ng = gS[k] + step;
      if (ng < gS[nk]) {
        gS[nk] = ng; from[nk] = k;
        const h = Math.hypot(ni - gi, nj - gj);
        push(nk, ng + h);
      }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let k = goal; k !== -1; k = from[k]) cells.push([(k % cols) * CS + CS / 2, ((k / cols) | 0) * CS + CS / 2]);
  cells.reverse();
  cells[0] = [x, y];
  cells.push([map.B.x, map.B.y + 20]);
  // string-pull
  const out = [cells[0]];
  let a = 0;
  while (a < cells.length - 1) {
    let b = cells.length - 1;
    while (b > a + 1 && !lineClear(map, cells[a][0], cells[a][1], cells[b][0], cells[b][1])) b--;
    out.push(cells[b]); a = b;
  }
  return out;
}

// ---------------------------------------------------------------- the game

export function newGame(opts) {
  const night = opts.night ?? 0;
  const def = opts.def || NIGHTS[night] || NIGHTS[0];
  const H = opts.H || 800;
  const seed = opts.seed ?? 1;
  const map = makeMap(H, seed, def, opts.fixed);
  const g = {
    night, def, map, H, seed, rng: rngOf(seed * 31 + 7),
    t: 0, beam: -Math.PI / 2, ships: [], nextId: 1,
    home: 0, cargo: 0, wrecks: 0, over: null, events: [],
    horn: 0, hornCd: 0, nextSpawn: opts.firstSpawn ?? 2.5, queue: [], lastSpawn: -1,
    mist: [], cur: { x: 0, y: 0 }, mailDone: false, scripted: !!opts.scripted, speedMul: opts.speedMul || 1,
    wreckage: [],
  };
  for (let k = 0; k < (def.mist || 0); k++) {
    g.mist.push({ x: g.rng() * W, y: 110 + (k + g.rng() * .6) * (H - 330) / Math.max(1, def.mist), rx: 120 + g.rng() * 60, ry: 30 + g.rng() * 12, vx: (8 + g.rng() * 6) * (k % 2 ? -1 : 1) });
  }
  return g;
}

export function inMist(g, x, y) {
  for (const m of g.mist) {
    const dx = (x - m.x) / m.rx, dy = (y - m.y) / m.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

export function inBeam(g, s) {
  const L = g.map.L, d = dist(s.x, s.y, L.x, L.y);
  const a = Math.atan2(s.y - L.y, s.x - L.x);
  const half = HW + Math.atan2(TYPES[s.type].len * .45, Math.max(d, 1));
  if (Math.abs(wrap(a - g.beam)) > half) return false;
  if (d > 170 && inMist(g, s.x, s.y)) return false;
  return true;
}

export function aimAngle(g, wx, wy) {
  const L = g.map.L;
  let a = Math.atan2(wy - L.y, wx - L.x);
  if (a > A_MAX) a = a > Math.PI / 2 + .4 ? A_MIN : A_MAX;
  return clamp(a, A_MIN, A_MAX);
}

export function spawnShip(g, type, x, y, hdg, extra) {
  const T = TYPES[type];
  const M = g.map.M;
  const s = {
    id: g.nextId++, type, x, y, hdg: hdg ?? Math.atan2(M.y - y, M.x - x),
    path: null, pi: 0, off: 0, guided: 0, seen: 0, lit: false, litOnce: false, state: 'sea', st: 0,
    danger: null, risk: null, predT: 0, wob: g.rng() * 6.28, value: T.value, age: 0, ...extra,
  };
  g.ships.push(s);
  g.events.push({ type: 'spawn', ship: s });
  return s;
}

function pickType(g) {
  const mix = g.def.mix; let r = g.rng(), last = 'skiff';
  for (const k in mix) { last = k; r -= mix[k]; if (r <= 0) return k; }
  return last;
}

function spawnFrom(g, si, type, extra) {
  const sp = g.map.spawns[si];
  const jx = sp.y < 0 ? (g.rng() - .5) * 50 : 0, jy = sp.y < 0 ? 0 : (g.rng() - .5) * 60;
  const x = sp.x + jx, y = sp.y + jy;
  const M = g.map.M;
  return spawnShip(g, type, x, y, Math.atan2(M.y - y, M.x - x) + (g.rng() - .5) * .1, extra);
}

export function current(g) {
  const k = g.def.gale || 0;
  if (!k) return { x: 0, y: 0 };
  return { x: k * (.65 + .35 * Math.sin(g.t * .21)), y: k * .25 * Math.sin(g.t * .13 + 1) };
}

function hits(g, s, x, y, hdg) {
  const T = TYPES[s.type];
  for (const r of g.map.rocks) if (dist(x, y, r.x, r.y) < r.cr + T.len * .28) return true;
  const bx = x + Math.cos(hdg) * T.len * .42, by = y + Math.sin(hdg) * T.len * .42;
  if (!inChannel(bx) && isLand(g.map, bx, by)) return true;
  if (!inChannel(x) && isLand(g.map, x, y)) return true;
  return false;
}

// Where a boat left in the dark would strike, if anywhere in the next few seconds.
function predict(g, s) {
  const T = TYPES[s.type], cur = g.cur;
  let x = s.x, y = s.y;
  const spd = T.speed * g.speedMul;
  const vx = Math.cos(s.hdg) * spd + cur.x, vy = Math.sin(s.hdg) * spd + cur.y;
  const h = Math.atan2(vy, vx);
  for (let k = 1; k <= 55; k++) {
    x += vx * .1; y += vy * .1;
    if (x < -30 || x > W + 30 || y < -30) return null;
    if (inChannel(x) && y > g.H - 40) return null;
    if (hits(g, s, x, y, h)) return { t: k * .1, x, y };
  }
  return null;
}

function track(g, s) {
  // closest point on the path from the current segment on
  const p = s.path; let best = 1e9, bi = s.pi, bt = 0;
  for (let i = s.pi; i < Math.min(p.length - 1, s.pi + 4); i++) {
    const [ax, ay] = p[i], [bx, by] = p[i + 1];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = clamp(((s.x - ax) * dx + (s.y - ay) * dy) / l2, 0, 1);
    const d = dist(s.x, s.y, ax + dx * t, ay + dy * t);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  s.pi = bi; s.off = best;
  // walk ahead
  let need = 30 + TYPES[s.type].len * .8, i = bi, t = bt;
  for (;;) {
    const [ax, ay] = p[i], [bx, by] = p[i + 1];
    const seg = dist(ax, ay, bx, by), rem = seg * (1 - t);
    if (rem >= need || i >= p.length - 2) {
      const tt = clamp(t + need / (seg || 1), 0, 1);
      return [ax + (bx - ax) * tt, ay + (by - ay) * tt];
    }
    need -= rem; i++; t = 0;
  }
}

function stepShip(g, s, dt, stop) {
  const T = TYPES[s.type];
  s.age += dt;
  s.lit = inBeam(g, s);
  if (s.lit) {
    s.seen = Math.min(1, s.seen + dt / CATCH);
    if (s.seen >= 1) {
      if (!s.litOnce) { s.litOnce = true; g.events.push({ type: 'lit', ship: s }); }
      if (s.guided <= 0) g.events.push({ type: 'catch', ship: s });
      s.guided = GLOW;
    }
  } else { s.guided -= dt; s.seen = Math.max(0, s.seen - dt / (CATCH * 1.5)); }
  if (s.guided > 0 && s.lit) s.seen = 1;
  let spd = T.speed * g.speedMul * stop;
  let vx, vy;
  if (s.guided > 0) {
    if (!s.path || s.off > 26 || s.age - (s.planned || 0) > 6) {
      s.path = findPath(g.map, s.x, s.y); s.pi = 0; s.planned = s.age;
    }
    if (s.path) {
      const [tx, ty] = track(g, s);
      const dh = wrap(Math.atan2(ty - s.y, tx - s.x) - s.hdg);
      s.hdg = wrap(s.hdg + clamp(dh, -T.turn * dt, T.turn * dt));
      spd *= 1 - .55 * Math.min(1, Math.abs(dh) / 1.4);
    }
    // queue at the harbour mouth rather than pile through each other
    for (const o of g.ships) {
      if (o === s || o.state !== 'sea') continue;
      const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
      if (d < 26 && (dx * Math.cos(s.hdg) + dy * Math.sin(s.hdg)) > 4 && o.id < s.id) spd *= .45;
    }
    vx = Math.cos(s.hdg) * spd; vy = Math.sin(s.hdg) * spd;
  } else {
    s.wob += dt * (.6 + g.rng() * .4);
    s.hdg = wrap(s.hdg + Math.sin(s.wob * 1.3) * g.def.wander * dt * 2);
    // a boat in the dark that finds itself leaving the chart comes about
    // (judged by where the boat is really going, so a gale on the beam counts too)
    const dx = Math.cos(s.hdg) * spd + g.cur.x * stop;
    const out = (s.x < 14 && dx < 0) || (s.x > W - 14 && dx > 0) || (s.y < 14 && Math.sin(s.hdg) < 0 && s.age > 4);
    if (out) {
      const dh = wrap(Math.atan2(g.H * .45 - s.y, W / 2 - s.x) - s.hdg);
      s.hdg = wrap(s.hdg + clamp(dh, -T.turn * .7 * dt, T.turn * .7 * dt));
    }
    vx = Math.cos(s.hdg) * spd + g.cur.x * stop; vy = Math.sin(s.hdg) * spd + g.cur.y * stop;
  }
  s.x += vx * dt; s.y += vy * dt;
  // once in on the chart a boat stays on it: nothing strikes out of sight past the edge
  if (s.x > 6 && s.x < W - 6) s.inside = true;
  if (s.inside) s.x = clamp(s.x, 6, W - 6);
  s.vx = vx; s.vy = vy;
  if (s.guided > 0) {
    // a lit boat fends off: it never strikes
    for (const r of g.map.rocks) {
      const d = dist(s.x, s.y, r.x, r.y), m = r.cr + T.len * .3 + 2;
      if (d < m && d > 0.01) { s.x = r.x + (s.x - r.x) / d * m; s.y = r.y + (s.y - r.y) / d * m; }
    }
    if (!inChannel(s.x) && isLand(g.map, s.x, s.y - 6)) s.y = shoreAt(g.map, s.x) - 6;
  } else if (s.age > .5 && hits(g, s, s.x, s.y, Math.atan2(vy, vx))) {
    s.state = 'wreck'; s.st = 0; g.wrecks++;
    g.wreckage.push({ x: s.x, y: s.y, t: 0, type: s.type, face: Math.cos(s.hdg) < 0 ? -1 : 1 });
    g.events.push({ type: 'wreck', ship: s });
    if (g.wrecks >= LIVES && !g.over && !g.scripted) { g.over = 'fail'; g.events.push({ type: 'fail' }); }
    return;
  }
  if (inChannel(s.x) && s.y > g.H - 40) {
    s.state = 'home'; s.st = 0; g.home++; g.cargo += s.value;
    g.events.push({ type: 'home', ship: s });
    return;
  }
  s.predT -= dt;
  if (s.predT <= 0) {
    s.predT = .15;
    s.risk = predict(g, s);
  }
  s.danger = s.guided > 0 ? null : s.risk;
}

export function atSea(g) { let n = 0; for (const s of g.ships) if (s.state === 'sea') n++; return n; }

export function step(g, dt, input = {}) {
  if (g.over && g.over !== 'dawn-wait') { tickFx(g, dt); return; }
  g.t += dt;
  // the lamp
  if (input.target != null) {
    const d = clamp(input.target, A_MIN, A_MAX) - g.beam;
    g.beam += clamp(d, -TURN * dt, TURN * dt);
  } else if (input.turn) g.beam += input.turn * TURN * .85 * dt;
  g.beam = clamp(g.beam, A_MIN, A_MAX);
  // the horn
  g.hornCd = Math.max(0, g.hornCd - dt);
  if (input.horn && g.hornCd <= 0) { g.horn = HORN_T; g.hornCd = HORN_CD; g.events.push({ type: 'horn' }); }
  g.horn = Math.max(0, g.horn - dt);
  const stop = g.horn > 0 ? clamp((HORN_T - g.horn) < .3 ? 1 - (HORN_T - g.horn) / .3 : g.horn < .5 ? 1 - g.horn / .5 : 0, 0, 1) : 1;
  g.cur = current(g);
  for (const m of g.mist) {
    m.x += m.vx * dt;
    if (m.vx > 0 && m.x - m.rx > W + 30) m.x = -m.rx - 20;
    if (m.vx < 0 && m.x + m.rx < -30) m.x = W + m.rx + 20;
  }
  // new boats
  if (!g.scripted) {
    const d = g.def;
    if (g.queue.length) {
      g.queue[0].t -= dt;
      if (g.queue[0].t <= 0) { const q = g.queue.shift(); spawnFrom(g, q.si, q.type); }
    } else if (g.t < d.len) {
      g.nextSpawn -= dt;
      if (d.mail && !g.mailDone && g.t > d.len * .55) {
        g.mailDone = true;
        spawnFrom(g, 1, 'steamer', { mail: true, value: 5 });
        g.events.push({ type: 'mail' });
        g.nextSpawn = Math.max(g.nextSpawn, 4);
      } else if (g.nextSpawn <= 0 && atSea(g) < d.maxAt) {
        let si = Math.floor(g.rng() * g.map.spawns.length);
        if (si === g.lastSpawn) si = (si + 1 + Math.floor(g.rng() * (g.map.spawns.length - 1))) % g.map.spawns.length;
        g.lastSpawn = si;
        if (d.bunch && g.rng() < .7) {
          const n = d.bunch;
          spawnFrom(g, si, 'skiff');
          for (let k = 1; k < n; k++) g.queue.push({ si, type: 'skiff', t: 1.6 });
        } else spawnFrom(g, si, pickType(g));
        const f = g.t / d.len;
        g.nextSpawn = (d.gap[0] + (d.gap[1] - d.gap[0]) * f) * (.8 + g.rng() * .4) * (d.bunch ? 1.35 : 1);
      }
    }
  }
  for (const s of g.ships) if (s.state === 'sea') stepShip(g, s, dt, stop);
  tickFx(g, dt);
  g.ships = g.ships.filter(s => s.state === 'sea' || s.st < 3);
  if (!g.over && !g.scripted && g.t >= g.def.len && !g.queue.length && atSea(g) === 0) {
    g.over = 'dawn'; g.events.push({ type: 'dawn' });
  }
}

function tickFx(g, dt) {
  for (const s of g.ships) if (s.state !== 'sea') s.st += dt;
  for (const w of g.wreckage) w.t += dt;
}

export function seals(g) { return g.wrecks === 0 ? 3 : g.wrecks === 1 ? 2 : g.wrecks === 2 ? 1 : 0; }

// ---------------------------------------------------------------- a keeper bot
// Used for the ?demo screenshot, the menu backdrop and the balance sims.

export function newBot(seed, o = {}) {
  return { rng: rngOf(seed), target: null, hold: 0, react: o.react ?? .22, noise: o.noise ?? .04, horn: o.horn ?? true, lag: 0, aim: null, sweep: o.sweep || 0, dir: 1 };
}

export function botInput(g, b, dt) {
  if (b.sweep) {                       // a plain rotating lighthouse: no thought at all
    if (g.beam <= A_MIN + .01) b.dir = 1;
    if (g.beam >= A_MAX - .01) b.dir = -1;
    return { turn: b.dir * b.sweep };
  }
  const L = g.map.L;
  b.hold -= dt; b.lag -= dt;
  let best = null, bp = 0, cur = null, cp = 0, urgent = 0;
  for (const s of g.ships) {
    if (s.state !== 'sea' || s.y < -4 || s.x < -4 || s.x > W + 4) continue;
    const ang = Math.atan2(s.y - L.y, s.x - L.x);
    const swing = Math.abs(clamp(ang, A_MIN, A_MAX) - g.beam) / TURN;
    let p = .4;
    if (s.risk) p = 9 / (s.risk.t + .4) * (s.guided > 0 ? .7 : 1);
    if (s.danger && s.danger.t < 1.1) urgent++;
    if (s.mail) p *= 1.4;
    p /= 1 + swing * .8;
    if (s.id === b.target) { cur = s; cp = p; }
    if (p > bp) { bp = p; best = s; }
  }
  if (!best) return { target: b.aim };
  if (!cur || b.hold <= 0 || bp > cp * 1.8) {
    if (!cur || best.id !== cur.id) { b.target = best.id; b.hold = .7; b.lag = b.react; cur = best; }
  }
  let horn = false;
  if (b.horn && g.hornCd <= 0 && (urgent >= 2 || (cur && cur.danger && cur.danger.t < Math.abs(Math.atan2(cur.y - L.y, cur.x - L.x) - g.beam) / TURN + .3))) horn = true;
  if (b.lag <= 0 && cur) {
    // lead the boat a little, as a person would
    const lx = cur.x + (cur.vx || 0) * .3, ly = cur.y + (cur.vy || 0) * .3;
    b.aim = Math.atan2(ly - L.y, lx - L.x) + (b.rng() - .5) * b.noise * 2;
  }
  return { target: b.aim, horn };
}
