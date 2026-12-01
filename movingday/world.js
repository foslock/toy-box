// Moving Day — the rules: boxes, gravity, the player's body and the forced-perspective hold.
// Pure logic (no DOM, no three.js) so it runs in Node for the solver/bot sims.

export const GRAV = 14;          // m/s², a touch heavier than Earth so drops feel quick
export const JUMP_V = 4.3;       // ≈ 0.66 m jump
export const WALK = 3.3;
export const EYE = 1.55;
export const PH = 1.65, PR = 0.24; // player height and half-width
export const STEP = 0.32;        // how high a ledge you walk up without jumping
export const REACH = 14;

const EPS = 1e-4;

export function dirOf(yaw, pitch) {
  const c = Math.cos(pitch);
  return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}

function boxHit(min, max, amin, amax) {
  return min[0] < amax[0] - EPS && max[0] > amin[0] + EPS &&
         min[1] < amax[1] - EPS && max[1] > amin[1] + EPS &&
         min[2] < amax[2] - EPS && max[2] > amin[2] + EPS;
}

// ray vs AABB, returns entry distance or Infinity
function rayBox(o, d, min, max) {
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < min[i] || o[i] > max[i]) return Infinity; continue; }
    let a = (min[i] - o[i]) / d[i], b = (max[i] - o[i]) / d[i];
    if (a > b) { const t = a; a = b; b = t; }
    if (a > t0) t0 = a; if (b < t1) t1 = b;
    if (t0 > t1) return Infinity;
  }
  return t0;
}

export class World {
  constructor(level, opts = {}) {
    this.level = level;
    this.statics = level.statics.map((s) => ({ ...s, min: [...s.min], max: [...s.max], on: s.on !== false }));
    this.items = level.items.map((d, i) => {
      const half = d.size.map((v) => v / 2);
      const parts = d.parts ? d.parts.map((p) => ({ min: p.min, max: p.max })) : [{ min: half.map((v) => -v), max: half }];
      const s = d.s ?? 1;
      const pos = [d.at[0], d.at[1] + half[1] * s, d.at[2]];
      return { id: d.id || d.kind + i, idx: i, kind: d.kind, name: d.name, sticker: !!d.sticker, density: d.density ?? 300,
        half, parts, hmax: Math.max(...half), pos, s, vy: 0, state: 'rest', ghost: false,
        smin: d.smin ?? 0.06, smax: d.smax ?? 14, home: { pos: [...pos], s }, minS: s, maxS: s };
    });
    this.byId = Object.fromEntries(this.items.map((it) => [it.id, it]));
    const st = level.start;
    this.player = { p: [...st.p], v: [0, 0, 0], yaw: st.yaw ?? 0, pitch: st.pitch ?? 0, ground: false, coyote: 0 };
    this.held = null; this.holdK = 0; this.holdD = 0;
    this.events = [];
    this.t = 0; this.done = false; this.exitOpen = false; this.falls = 0;
    this.doors = this.statics.filter((s) => s.door);
    this.state = {};
    level.init?.(this);
  }

  eye() { const p = this.player.p; return [p[0], p[1] + EYE, p[2]]; }
  dir() { return dirOf(this.player.yaw, this.player.pitch); }

  partBox(it, part, pos = it.pos, s = it.s) {
    return [[pos[0] + part.min[0] * s, pos[1] + part.min[1] * s, pos[2] + part.min[2] * s],
            [pos[0] + part.max[0] * s, pos[1] + part.max[1] * s, pos[2] + part.max[2] * s]];
  }
  itemBox(it, pos = it.pos, s = it.s) {
    return [[pos[0] - it.half[0] * s, pos[1] - it.half[1] * s, pos[2] - it.half[2] * s],
            [pos[0] + it.half[0] * s, pos[1] + it.half[1] * s, pos[2] + it.half[2] * s]];
  }
  playerBox(p = this.player.p) { return [[p[0] - PR, p[1], p[2] - PR], [p[0] + PR, p[1] + PH, p[2] + PR]]; }
  solid(it) { return it.state === 'rest' || it.state === 'fall'; }

