// Drollery: the rules. No DOM in here, so the balance sim in Node can run it.
// Space: x in cells, 0 at the left edge of the board (the initial's side), COLS at the outer margin. Lanes are text lines.

export const COLS = 8;

export const UNITS = {
  monk:   { name: 'Scribe',      cost: 50,  cool: 4,  hp: 7,  blurb: 'Fills the inkwell' },
  bow:    { name: 'Crossbow',    cost: 100, cool: 4,  hp: 7,  blurb: 'Shoots down the line' },
  knight: { name: 'Knight',      cost: 75,  cool: 10, hp: 30, blurb: 'Holds the line' },
  hare:   { name: 'Killer Hare', cost: 150, cool: 22, hp: 4,  blurb: 'Once, and loudly' },
};
export const UNIT_ORDER = ['monk', 'bow', 'knight', 'hare'];

export const FOES = {
  snail:  { name: 'Snail',            hp: 10,  speed: 0.13, bite: 1.6, big: 1 },
  helmet: { name: 'Helmeted Snail',   hp: 30,  speed: 0.115, bite: 1.8, big: 1.05 },
  worm:   { name: 'Bookworm',         hp: 7,   speed: 0.34, bite: 2.4, big: .9 },
  great:  { name: 'The Great Snail',  hp: 520, speed: 0.07, bite: 4.5, big: 1.9 },
};

const BOLT_DMG = 1, BOLT_EVERY = 1.25, BOLT_SPEED = 5.5;
const KNIGHT_DMG = 2.6, KNIGHT_EVERY = .85, KNIGHT_REACH = .85;
const HARE_FUSE = .7, HARE_DMG = 40, HARE_RADIUS = 1.55;
const MONK_EVERY = 8.5, BLOT_VALUE = 25, BLOT_LIFE = 11, DRIP_EVERY = 8;
const MOWER_SPEED = 6;

// ---- pages
export const PAGES = [
  { id: 1, name: 'Incipit',  lanes: 3, ink: 150, units: ['monk', 'bow'],
    foes: { snail: 1 }, dur: 95,  count: 12,  waves: 1, sub: 'Three lines, plain snails' },
  { id: 2, name: 'Of Helmets',        lanes: 5, ink: 150, units: ['monk', 'bow', 'knight'],
    foes: { snail: 3, helmet: 1 }, dur: 130, count: 30, waves: 2, sub: 'Five lines, and some armour' },
  { id: 3, name: 'Bookworms', lanes: 5, ink: 175, units: ['monk', 'bow', 'knight', 'hare'],
    foes: { snail: 3, helmet: 2, worm: 2 }, dur: 150, count: 40, waves: 2, sub: 'Fast ones, and the Hare' },
  { id: 4, name: 'A Dark Gloss',      lanes: 5, ink: 175, units: ['monk', 'bow', 'knight', 'hare'],
    foes: { snail: 3, helmet: 3, worm: 3 }, dur: 170, count: 60, waves: 3, sub: 'A great many, in three waves' },
  { id: 5, name: 'Explicit',          lanes: 5, ink: 200, units: ['monk', 'bow', 'knight', 'hare'],
    foes: { snail: 3, helmet: 3, worm: 3 }, dur: 190, count: 76, waves: 3, boss: true, sub: 'The Great Snail comes at last' },
];

// ---- tiny seeded random
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// The spawn schedule for a page: [{t, type, lane}] sorted by time. Waves bunch up and each ends in a rush.
export function schedule(page, seed = page.id * 977) {
  const R = rng(seed), out = [];
  const kinds = []; for (const [k, w] of Object.entries(page.foes)) for (let i = 0; i < w; i++) kinds.push(k);
  const first = 22;
  const span = page.dur - first;
  const waveLen = span / page.waves;
  for (let i = 0; i < page.count; i++) {
    const u = (i + R() * .9) / page.count;                       // 0..1 through the page
    const w = Math.min(page.waves - 1, Math.floor(u * page.waves));
    const wu = u * page.waves - w;                                  // 0..1 within wave
    const hard = u;                                                 // later = more helmets and worms
    let kind;
    const pool = kinds.filter(k => k === 'snail' || hard > (k === 'helmet' ? .18 : .4));
    kind = pool[Math.floor(R() * pool.length)];
    const t = first + w * waveLen + Math.pow(wu, 1.35) * waveLen * .92;
    out.push({ t, type: kind, lane: Math.floor(R() * page.lanes) });
  }
  // the flag at the end of each later wave: a bunch across every lane
  for (let w = 1; w < page.waves; w++) {
    const t0 = first + w * waveLen - 6;
    for (let l = 0; l < page.lanes; l++) out.push({ t: t0 + R() * 2.5, type: 'snail', lane: l });
  }
  if (page.boss) out.push({ t: first + span * .72, type: 'great', lane: Math.floor(page.lanes / 2) });
  out.sort((a, b) => a.t - b.t);
  out.flags = []; for (let w = 1; w < page.waves; w++) out.flags.push(first + w * waveLen - 6);
  return out;
}

