// Sampler's rules, with no DOM, so a Node sim can play it.
// The hoop is an N×N grid. Cells outside the circle are OUT. STITCHED cells are claimed (the border band
// starts that way). BARE cells are cloth still to sew. THREAD cells are the loose running stitch the
// needle is laying right now. Close a loop back onto stitching and every bare pocket no moth is in
// gets stitched. A moth that touches loose thread snips it.
import { N, RING, HOOPS, inHoop, ringDist } from './charts.js';

export const OUT = 0, BARE = 1, STITCHED = 2, THREAD = 3;
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // right, down, left, up
export const NEEDLE_SPEED = 10;     // cells a second
const SNIP_TIME = 1.1, SAFE_TIME = 1.6;

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export class Game {
  constructor(hoopIndex, opts = {}) {
    this.hoopIndex = hoopIndex;
    this.hoop = HOOPS[hoopIndex];
    this.rand = rng(opts.seed ?? (Math.random() * 1e9));
    this.chart = this.hoop.chart();
    this.cells = new Uint8Array(N * N);
    this.playable = 0; this.bareStart = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!inHoop(x, y)) continue;
      this.playable++;
      const ring = ringDist(x, y) > RING;
      this.cells[y * N + x] = ring ? STITCHED : BARE;
      if (!ring) this.bareStart++;
    }
    this.stitchedBare = 0;               // bare cells stitched so far (what the percentage counts)
    this.target = opts.target ?? this.hoop.target;
    this.lives = opts.lives ?? 3;
    this.time = 0;
    this.events = [];
    this.state = 'play';                 // play | snipped | won | lost
    // the needle starts at the bottom of the border band
    const sx = N / 2 | 0, sy = this.bottomRing(sx);
    this.needle = { x: sx, y: sy, px: sx, py: sy, dir: -1, want: -1, t: 0, moving: false, sewing: false, leave: null, safe: 0, face: 3 };
    this.trail = [];                     // cells of loose thread, in order
    this.moths = [];
    this.bears = [];
    for (const sp of (opts.moths ?? this.hoop.moths)) this.addMoth(sp);
    for (const sp of (opts.bears ?? this.hoop.bears)) this.addBear(sp);
    this.snipT = 0; this.captures = 0; this.snips = 0;
  }

  bottomRing(x) { for (let y = N - 1; y >= 0; y--) if (inHoop(x, y)) return y - 1; return N - 2; }
  at(x, y) { return (x < 0 || y < 0 || x >= N || y >= N) ? OUT : this.cells[y * N + x]; }
  get pct() { return Math.floor(100 * this.stitchedBare / this.bareStart); }

  // A moth starts somewhere bare, far from the needle, flying diagonally.
  addMoth(speed, at) {
    let x, y, tries = 0;
    do {
      x = 4 + this.rand() * (N - 8); y = 4 + this.rand() * (N - 8); tries++;
    } while (tries < 400 && (this.at(x | 0, y | 0) !== BARE || ringDist(x | 0, y | 0) > RING - 2.5 ||
      Math.hypot(x - this.needle.x, y - this.needle.y) < 9 || this.moths.some(m => Math.hypot(m.x - x, m.y - y) < 4)));
    if (at) ({ x, y } = at);
    const a = (Math.floor(this.rand() * 4) + .5) * Math.PI / 2;
    const m = { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed, flap: this.rand() * 6, id: this.moths.length };
    this.moths.push(m);
    return m;
  }

  // A woolly bear crawls on the stitching (the border band to begin with), also diagonally.
  addBear(speed) {
    const a = this.rand() * Math.PI * 2;
    const r = RING + 1;
    let x = N / 2 + Math.cos(a) * r, y = N / 2 + Math.sin(a) * r;
    if (Math.hypot(x - this.needle.x, y - this.needle.y) < 10) { x = N - x; y = N - y; }
    const d = (Math.floor(this.rand() * 4) + .5) * Math.PI / 2;
    this.bears.push({ x, y, vx: Math.cos(d) * speed, vy: Math.sin(d) * speed, speed, wig: 0 });
  }

  // ---------------------------------------------------------------- input
  setDir(d) {
    if (this.state !== 'play') return;
    const n = this.needle;
    if (n.sewing && n.dir >= 0 && (d + 2) % 4 === n.dir) return;   // can't sew straight back into your own thread
    n.want = d;
    if (!n.moving) { n.dir = d; n.moving = true; n.t = 0; }
  }
  stop() {
    const n = this.needle;
    if (this.state !== 'play' || n.sewing) return;
    n.want = -1; n.stopAtNext = true;
  }

  // ---------------------------------------------------------------- the clock
  tick(dt) {
    this.events.length = 0;
    if (this.state === 'won' || this.state === 'lost') return;
    this.time += dt;
    if (this.state === 'snipped') {
      this.snipT -= dt;
      if (this.snipT <= 0) this.respawn();
      return;
    }
    const n = this.needle;
    if (n.safe > 0) n.safe -= dt;
    // the needle moves cell to cell
    if (n.moving) {
      n.t += dt * NEEDLE_SPEED;
      while (n.t >= 1 && n.moving && this.state === 'play') { n.t -= 1; this.arrive(); }
      if (!n.moving) n.t = 0;
    }
    const [ddx, ddy] = n.moving && n.dir >= 0 ? DIRS[n.dir] : [0, 0];
    n.px = n.x + ddx * n.t; n.py = n.y + ddy * n.t;
    if (this.state !== 'play') return;
    for (const m of this.moths) this.moveMoth(m, dt);
    if (this.state !== 'play') return;
    for (const b of this.bears) this.moveBear(b, dt);
  }

  // The needle reaches the next cell along.
  arrive() {
    const n = this.needle;
    const [dx, dy] = DIRS[n.dir];
    const nx = n.x + dx, ny = n.y + dy, c = this.at(nx, ny);
    if (c === OUT) { n.moving = false; return; }
    if (c === THREAD) { this.snip('tangle'); return; }
    if (!n.sewing && c === BARE) { n.sewing = true; n.leave = { x: n.x, y: n.y }; this.trail = []; this.events.push({ type: 'start' }); }
    n.x = nx; n.y = ny;
    if (c === BARE) {
      this.cells[ny * N + nx] = THREAD; this.trail.push({ x: nx, y: ny });
      this.events.push({ type: 'step', x: nx, y: ny });
    } else if (c === STITCHED && n.sewing) {
      this.close();
      n.moving = false; n.dir = -1; n.want = -1;
      return;
    }
    if (n.stopAtNext && !n.sewing) { n.stopAtNext = false; n.moving = false; n.want = -1; return; }
    n.stopAtNext = false;
    // turn if a new direction is waiting
    if (n.want >= 0 && n.want !== n.dir) {
      const [wx, wy] = DIRS[n.want];
      const w = this.at(n.x + wx, n.y + wy);
      if (w !== OUT) n.dir = n.want;
    }
    // on stitching, a needle running into the hoop's edge just stops there
    const [fx, fy] = DIRS[n.dir];
    if (!n.sewing && this.at(n.x + fx, n.y + fy) === OUT) { n.moving = false; }
    n.face = n.dir;
  }

  // Close the loop: the thread becomes stitching, and so does every bare pocket no moth can reach.
  close() {
    const n = this.needle;
    const fresh = [];
    for (const p of this.trail) { this.cells[p.y * N + p.x] = STITCHED; fresh.push({ x: p.x, y: p.y, d: 0 }); }
    // label the bare pockets
    const comp = new Int32Array(N * N).fill(-1), sizes = [];
    let k = 0;
    for (let i = 0; i < N * N; i++) {
      if (this.cells[i] !== BARE || comp[i] >= 0) continue;
      const st = [i]; comp[i] = k; let sz = 0;
      while (st.length) {
        const j = st.pop(); sz++;
        const x = j % N, y = j / N | 0;
        for (const [dx, dy] of DIRS) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
          const jj = yy * N + xx;
          if (this.cells[jj] === BARE && comp[jj] < 0) { comp[jj] = k; st.push(jj); }
        }
      }
      sizes.push(sz); k++;
    }
    const keep = new Set();
    for (const m of this.moths) {
      const c = this.mothCell(m);
      if (c >= 0 && comp[c] >= 0) keep.add(comp[c]);
    }
    if (!keep.size && sizes.length) keep.add(sizes.indexOf(Math.max(...sizes)));   // with no moths, the biggest piece stays bare
    // fill, in rings spreading out from the thread so it reads as sewing in
    const dist = new Int32Array(N * N).fill(-1), q = [];
    for (const p of this.trail) { dist[p.y * N + p.x] = 0; q.push(p.y * N + p.x); }
    let filled = this.trail.length;
    for (let h = 0; h < q.length; h++) {
      const j = q[h], x = j % N, y = j / N | 0;
      for (const [dx, dy] of DIRS) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue;
        const jj = yy * N + xx;
        if (dist[jj] >= 0 || this.cells[jj] !== BARE || keep.has(comp[jj])) continue;
        dist[jj] = dist[j] + 1; q.push(jj);
        this.cells[jj] = STITCHED; filled++;
        fresh.push({ x: xx, y: yy, d: dist[jj] });
      }
    }
    this.stitchedBare += filled;
    this.trail = []; n.sewing = false; n.leave = null;
    this.captures++;
    this.events.push({ type: 'capture', cells: fresh, n: filled });
    if (this.pct >= this.target) { this.state = 'won'; this.events.push({ type: 'won' }); }
  }

  mothCell(m) {
    const x = m.x | 0, y = m.y | 0;
    if (this.at(x, y) === BARE) return y * N + x;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (this.at(x + dx, y + dy) === BARE) return (y + dy) * N + x + dx;
    return -1;
  }

  // Moths bounce off stitching (and the hoop) and snip any thread they touch.
  moveMoth(m, dt) {
    m.flap += dt * 14;
    const steps = Math.ceil(m.speed * dt / .2);
    const h = dt / steps, r = .42;
    for (let s = 0; s < steps; s++) {
      const nx = m.x + m.vx * h, ny = m.y + m.vy * h;
      const sx = Math.sign(m.vx), sy = Math.sign(m.vy);
      const wallX = this.blocksMoth(Math.floor(nx + sx * r), Math.floor(m.y));
      const wallY = this.blocksMoth(Math.floor(m.x), Math.floor(ny + sy * r));
      if (wallX) m.vx = -m.vx;
      if (wallY) m.vy = -m.vy;
      if (!wallX && !wallY && this.blocksMoth(Math.floor(nx + sx * r), Math.floor(ny + sy * r))) { m.vx = -m.vx; m.vy = -m.vy; }
      if (!wallX) m.x = nx;
      if (!wallY) m.y = ny;
      if (wallX || wallY) this.events.push({ type: 'bump', x: m.x, y: m.y });
      // thread?
      for (const [ox, oy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        if (this.at(Math.floor(m.x + ox), Math.floor(m.y + oy)) === THREAD) { this.snip('moth', m); return; }
      }
      const n = this.needle;
      if (n.sewing && Math.hypot(n.px + .5 - m.x, n.py + .5 - m.y) < .8) { this.snip('moth', m); return; }
    }
  }
  blocksMoth(x, y) { const c = this.at(x, y); return c === STITCHED || c === OUT; }

  // Woolly bears crawl the stitching and bounce off bare cloth.
  moveBear(b, dt) {
    b.wig += dt * 8;
    const steps = Math.ceil(b.speed * dt / .2);
    const h = dt / steps, r = .42;
    for (let s = 0; s < steps; s++) {
      const nx = b.x + b.vx * h, ny = b.y + b.vy * h;
      const sx = Math.sign(b.vx), sy = Math.sign(b.vy);
      const wallX = this.blocksBear(Math.floor(nx + sx * r), Math.floor(b.y));
      const wallY = this.blocksBear(Math.floor(b.x), Math.floor(ny + sy * r));
      if (wallX) b.vx = -b.vx;
      if (wallY) b.vy = -b.vy;
      if (!wallX && !wallY && this.blocksBear(Math.floor(nx + sx * r), Math.floor(ny + sy * r))) { b.vx = -b.vx; b.vy = -b.vy; }
      if (!wallX) b.x = nx;
      if (!wallY) b.y = ny;
      // if the stitching it was on got cut off into a sliver, it can get stuck: hop it to open stitching
      if (this.blocksBear(Math.floor(b.x), Math.floor(b.y))) this.rescueBear(b);
      const n = this.needle;
      if (n.safe <= 0 && Math.hypot(n.px + .5 - b.x, n.py + .5 - b.y) < .85) { this.snip('bear', b); return; }
    }
  }
  blocksBear(x, y) { const c = this.at(x, y); return c !== STITCHED; }
  rescueBear(b) {
    let best = null, bd = 1e9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (this.at(x, y) !== STITCHED) continue;
      const d = Math.hypot(x + .5 - b.x, y + .5 - b.y);
      if (d < bd) { bd = d; best = { x: x + .5, y: y + .5 }; }
    }
    if (best) { b.x = best.x; b.y = best.y; }
  }

  // ---------------------------------------------------------------- snipped
  snip(why, who) {
    const n = this.needle;
    this.state = 'snipped'; this.snipT = SNIP_TIME; this.snips++;
    this.lives--;
    this.events.push({ type: 'snip', why, x: who ? who.x : n.px + .5, y: who ? who.y : n.py + .5, trail: this.trail.slice() });
  }
  respawn() {
    const n = this.needle;
    for (const p of this.trail) if (this.cells[p.y * N + p.x] === THREAD) this.cells[p.y * N + p.x] = BARE;
    this.trail = [];
    if (n.leave) { n.x = n.leave.x; n.y = n.leave.y; }
    n.px = n.x; n.py = n.y; n.t = 0; n.moving = false; n.sewing = false; n.leave = null; n.dir = -1; n.want = -1; n.safe = SAFE_TIME;
    // a woolly bear sitting on the needle gets nudged along
    for (const b of this.bears) if (Math.hypot(b.x - n.x - .5, b.y - n.y - .5) < 3) { b.vx = -b.vx; b.vy = -b.vy; }
    if (this.lives <= 0) { this.state = 'lost'; this.events.push({ type: 'lost' }); return; }
    this.state = 'play';
    this.events.push({ type: 'respawn' });
  }
}