  // does the box [min,max] hit any solid thing? (excluding item `ex`)
  boxBlocked(min, max, ex, withPlayer) {
    for (const s of this.statics) if (s.on && !s.ghost && boxHit(min, max, s.min, s.max)) return s;
    for (const it of this.items) {
      if (it === ex || !this.solid(it)) continue;
      const [a, b] = this.itemBox(it);
      if (!boxHit(min, max, a, b)) continue;
      if (it.parts.length === 1) return it;
      for (const pt of it.parts) { const [pa, pb] = this.partBox(it, pt); if (boxHit(min, max, pa, pb)) return it; }
    }
    if (withPlayer) { const [a, b] = this.playerBox(); if (boxHit(min, max, a, b)) return 'player'; }
    return null;
  }
  itemBlocked(it, pos, s, withPlayer) {
    for (const pt of it.parts) {
      const [a, b] = this.partBox(it, pt, pos, s);
      const hit = this.boxBlocked(a, b, it, withPlayer);
      if (hit) return hit;
    }
    return null;
  }
  playerBlocked(p) {
    const [a, b] = this.playerBox(p);
    for (const s of this.statics) if (s.on && !s.ghost && !s.noPlayer && boxHit(a, b, s.min, s.max)) return s;
    for (const it of this.items) {
      if (!this.solid(it) || it.ghost) continue;
      const [ia, ib] = this.itemBox(it);
      if (!boxHit(a, b, ia, ib)) continue;
      if (it.parts.length === 1) return it;
      for (const pt of it.parts) { const [pa, pb] = this.partBox(it, pt); if (boxHit(a, b, pa, pb)) return it; }
    }
    return null;
  }

  // what's under the crosshair
  aim() {
    const o = this.eye(), d = this.dir();
    let best = REACH, hit = null, what = null;
    for (const s of this.statics) {
      if (!s.on || s.seeThrough) continue;
      const t = rayBox(o, d, s.min, s.max);
      if (t < best) { best = t; hit = null; what = s; }
    }
    for (const it of this.items) {
      if (!this.solid(it)) continue;
      for (const pt of it.parts) {
        const [a, b] = this.partBox(it, pt);
        const t = rayBox(o, d, a, b);
        if (t < best) { best = t; hit = it; what = it; }
      }
    }
    return { item: hit, t: best, what };
  }

  grab() {
    if (this.held) return this.drop();
    const { item, t } = this.aim();
    if (!item) return false;
    if (item.noGrab) { this.events.push({ t: 'nograb', item }); return false; }
    const e = this.eye();
    const dist = Math.hypot(item.pos[0] - e[0], item.pos[1] - e[1], item.pos[2] - e[2]);
    let k = item.s / Math.max(dist, 0.2);
    k = Math.min(k, 0.62 / item.hmax); // never fill the whole view
    this.held = item; this.holdK = k; item.state = 'held'; item.ghost = false; item.vy = 0;
    this.holdD = dist;
    this.events.push({ t: 'grab', item });
    this.updateHold();
    return true;
  }

  // place the held item along the view ray, as far as it goes before it touches something
  updateHold() {
    const it = this.held; if (!it) return;
    const e = this.eye(), d = this.dir(), k = this.holdK;
    const at = (dd) => [e[0] + d[0] * dd, e[1] + d[1] * dd, e[2] + d[2] * dd];
    const lo = Math.max(0.3, it.smin / k), hi = Math.min(60, it.smax / k);
    const free = (dd) => !this.itemBlocked(it, at(dd), k * dd, false);
    let dd = lo, last = lo, hitAt = -1;
    if (!free(lo)) { hitAt = lo; }
    else {
      while (dd < hi) {
        const nx = Math.min(hi, dd + 0.02 + dd * 0.025);
        if (!free(nx)) { hitAt = nx; last = dd; break; }
        dd = nx; last = nx;
        if (nx >= hi) break;
      }
    }
    let D = last;
    if (hitAt > lo) {
      let a = last, b = hitAt;
      for (let i = 0; i < 10; i++) { const m = (a + b) / 2; if (free(m)) a = m; else b = m; }
      D = a;
    } else if (hitAt === lo) D = lo;
    this.holdD = D;
    it.pos = at(D); it.s = k * D;
    it.minS = Math.min(it.minS, it.s); it.maxS = Math.max(it.maxS, it.s);
  }

  drop() {
    const it = this.held; if (!it) return false;
    this.held = null; it.state = 'fall'; it.vy = 0;
    // if it was jammed into something (held right up against a wall), lift it free
    let n = 0; const p0 = [...it.pos];
    while (this.itemBlocked(it, it.pos, it.s, false) && n < 80) { it.pos[1] += Math.max(0.01, it.hmax * it.s * 0.08); n++; }
    // still in something (pressed against a wall): pull it back towards you and let it fall at your feet
    if (this.itemBlocked(it, it.pos, it.s, false)) {
      const e = this.eye(); it.pos = p0;
      for (let t = 0.1; t < 1.05; t += 0.1) {
        const q = p0.map((v, i) => v + (e[i] - v) * t);
        if (!this.itemBlocked(it, q, it.s, false)) { it.pos = q; break; }
      }
    }
    const [a, b] = this.itemBox(it); const [pa, pb] = this.playerBox();
    it.ghost = boxHit(a, b, pa, pb);
    this.events.push({ t: 'drop', item: it });
    return true;
  }