// ---- the game
export class Game {
  constructor(page, opts = {}) {
    this.page = page;
    this.lanes = page.lanes;
    this.cols = COLS;
    this.t = 0;
    this.ink = opts.ink ?? page.ink;
    this.units = [];       // {id,type,lane,col,hp,cd,hit,born,fuse}
    this.foes = [];        // {id,type,lane,x,hp,max,bite,slow,hit,born}
    this.bolts = [];       // {id,lane,x,born}
    this.blots = [];       // {id,x,y,value,born,life,from}   x,y in cells (y in lanes)
    this.mowers = [];      // per lane {lane,state:'ready'|'run'|'spent',x}
    for (let l = 0; l < this.lanes; l++) this.mowers.push({ lane: l, state: 'ready', x: -.4 });
    this.cool = {};        // card -> seconds left
    for (const k of page.units) this.cool[k] = 0;
    this.sched = opts.sched ?? schedule(page);
    this.next = 0;
    this.spawned = 0; this.killed = 0; this.mowersUsed = 0;
    this.status = 'play';  // play | won | lost
    this.nid = 1;
    this.R = rng((opts.seed ?? 7) + page.id);
    this.dripT = opts.firstDrip ?? 5;
    this.events = [];      // for the renderer/sound to pick up each frame
    this.noSpawn = !!opts.noSpawn;   // the lesson spawns by hand
    this.noDrip = !!opts.noDrip;
    this.total = this.sched.length;
    this.foeSpeed = opts.foeSpeed ?? 1;
  }
  emit(type, o = {}) { this.events.push({ type, ...o }); }

  unitAt(lane, col) { return this.units.find(u => u.lane === lane && u.col === col && u.type !== 'hare'); }
  canPlace(type, lane, col) {
    if (!this.cool.hasOwnProperty(type)) return 'locked';
    if (this.status !== 'play') return 'over';
    if (lane < 0 || lane >= this.lanes || col < 0 || col >= this.cols) return 'off';
    if (this.cool[type] > 0) return 'cool';
    if (this.ink < UNITS[type].cost) return 'ink';
    if (this.units.some(u => u.lane === lane && u.col === col)) return 'full';
    return null;
  }
  place(type, lane, col) {
    const why = this.canPlace(type, lane, col);
    if (why) return why;
    const d = UNITS[type];
    this.ink -= d.cost; this.cool[type] = d.cool;
    const u = { id: this.nid++, type, lane, col, hp: d.hp, cd: type === 'bow' ? .4 : type === 'monk' ? 3.5 : 0, hit: 0, born: this.t, fuse: type === 'hare' ? HARE_FUSE : 0 };
    this.units.push(u);
    this.emit('place', { unit: u });
    return null;
  }
  spawnFoe(type, lane) {
    const d = FOES[type];
    const f = { id: this.nid++, type, lane, x: this.cols + .35 + (type === 'great' ? .8 : 0) + this.R() * .3, hp: d.hp, max: d.hp, hit: 0, born: this.t, eating: 0, wob: this.R() * 6 };
    this.foes.push(f); this.spawned++;
    this.emit('foe', { foe: f });
    return f;
  }
  addBlot(x, y, from = 'sky') {
    const b = { id: this.nid++, x, y, value: BLOT_VALUE, born: this.t, life: BLOT_LIFE, from, taken: 0 };
    this.blots.push(b); return b;
  }
  collect(id) {
    const i = this.blots.findIndex(b => b.id === id && !b.taken);
    if (i < 0) return false;
    const b = this.blots[i]; b.taken = .35;     // flies to the counter for a moment
    this.ink += b.value; this.emit('collect', { blot: b });
    return true;
  }
  collectAll() { let n = 0; for (const b of this.blots) if (!b.taken && this.collect(b.id)) n++; return n; }

  step(dt) {
    if (this.status !== 'play') { this.t += dt; return; }
    this.t += dt;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);