// ---------------------------------------------------------------- a bot (demo, sims)
// Picks a box to sew out from where the needle is, weighing its size against how close moths are,
// then walks the needle round it. Not clever, but it plays like a careful beginner.
export class Bot {
  constructor(g, opts = {}) { this.g = g; this.plan = null; this.i = 0; this.wait = 0; this.caution = opts.caution ?? 1; this.rand = rng(opts.seed ?? 7); }
  think(dt) {
    const g = this.g, n = g.needle;
    if (g.state !== 'play') { this.plan = null; return; }
    if (this.plan) {
      // follow it: steer at each cell
      const idx = this.plan.findIndex(p => p.x === n.x && p.y === n.y);
      const dirOf = (a, b) => DIRS.findIndex(([dx, dy]) => dx === b.x - a.x && dy === b.y - a.y);
      if (idx >= 0 && idx < this.plan.length - 1) {
        // the step out of this cell is already chosen while moving; queue the one after
        if (!n.moving) g.setDir(dirOf(this.plan[idx], this.plan[idx + 1]));
        else if (idx < this.plan.length - 2) { const d = dirOf(this.plan[idx + 1], this.plan[idx + 2]); if (d !== n.want) g.setDir(d); }
        else if (!n.sewing && !n.stopAtNext) g.stop();
      }
      if (!n.moving && (idx === this.plan.length - 1 || idx < 0)) this.plan = null;
      return;
    }
    if (n.moving) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const best = this.choose();
    if (best) { this.plan = best; return; }
    // nothing safe from here: wander along the stitching
    const walk = this.wander();
    if (walk) this.plan = walk; else this.wait = .3;
  }
  // how many moth-seconds of trouble a path is in, timing the needle along it
  danger(path, slack = 1) {
    const g = this.g; let worst = 0;
    for (const m of g.moths) {
      for (let i = 0; i < path.length; i += 1) {
        const p = path[i];
        if (g.at(p.x, p.y) === STITCHED && i > 0 && i < path.length - 1) continue;
        const t = i / NEEDLE_SPEED + .15;
        const reach = m.speed * (t + (path.length - i) / NEEDLE_SPEED) * slack * this.caution + 1.6;
        const d = Math.hypot(p.x + .5 - m.x, p.y + .5 - m.y);
        if (d < reach) worst = Math.max(worst, reach - d);
      }
    }
    return worst;
  }
  choose() {
    const g = this.g, n = g.needle;
    let best = null, bestScore = 0;
    for (let tries = 0; tries < 160; tries++) {
      const d = Math.floor(this.rand() * 4);
      const side = this.rand() < .5 ? 1 : 3;
      const L = 2 + Math.floor(this.rand() * 12), W = 2 + Math.floor(this.rand() * 14);
      const path = this.box(n.x, n.y, d, (d + side) % 4, L, W);
      if (!path) continue;
      const bare = path.filter(p => g.at(p.x, p.y) === BARE).length;
      if (bare < 2) continue;
      const risk = this.danger(path);
      if (risk > 0) continue;
      if (g.bears.some(b => path.some((p, i) => Math.hypot(p.x + .5 - b.x, p.y + .5 - b.y) < 2 + b.speed * i / NEEDLE_SPEED))) continue;
      const score = Math.min(L, 14) * Math.min(W, 14) + bare * .3 + this.rand() * 4;
      if (score > bestScore) { bestScore = score; best = path; }
    }
    return best;
  }
  // out L cells in d (past any stitching first), across W in d2, then back the way it came until stitching
  box(x, y, d, d2, L, W) {
    const g = this.g, path = [{ x, y }], seen = new Set([y * 36 + x]);
    const step = dir => {
      x += DIRS[dir][0]; y += DIRS[dir][1];
      const c = g.at(x, y);
      if (c === OUT || c === THREAD) return -1;
      if (seen.has(y * 36 + x)) return -1;
      seen.add(y * 36 + x); path.push({ x, y });
      return c;
    };
    let c, guard = 0;
    // get off the stitching
    do { c = step(d); if (c < 0 || ++guard > 30) return null; } while (c === STITCHED);
    for (let i = 1; i < L; i++) { c = step(d); if (c < 0) return null; if (c === STITCHED) return path; }
    for (let i = 0; i < W; i++) { c = step(d2); if (c < 0) return null; if (c === STITCHED) return path; }
    const back = (d + 2) % 4;
    for (let i = 0; i < 40; i++) { c = step(back); if (c < 0) return null; if (c === STITCHED) return path; }
    return null;
  }
  wander() {
    const g = this.g, n = g.needle;
    for (let tries = 0; tries < 20; tries++) {
      const d = Math.floor(this.rand() * 4), k = 2 + Math.floor(this.rand() * 8);
      let x = n.x, y = n.y; const path = [{ x, y }];
      for (let i = 0; i < k; i++) {
        x += DIRS[d][0]; y += DIRS[d][1];
        if (g.at(x, y) !== STITCHED) break;
        path.push({ x, y });
      }
      if (path.length < 2) continue;
      if (g.bears.some(b => path.some(p => Math.hypot(p.x + .5 - b.x, p.y + .5 - b.y) < 3))) continue;
      return path;
    }
    return null;
  }
}