  respawnItem(it) {
    it.pos = [...it.home.pos]; it.s = it.home.s; it.vy = 0; it.state = 'fall'; it.ghost = false;
    if (this.held === it) this.held = null;
    // if home is occupied, stack it on top
    let n = 0; while (this.itemBlocked(it, it.pos, it.s, true) && n < 60) { it.pos[1] += 0.1; n++; }
    this.events.push({ t: 'respawn', item: it });
  }

  respawnPlayer() {
    const st = this.level.start, P = this.player;
    if (this.held) this.drop();
    P.p = [...st.p]; P.v = [0, 0, 0]; P.yaw = st.yaw ?? P.yaw; P.pitch = 0; this.falls++;
    for (const it of this.items) if (it.ghost === false && this.solid(it)) {
      const [a, b] = this.itemBox(it), [pa, pb] = this.playerBox(); if (boxHit(a, b, pa, pb)) it.ghost = true;
    }
    this.events.push({ t: 'fell' });
  }

  movePlayer(dt, inp) {
    const P = this.player;
    const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
    // inp.f forward, inp.r right in [-1,1]
    let mx = (-sy * inp.f + cy * inp.r), mz = (-cy * inp.f - sy * inp.r);
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const sp = WALK * (inp.run ? 1.35 : 1);
    const acc = P.ground ? 16 : 5;
    P.v[0] += (mx * sp - P.v[0]) * Math.min(1, acc * dt);
    P.v[2] += (mz * sp - P.v[2]) * Math.min(1, acc * dt);
    if (inp.jump && (P.ground || P.coyote > 0)) { P.v[1] = JUMP_V; P.ground = false; P.coyote = 0; this.events.push({ t: 'jump' }); }
    P.v[1] -= GRAV * dt; if (P.v[1] < -30) P.v[1] = -30;
    const wasGround = P.ground;
    for (const ax of [0, 2]) {
      const dx = P.v[ax] * dt; if (Math.abs(dx) < 1e-7) continue;
      const np = [...P.p]; np[ax] += dx;
      if (!this.playerBlocked(np)) { P.p = np; continue; }
      // step up onto low ledges
      if (wasGround) {
        const up = [...np]; up[1] += STEP;
        const head = [...P.p]; head[1] += STEP;
        if (!this.playerBlocked(up) && !this.playerBlocked(head)) {
          // settle down onto the step
          let a = 0, b = STEP;
          for (let i = 0; i < 8; i++) { const m = (a + b) / 2; const q = [...np]; q[1] += m; if (this.playerBlocked(q)) a = m; else b = m; }
          np[1] += b; P.p = np; this.stepLift = (this.stepLift || 0) + b; continue;
        }
      }
      // slide up to the contact
      let a = 0, b = 1;
      for (let i = 0; i < 7; i++) { const m = (a + b) / 2; const q = [...P.p]; q[ax] += dx * m; if (this.playerBlocked(q)) b = m; else a = m; }
      P.p[ax] += dx * a; P.v[ax] = 0;
    }
    const dy = P.v[1] * dt; const np = [...P.p]; np[1] += dy;
    P.ground = false;
    if (!this.playerBlocked(np)) P.p = np;
    else {
      let a = 0, b = 1;
      for (let i = 0; i < 8; i++) { const m = (a + b) / 2; const q = [...P.p]; q[1] += dy * m; if (this.playerBlocked(q)) b = m; else a = m; }
      P.p[1] += dy * a;
      if (dy < 0) { P.ground = true; if (P.v[1] < -7) this.events.push({ t: 'thump', v: -P.v[1] }); }
      P.v[1] = 0;
    }
    if (P.ground) P.coyote = 0.1; else P.coyote -= dt;
    if (P.p[1] < (this.level.killY ?? -8)) this.respawnPlayer();
  }

  stepItems(dt) {
    const list = this.items.filter((it) => this.solid(it)).sort((a, b) => (a.pos[1] - a.half[1] * a.s) - (b.pos[1] - b.half[1] * b.s));
    for (const it of list) {
      if (it.ghost) {
        const [a, b] = this.itemBox(it), [pa, pb] = this.playerBox();
        if (!boxHit(a, b, pa, pb)) it.ghost = false;
      }
      if (it.state === 'rest') {
        const q = [it.pos[0], it.pos[1] - 0.004, it.pos[2]];
        if (this.itemBlocked(it, q, it.s, !it.ghost)) continue;
        it.state = 'fall'; it.vy = 0;
      }
      it.vy -= GRAV * dt; if (it.vy < -30) it.vy = -30;
      let dy = it.vy * dt;
      // sweep in short steps so small, fast things can't pass through a floor or a thin board
      const sub = Math.max(0.02, Math.min(0.1, it.half[1] * it.s));
      while (-dy > sub && !this.itemBlocked(it, [it.pos[0], it.pos[1] - sub, it.pos[2]], it.s, !it.ghost)) { it.pos[1] -= sub; dy += sub; }
      if (-dy > sub) dy = -sub; // the next step down is blocked: find the contact inside it
      const q = [it.pos[0], it.pos[1] + dy, it.pos[2]];
      if (!this.itemBlocked(it, q, it.s, !it.ghost)) { it.pos = q; }
      else {
        let a = 0, b = 1;
        for (let i = 0; i < 9; i++) { const m = (a + b) / 2; const r = [it.pos[0], it.pos[1] + dy * m, it.pos[2]]; if (this.itemBlocked(it, r, it.s, !it.ghost)) b = m; else a = m; }
        it.pos[1] += dy * a;
        this.events.push({ t: 'land', item: it, v: -it.vy });
        it.vy = 0; it.state = 'rest';
      }
      if (it.pos[1] < (this.level.killY ?? -8)) this.respawnItem(it);
    }
  }