    // spawns
    if (!this.noSpawn) {
      while (this.next < this.sched.length && this.sched[this.next].t <= this.t) {
        const s = this.sched[this.next++]; this.spawnFoe(s.type, s.lane);
      }
    }
    // sky ink
    if (!this.noDrip) {
      this.dripT -= dt;
      if (this.dripT <= 0) {
        this.dripT = DRIP_EVERY * (.8 + this.R() * .4);
        this.addBlot(.6 + this.R() * (this.cols - 1.4), this.R() * (this.lanes - .8) + .1, 'sky');
      }
    }
    for (const b of this.blots) { if (b.taken) b.taken -= dt; }
    this.blots = this.blots.filter(b => (b.taken ? b.taken > 0 : this.t - b.born < b.life));

    // units
    for (const u of this.units) {
      u.hit = Math.max(0, u.hit - dt);
      const foesInLane = this.foes.filter(f => f.lane === u.lane && f.hp > 0);
      if (u.type === 'monk') {
        u.cd -= dt;
        if (u.cd <= 0) { u.cd += MONK_EVERY; this.addBlot(u.col + .5, u.lane + .35, 'monk').from = 'monk'; u.madeAt = this.t; this.emit('make', { unit: u }); }
      } else if (u.type === 'bow') {
        u.cd -= dt;
        const target = foesInLane.some(f => f.x > u.col + .6 && f.x < this.cols + .2);
        u.aim = target;
        if (u.cd <= 0 && target) { u.cd = BOLT_EVERY; this.bolts.push({ id: this.nid++, lane: u.lane, x: u.col + .9, born: this.t }); u.fired = this.t; this.emit('shoot', { unit: u }); }
        else if (u.cd < 0) u.cd = 0;
      } else if (u.type === 'knight') {
        u.cd -= dt;
        const t = foesInLane.filter(f => f.x - u.col - .5 < KNIGHT_REACH + (FOES[f.type].big - 1) * .5 && f.x > u.col).sort((a, b) => a.x - b.x)[0];
        if (t && u.cd <= 0) { u.cd = KNIGHT_EVERY; this.hurt(t, KNIGHT_DMG); u.swung = this.t; this.emit('swing', { unit: u }); }
        else if (u.cd < 0) u.cd = 0;
      } else if (u.type === 'hare') {
        u.fuse -= dt;
        if (u.fuse <= 0) {
          const cx = u.col + .5;
          for (const f of this.foes) if (f.hp > 0 && Math.abs(f.lane - u.lane) <= 1 && Math.abs(f.x - cx) <= HARE_RADIUS + (FOES[f.type].big - 1) * .5) this.hurt(f, HARE_DMG);
          u.hp = 0; u.boom = true; this.emit('boom', { unit: u });
        }
      }
    }

    // bolts
    for (const b of this.bolts) {
      const nx = b.x + BOLT_SPEED * dt;
      const hit = this.foes.filter(f => f.hp > 0 && f.lane === b.lane && f.x - .35 * FOES[f.type].big <= nx && f.x + .3 >= b.x).sort((a, c) => a.x - c.x)[0];
      if (hit) { this.hurt(hit, BOLT_DMG); b.dead = true; this.emit('hit', { foe: hit, at: nx }); }
      else b.x = nx;
      if (b.x > this.cols + 1) b.dead = true;
    }
    this.bolts = this.bolts.filter(b => !b.dead);

    // foes
    for (const f of this.foes) {
      if (f.hp <= 0) continue;
      f.hit = Math.max(0, f.hit - dt);
      const d = FOES[f.type];
      // a unit in the way: eat it
      const blocker = this.units.filter(u => u.lane === f.lane && u.type !== 'hare' && u.hp > 0 && f.x - (u.col + .5) < .55 + (d.big - 1) * .3 && f.x > u.col + .1)
        .sort((a, b) => b.col - a.col)[0];
      if (blocker) {
        f.eating = 1;
        blocker.hp -= d.bite * dt; blocker.hit = .18;
        if (blocker.hp <= 0) { this.emit('eaten', { unit: blocker }); }
      } else {
        f.eating = 0;
        f.x -= d.speed * this.foeSpeed * dt;
      }
      // the pumice stone at the edge of the lane
      if (f.x < 0.15) {
        const m = this.mowers[f.lane];
        if (m.state === 'ready') { m.state = 'run'; m.x = -.4; this.mowersUsed++; this.emit('mower', { lane: f.lane }); }
        else if (m.state === 'spent' && f.x < -.25) { this.status = 'lost'; this.emit('lost', { foe: f }); }
      }
    }
    for (const m of this.mowers) {
      if (m.state !== 'run') continue;
      m.x += MOWER_SPEED * dt;
      for (const f of this.foes) if (f.hp > 0 && f.lane === m.lane && f.x < m.x + .5) { f.hp = 0; f.dying = this.t; f.rolled = true; this.killed++; this.emit('die', { foe: f }); }
      if (m.x > this.cols + 1) m.state = 'spent';
    }
    // clean up
    this.units = this.units.filter(u => u.hp > 0);
    this.foes = this.foes.filter(f => f.hp > 0 || this.t - (f.dying ?? 0) < .6);