  // items resting fully inside an open-topped container interior [min,max]
  inside(it, min, max, tol = 0.03) {
    const [a, b] = this.itemBox(it);
    return a[0] >= min[0] - tol && b[0] <= max[0] + tol && a[2] >= min[2] - tol && b[2] <= max[2] + tol &&
           a[1] >= min[1] - tol && a[1] <= max[1];
  }

  massOn(plate) {
    let m = 0;
    for (const it of this.items) {
      if (it.state !== 'rest') continue;
      const [a, b] = this.itemBox(it);
      if (a[0] < plate.max[0] && b[0] > plate.min[0] && a[2] < plate.max[2] && b[2] > plate.min[2] &&
          a[1] >= plate.max[1] - 0.05 && a[1] < plate.max[1] + 4) m += this.mass(it);
    }
    return m;
  }
  mass(it) { return it.density * (2 * it.half[0] * it.s) * (2 * it.half[1] * it.s) * (2 * it.half[2] * it.s); }

  setDoor(id, open) {
    for (const d of this.doors) if (d.door === id) {
      if (d.on === !open) continue;
      if (!open) { // don't shut it on the player
        const [a, b] = this.playerBox(); if (boxHit(a, b, d.min, d.max)) continue;
      }
      d.on = !open; this.events.push({ t: open ? 'open' : 'shut', door: id });
    }
  }
  doorOpen(id) { const d = this.doors.find((x) => x.door === id); return d ? !d.on : true; }

  step(dt, inp = { f: 0, r: 0 }) {
    this.t += dt;
    this.movePlayer(dt, inp);
    this.updateHold();
    this.stepItems(dt);
    this.level.rules?.(this, dt);
    const ex = this.level.exit;
    if (ex && !this.done) {
      const p = this.player.p;
      if (p[0] > ex.min[0] && p[0] < ex.max[0] && p[2] > ex.min[2] && p[2] < ex.max[2] && p[1] > ex.min[1] - 0.5 && p[1] < ex.max[1]) {
        this.done = true; this.events.push({ t: 'exit' });
      }
    }
  }

  // standard "pack every stickered thing into the box" rule
  packInto(box) {
    for (const it of this.items) {
      if (it.state !== 'rest' || !it.sticker) continue;
      if (this.inside(it, box.min, box.max) || this.fitsOver(it, box)) {
        it.state = 'packed'; this.events.push({ t: 'pack', item: it });
      }
    }
    // unstickered things dropped in get tipped back out
    for (const it of this.items) {
      if (it.state !== 'rest' || it.sticker || it.noReject) continue;
      if (this.inside(it, box.min, box.max, 0.01)) { this.events.push({ t: 'reject', item: it }); this.respawnItem(it); }
    }
  }
  // resting on the rim but small enough to go in, and mostly over the opening: let it drop in
  fitsOver(it, box) {
    const [a, b] = this.itemBox(it);
    const w = b[0] - a[0], d = b[2] - a[2];
    if (w > box.max[0] - box.min[0] + 0.02 || d > box.max[2] - box.min[2] + 0.02) return false;
    const cx = (a[0] + b[0]) / 2, cz = (a[2] + b[2]) / 2;
    return cx > box.min[0] && cx < box.max[0] && cz > box.min[2] && cz < box.max[2] && a[1] < box.max[1] + 0.6 && a[1] > box.min[1] - 0.05;
  }
  // does the item fit through the opening at all (for the 'too big' note)
  tooBigFor(it, box) {
    const [a, b] = this.itemBox(it);
    return (b[0] - a[0] > box.max[0] - box.min[0] + 0.02 || b[2] - a[2] > box.max[2] - box.min[2] + 0.02) &&
      a[0] < box.max[0] && b[0] > box.min[0] && a[2] < box.max[2] && b[2] > box.min[2] && a[1] >= box.max[1] - 0.05 && a[1] < box.max[1] + 0.3;
  }
  allPacked() { return this.items.every((it) => !it.sticker || it.state === 'packed'); }
}