    // win: everything spawned and none left alive
    if (!this.noSpawn && this.next >= this.sched.length && !this.foes.some(f => f.hp > 0)) { this.status = 'won'; this.emit('won'); }
  }

  hurt(f, dmg) {
    if (f.hp <= 0) return;
    f.hp -= dmg; f.hit = .12;
    if (f.hp <= 0) { f.dying = this.t; this.killed++; this.emit('die', { foe: f }); }
  }
  stars() { return this.mowersUsed === 0 ? 3 : this.mowersUsed <= 1 ? 2 : 1; }
  alive() { return this.foes.filter(f => f.hp > 0).length; }
}

// ---- a reasonable player, for the balance sim and the ?demo screenshot
export class Bot {
  constructor(g, o = {}) { this.g = g; this.skill = o.skill ?? 1; this.think = 0; this.R = rng(o.seed ?? 3); this.lag = o.lag ?? .5; this.clickT = 0; }
  tick(dt) {
    const g = this.g; if (g.status !== 'play') return;
    this.think -= dt; if (this.think > 0) return;
    this.think = this.lag * (.7 + this.R() * .6);
    // collect ink first (a good player is quick, a poor one forgets some)
    for (const b of g.blots) if (!b.taken && g.t - b.born > (1 - this.skill) * 4) { g.collect(b.id); }
    const has = k => g.cool.hasOwnProperty(k);
    const count = (t, l) => g.units.filter(u => u.type === t && (l === undefined || u.lane === l)).length;
    // economy: a few scribes in the back column
    const wantMonks = Math.min(g.lanes + 1, 2 + Math.floor(g.t / 40));
    if (has('monk') && count('monk') < wantMonks && g.ink >= 50) {
      for (let c = 0; c < 2; c++) for (let l = 0; l < g.lanes; l++) if (!g.canPlace('monk', l, c)) { g.place('monk', l, c); return; }
    }
    const threat = l => g.foes.filter(f => f.hp > 0 && f.lane === l && f.x < g.cols + .5);
    const lanesByThreat = [...Array(g.lanes).keys()].sort((a, b) => threat(b).length - threat(a).length);
    // a shooter in every lane that has foes, or soon will
    if (has('bow')) for (const l of lanesByThreat) {
      if (count('bow', l) >= (g.t > 80 ? 2 : 1)) continue;
      if (threat(l).length === 0 && g.t > 30 && count('bow') >= g.lanes) continue;
      for (const c of [2, 1, 3, 4, 0, 5]) if (!g.canPlace('bow', l, c)) { g.place('bow', l, c); return; }
    }
    // hare on a cluster
    if (has('hare') && g.ink >= 150 && !g.cool.hare) {
      let best = null;
      for (let l = 0; l < g.lanes; l++) for (let c = 2; c < g.cols - 1; c++) {
        let n = 0;
        for (const f of g.foes) if (f.hp > 0 && Math.abs(f.lane - l) <= 1 && Math.abs(f.x - (c + .5)) < 1.5) n += f.type === 'helmet' ? 2 : f.type === 'great' ? 4 : 1;
        if (n >= 3 && (!best || n > best.n) && !g.canPlace('hare', l, c)) best = { n, l, c };
      }
      if (best) { g.place('hare', best.l, best.c); return; }
    }
    // a knight in front of the shooters where foes press
    if (has('knight')) for (const l of lanesByThreat) {
      const th = threat(l); if (!th.length) continue;
      if (count('knight', l) >= 1 + (g.t > 100 ? 1 : 0)) continue;
      const frontShooter = Math.max(-1, ...g.units.filter(u => u.lane === l && u.type === 'bow').map(u => u.col));
      if (frontShooter < 0) continue;
      for (const c of [frontShooter + 2, frontShooter + 1, frontShooter + 3, 5, 4, 6]) if (c < g.cols - 1 && !g.canPlace('knight', l, c)) { g.place('knight', l, c); return; }
    }
    // spare ink: more shooters
    if (has('bow') && g.ink > 250) for (let l = 0; l < g.lanes; l++) for (const c of [3, 4, 1, 2, 0]) if (!g.canPlace('bow', l, c)) { g.place('bow', l, c); return; }
  }
}
