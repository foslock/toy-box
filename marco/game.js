// Marco: the rules. No three.js, no DOM, so a Node bot can play it too.
// Coordinates: x east, z south (so north is -z). Yaw 0 faces north; yaw grows turning left.

export const SPEED = 3.3;          // walking, m/s
export const VOICE = 52;           // how far Fen hears a shout, m
export const WHISTLE = 140;        // and the whistle
export const FOUND = 2.6;          // close enough to count
export const SEE = 11;             // Fen's own "I can see you" distance
export const SOUND_SPEED = 343;

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
function hash2(i, j, seed) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, z, seed) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j, seed), b = hash2(i + 1, j, seed), c = hash2(i, j + 1, seed), d = hash2(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, seed) {
  return vnoise(x / 42, z / 42, seed) + vnoise(x / 17, z / 17, seed + 7) * 0.45 + vnoise(x / 6, z / 6, seed + 13) * 0.12;
}
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** Yaw that faces from (x,z) toward (tx,tz). */
export const bearing = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
const COMPASS = ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'];
export const compassWord = (yaw) => COMPASS[((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8];

// ---------------------------------------------------------------- chapters
// River centre line for The Ford.
export const riverZ = (x) => -18 + 7 * Math.sin(x * 0.045) + 3 * Math.sin(x * 0.11 + 1.3);
export const RIVER_HALF = 3.6;
export const FORD_X = 52;

export const CHAPTERS = [
  {
    id: 'heather', roman: 'I', name: 'The Heather', time: 'mid-morning',
    blurb: 'You stopped to tie a bootlace. When you looked up, the fog had come down and Fen was gone.',
    seed: 11, radius: 72, hills: 5, player: [0, 0], yaw: 0, fen: [17, 31],
    fenMode: 'sit', tools: ['call'],
    fog: 0xd9dcd4, sky: 0xd9dcd4, density: 0.062,
  },
  {
    id: 'stones', roman: 'II', name: 'The Stones', time: 'noon, or near it',
    blurb: 'Fen went to touch the old stones for luck. The fog went with them.',
    seed: 23, radius: 110, hills: 4, player: [6, 52], yaw: 0, fen: [-12, -72],
    fenMode: 'circle', tools: ['call', 'whistle'], ring: { x: 0, z: -58, r: 22, n: 12 },
    tor: { x: -46, z: -22 },
    fog: 0xd3d6d2, sky: 0xd3d6d2, density: 0.06,
  },
  {
    id: 'farm', roman: 'III', name: 'The Farm', time: 'early afternoon',
    blurb: 'A ruined farm, and Fen has found a torch in it. They will not stay still.',
    seed: 37, radius: 100, hills: 3, player: [0, 46], yaw: 0, fen: [6, -42],
    fenMode: 'roam', tools: ['call', 'whistle'], farm: { x: 0, z: -34 },
    fog: 0xcfd0c8, sky: 0xcfd0c8, density: 0.066,
  },
  {
    id: 'ford', roman: 'IV', name: 'The Ford', time: 'late afternoon',
    blurb: 'A river cuts the valley in two, and Fen is on the wrong side of it.',
    seed: 41, radius: 100, hills: 3, player: [-8, 30], yaw: 0.5, fen: [-34, -66],
    fenMode: 'come', tools: ['call', 'whistle'], river: true,
    fog: 0xc9cec9, sky: 0xc9cec9, density: 0.058,
  },
  {
    id: 'ridge', roman: 'V', name: 'The Ridge', time: 'dusk',
    blurb: 'The last climb. The wind is up, the light is going, and you have two flares.',
    seed: 53, radius: 122, hills: 3, player: [0, 98], yaw: 0, fen: [6, -86],
    fenMode: 'drift', tools: ['call', 'whistle', 'flare'], ridge: true, wind: { x: 1, z: 0 },
    fog: 0xc6b2a4, sky: 0xc6b2a4, density: 0.052,
  },
];

// ---------------------------------------------------------------- terrain
export function makeHeight(ch) {
  const s = ch.seed, k = ch.hills;
  return (x, z) => {
    let h = k * (fbm(x, z, s) - 0.75);
    if (ch.ring) { const d = Math.hypot(x - ch.ring.x, z - ch.ring.z); h = h * smooth(10, 34, d) + (1 - smooth(10, 34, d)) * k * (fbm(ch.ring.x, ch.ring.z, s) - 0.75); }
    if (ch.tor) { const d = Math.hypot(x - ch.tor.x, z - ch.tor.z); h += 6 * Math.exp(-(d * d) / 140); }
    if (ch.farm) { const d = Math.hypot(x - ch.farm.x, z - ch.farm.z); h = h * smooth(20, 40, d) + (1 - smooth(20, 40, d)) * -0.4; }
    if (ch.river) {
      const dz = Math.abs(z - riverZ(x));
      h += 0.05 * dz;                                   // valley sides
      const ford = Math.abs(x - FORD_X);
      h -= (2.2 - 1.45 * (1 - smooth(1.6, 4.5, ford))) * (1 - smooth(RIVER_HALF - 0.6, RIVER_HALF + 3.5, dz));
    }
    if (ch.ridge) { h = 16 * Math.exp(-((x - 4 * Math.sin(z * 0.02)) ** 2) / 1300) + 0.6 * h - z * 0.03; }
    return h;
  };
}

// ---------------------------------------------------------------- the place
export function buildPlace(ch) {
  const r = rng(ch.seed * 977 + 5);
  const height = makeHeight(ch);
  const circles = [];      // {x,z,r,kind,h,...}
  const walls = [];        // {x1,z1,x2,z2,h}
  const reflectors = [];   // {x,z,k}  where echoes bounce from
  const keep = (x, z, clear) => {
    for (const p of [ch.player, ch.fen]) if (Math.hypot(x - p[0], z - p[1]) < clear) return false;
    return true;
  };
  // scattered boulders everywhere
  const nRocks = ch.ridge ? 70 : 55;
  for (let i = 0; i < nRocks; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * ch.radius;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, rad = 0.35 + r() ** 2 * 1.3;
    if (!keep(x, z, 4)) continue;
    if (ch.river && Math.abs(z - riverZ(x)) < RIVER_HALF + 2) continue;
    if (ch.farm && Math.hypot(x - ch.farm.x, z - ch.farm.z) < 26) continue;
    if (ch.ring && Math.hypot(x - ch.ring.x, z - ch.ring.z) < 30) continue;
    circles.push({ x, z, r: rad, kind: 'rock', h: rad * (0.7 + r() * 0.6), seed: (r() * 1e6) | 0 });
  }
  // a few bent thorn trees
  for (let i = 0; i < (ch.farm ? 9 : ch.river ? 14 : 5); i++) {
    const a = r() * Math.PI * 2, d = 10 + Math.sqrt(r()) * (ch.radius - 10);
    let x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (ch.river) z = riverZ(x) + (r() < 0.5 ? -1 : 1) * (RIVER_HALF + 2.5 + r() * 6);
    if (!keep(x, z, 5)) continue;
    if (ch.farm && Math.hypot(x - ch.farm.x, z - ch.farm.z) < 22) continue;
    circles.push({ x, z, r: 0.35, kind: 'tree', h: 3.5 + r() * 2.5, seed: (r() * 1e6) | 0 });
  }
  if (ch.ring) {
    const { x: cx, z: cz, r: rr, n } = ch.ring;
    for (let i = 0; i < n; i++) {
      if (i === 7) continue;                                     // the fallen one
      const a = (i / n) * Math.PI * 2 + 0.2;
      const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const s = { x, z, r: 0.75, kind: 'stone', h: 2.1 + r() * 1.6, seed: (r() * 1e6) | 0, rot: a };
      circles.push(s); reflectors.push({ x, z, k: 0.55 });
    }
    circles.push({ x: cx + Math.cos(7 / n * Math.PI * 2 + 0.2) * (rr - 1.5), z: cz + Math.sin(7 / n * Math.PI * 2 + 0.2) * (rr - 1.5), r: 0.9, kind: 'fallen', h: 0.8, seed: 9, rot: 1 });
    // a lone outlier stone, "the Hound"
    circles.push({ x: cx + 38, z: cz + 14, r: 0.8, kind: 'stone', h: 3.6, seed: 77, rot: 0.4 });
    reflectors.push({ x: cx + 38, z: cz + 14, k: 0.6 });
  }
  if (ch.tor) {
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * 7;
      circles.push({ x: ch.tor.x + Math.cos(a) * d, z: ch.tor.z + Math.sin(a) * d, r: 1.8 + r() * 1.6, kind: 'rock', h: 2.5 + r() * 2.5, seed: (r() * 1e6) | 0 });
    }
    reflectors.push({ x: ch.tor.x, z: ch.tor.z, k: 0.8 });
  }
  if (ch.farm) {
    const { x: fx, z: fz } = ch.farm;
    // Building outlines as runs of wall with door gaps: [x1,z1,x2,z2]
    const runs = [
      // farmhouse
      [-14, -12, -2, -12], [-14, -12, -14, -2], [-14, -2, -10, -2], [-6, -2, -2, -2], [-2, -12, -2, -8], [-2, -5, -2, -2],
      // barn
      [5, -16, 17, -16], [17, -16, 17, 0], [5, 0, 10, 0], [13.5, 0, 17, 0], [5, -16, 5, -9], [5, -5, 5, 0],
      // byre
      [-12, 6, 0, 6], [-12, 6, -12, 13], [0, 6, 0, 13], [-12, 13, -7, 13],
      // yard wall
      [-20, 18, -4, 18], [3, 18, 22, 18], [22, 18, 22, -6], [-20, 18, -20, 2], [-20, -6, -20, -20], [-20, -20, -6, -20], [0, -20, 22, -20], [22, -20, 22, -10],
    ];
    runs.forEach(([a, b, c, d], i) => {
      const yard = i >= 16;
      walls.push({ x1: fx + a, z1: fz + b, x2: fx + c, z2: fz + d, h: yard ? 1.1 : 2.2 + r() * 1.2 });
    });
    for (const w of walls) if (w.h > 1.5) reflectors.push({ x: (w.x1 + w.x2) / 2, z: (w.z1 + w.z2) / 2, k: 0.4 });
  }
  if (ch.river) {
    for (let i = -2; i <= 2; i++) {
      const z = riverZ(FORD_X) + i * 1.5;
      circles.push({ x: FORD_X + (i % 2) * 0.4, z, r: 0, kind: 'step', h: 0.25, seed: i + 3 });
    }
    // a footbridge post marks the ford on both banks
    for (const s of [-1, 1]) circles.push({ x: FORD_X + 1.6, z: riverZ(FORD_X) + s * (RIVER_HALF + 0.8), r: 0.2, kind: 'post', h: 1.3, seed: 4 });
  }
  if (ch.ridge) {
    circles.push({ x: ch.fen[0] - 3, z: ch.fen[1] - 4, r: 1.6, kind: 'cairn', h: 2.6, seed: 5 });
    for (let i = 0; i < 6; i++) circles.push({ x: -6 + r() * 12, z: 60 - i * 30, r: 0.15, kind: 'post', h: 1.2, seed: i });
  }
  for (const c of circles) c.y = height(c.x, c.z);
  // the river's surface: the bank's height at the centre line, less a little
  const waterY = (x) => height(x, riverZ(x)) + (2.2 - 1.45 * (1 - smooth(1.6, 4.5, Math.abs(x - FORD_X)))) - 0.65;
  return { ch, height, circles, walls, reflectors, waterY };
}

// ---------------------------------------------------------------- geometry helpers
function segDist(px, pz, w) {
  const dx = w.x2 - w.x1, dz = w.z2 - w.z1, L = dx * dx + dz * dz;
  const t = clamp(((px - w.x1) * dx + (pz - w.z1) * dz) / L, 0, 1);
  const qx = w.x1 + dx * t, qz = w.z1 + dz * t;
  return { d: Math.hypot(px - qx, pz - qz), qx, qz };
}
function segCross(ax, az, bx, bz, w) {
  const d1x = bx - ax, d1z = bz - az, d2x = w.x2 - w.x1, d2z = w.z2 - w.z1;
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((w.x1 - ax) * d2z - (w.z1 - az) * d2x) / den, u = ((w.x1 - ax) * d1z - (w.z1 - az) * d1x) / den;
  return t > 0 && t < 1 && u > 0 && u < 1;
}
export function wallsBetween(place, ax, az, bx, bz) {
  let n = 0;
  for (const w of place.walls) if (w.h > 1.5 && segCross(ax, az, bx, bz, w)) n++;
  return n;
}
export const riverDist = (place, x, z) => place.ch.river ? Math.abs(z - riverZ(x)) - RIVER_HALF : 1e9;

/** Move a body of radius rad from (x,z) by (dx,dz), sliding along things. */
export function moveBody(place, x, z, dx, dz, rad) {
  let nx = x + dx, nz = z + dz;
  for (let it = 0; it < 3; it++) {
    for (const c of place.circles) {
      if (c.r <= 0) continue;
      const ex = nx - c.x, ez = nz - c.z, d = Math.hypot(ex, ez), m = c.r + rad;
      if (d < m && d > 1e-6) { nx = c.x + ex / d * m; nz = c.z + ez / d * m; }
    }
    for (const w of place.walls) {
      const s = segDist(nx, nz, w), m = 0.3 + rad;
      if (s.d < m && s.d > 1e-6) { nx = s.qx + (nx - s.qx) / s.d * m; nz = s.qz + (nz - s.qz) / s.d * m; }
    }
  }
  if (place.ch.river && Math.abs(nx - FORD_X) > 2.2) {
    const was = z - riverZ(x), now = nz - riverZ(nx);
    if (Math.abs(now) < RIVER_HALF + rad) nz = riverZ(nx) + Math.sign(was || 1) * (RIVER_HALF + rad);
  }
  let bog = false;
  const R = place.ch.radius, d = Math.hypot(nx, nz);
  if (d > R) { nx *= R / d; nz *= R / d; bog = true; }
  return { x: nx, z: nz, bog };
}

// ---------------------------------------------------------------- Fen's lines
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
export const LINES = {
  first: {
    heather: ['Polo! Oh thank goodness. I sat down on a wet rock. Both trousers.', 'Polo! I\'m not lost, I\'m just sitting very still in an unknown place.'],
    stones: ['Polo! I touched every stone. My luck had better be enormous.', 'Polo! Is that our whistle? I thought it was a very confident bird.'],
    farm: ['Polo! I found a torch in the farmhouse! It works! Mostly!', 'Polo! There\'s a farm in here. Nobody\'s home. I checked. Politely.'],
    ford: ['Polo! There\'s a river. I can hear it laughing at me.', 'Polo! I\'m by water. Lots of it. Moving the wrong way.'],
    ridge: ['Polo! The wind keeps taking my words somewhere else. Did you get those?', 'Polo! Up here! I think! It\'s windy and I\'m holding a sandwich!'],
  },
  far: ['Polo! You sound miles off.', 'Polo! ...Was that you or a sheep?', 'Polo! Faint, but definitely you.', 'Polo! Keep coming, you sound tiny.'],
  mid: ['Polo!', 'Polo! Warmer!', 'Polo! I can hear your boots squelching.', 'Polo! You\'re getting louder. Good louder.'],
  near: ['Polo! You\'re close, I can hear you breathing.', 'Polo! Right here! Ish!', 'Polo! You\'re practically in my pocket.', 'Polo! Very warm. Toasty, even.'],
  muffled: ['(through stone) ...olo! There\'s a wall in the way, I think.', '(muffled) Polo! I\'m inside something!'],
  river: ['(the water swallows half of it) ...olo! I can barely hear you over the river!', '(over the rushing water) POLO! Come away from the water, I can\'t hear!'],
  wind: ['Polo! (the wind tugs it sideways)', 'Polo! Is the wind doing that to my voice? It\'s doing it to my hat.'],
  comeback: ['Polo! Stay there, I\'m coming to you!', 'Polo! Coming! Keep calling!', 'Polo! I\'ll come to you, hang on!'],
  wrongway: ['Polo! Coming! ...Was that you over there?', 'Polo! Hang on, you sound like you\'re everywhere at once.'],
  idle: ['Marco? ...Hang on, that\'s your line.', 'Hellooo? Anyone with a map and a sandwich?', 'I\'m going to stand here and be easy to find. Starting now.', 'If you can hear this, I\'m humming. Follow the humming.'],
  see: ['I can see a shape! A you-shaped shape!', 'Is that you? Wave if it\'s you. ...You waved! Or it\'s a gorse bush.'],
  nothing: ['No answer. Just the wind.', 'Nothing comes back but fog.', 'Silence. Too far for your voice, maybe.'],
  bog: ['Too boggy that way. Your boot nearly stayed behind.', 'The ground turns to soup. Not that way.'],
  flareSeen: ['I see it! A pink smudge in the sky! Coming to it!', 'Ooh, pretty! I mean: I see your flare! On my way!'],
  flareFar: ['Your flare goes up and sinks into the fog. Fen must be too far off to see it.'],
};
export const FOUND_TALK = {
  heather: [['Fen', 'There you are. You took ages. I\'ve aged.'], ['You', 'You were sitting on a rock fifty metres away.'], ['Fen', 'Thirty! And it was a very wet rock.']],
  stones: [['Fen', 'Did you hear the stones answering back? I said hello to one and it said hello twice.'], ['You', 'That was an echo.'], ['Fen', 'That\'s what an echo would say.']],
  farm: [['Fen', 'Look! Torch! I\'m keeping it. Finders keepers, farmers weepers.'], ['You', 'Why did you keep walking off?'], ['Fen', 'Every room had another room. I had to know.']],
  ford: [['Fen', 'You found the stepping stones! I walked up and down that bank like a heron.'], ['You', 'A heron would\'ve just stood still.'], ['Fen', 'A heron isn\'t afraid of wet socks.']],
  ridge: [['Fen', 'You came all this way on foot? In the fog? For me?'], ['You', 'You\'ve got the flask.'], ['Fen', '...Fair. Tea, then. And this time I hold the map.']],
};

// ---------------------------------------------------------------- game state
export function newGame(chIndex = 0, seed = 1) {
  const ch = CHAPTERS[chIndex];
  const place = buildPlace(ch);
  const g = {
    chIndex, ch, place, r: rng(seed * 7919 + chIndex * 31 + 1),
    t: 0, x: ch.player[0], z: ch.player[1], yaw: ch.yaw, pitch: 0,
    fen: { x: ch.fen[0], z: ch.fen[1], tx: ch.fen[0], tz: ch.fen[1], moving: false, speed: 0, wait: 6, torch: 0, seen: false, walk: 0, yaw: 0, sit: ch.fenMode === 'sit' },
    calls: 0, whistles: 0, replies: 0, flares: ch.tools.includes('flare') ? 2 : 0, flareT: -99, flareAt: null,
    cool: 0, pending: [], lastHeard: -99, lastIdle: 0, found: false, foundT: 0, firstDone: false,
    walked: 0, bogT: -99, hintAt: 95, compassHint: 0, said: new Set(),
  };
  return g;
}

function say(g, cat, key) {
  // Prefer lines not yet said this chapter.
  const arr = key ? LINES[cat][key] : LINES[cat];
  const fresh = arr.filter((l) => !g.said.has(l));
  const l = pick(g.r, fresh.length ? fresh : arr);
  g.said.add(l);
  return l;
}

/** Where a sound at (x,z) seems to come from, once wind has had its way. */
function windShift(g, x, z) {
  const w = g.ch.wind; if (!w) return [x, z];
  const d = Math.hypot(x - g.x, z - g.z);
  return [x + w.x * d * 0.32, z + w.z * d * 0.32];
}

/** You call (kind 'call' or 'whistle'). Schedules what comes back in g.pending. */
export function call(g, kind = 'call') {
  if (g.cool > 0 || g.found) return false;
  g.cool = 1.7;
  if (kind === 'whistle') g.whistles++; else g.calls++;
  const f = g.fen, P = g.place;
  const d = Math.hypot(f.x - g.x, f.z - g.z);
  let range = kind === 'whistle' ? WHISTLE : VOICE;
  const walls = wallsBetween(P, g.x, g.z, f.x, f.z);
  range *= Math.pow(0.62, Math.min(2, walls));
  const nearRiver = Math.min(riverDist(P, g.x, g.z), riverDist(P, f.x, f.z));
  if (P.ch.river && kind === 'call' && nearRiver < 9) range *= 0.4;
  if (g.ch.wind) range *= 1.15;
  const heard = d < range;
  // your own call echoes back to you off nearby reflectors, heard or not
  addEchoes(g, g.x, g.z, kind === 'whistle' ? 'whistle' : 'call', 0.4, 0.15);
  if (!heard) {
    g.pending.push({ t: g.t + 2.6, type: 'nothing', text: say(g, 'nothing') });
    return true;
  }
  g.lastHeard = g.t;
  const delay = 0.6 + g.r() * 0.5 + d / SOUND_SPEED;
  let text;
  let cat = 'mid';
  if (!g.firstDone) { text = say(g, 'first', g.ch.id); g.firstDone = true; }
  else if (walls) { text = say(g, 'muffled'); cat = 'muffled'; }
  else if (P.ch.river && Math.min(riverDist(P, g.x, g.z), riverDist(P, f.x, f.z)) < 9) { text = say(g, 'river'); cat = 'river'; }
  else if (g.ch.wind && g.r() < 0.35) text = say(g, 'wind');
  else text = say(g, d > 40 ? 'far' : d > 15 ? 'mid' : 'near');
  // Fen moves in response?
  const mode = g.ch.fenMode;
  if (mode === 'come' || (mode === 'drift' && g.r() < 0.6) || (mode === 'circle' && g.r() < 0.25) || (mode === 'roam' && g.r() < 0.3)) {
    // they head for where your voice seemed to be, which isn't always where you are
    let [hx, hz] = [g.x, g.z];
    const ech = P.reflectors.filter((rf) => Math.hypot(rf.x - f.x, rf.z - f.z) < 30);
    let wrong = false;
    if (ech.length && g.r() < 0.35) { const rf = pick(g.r, ech); hx = rf.x; hz = rf.z; wrong = true; }
    if (g.ch.wind) { hx -= g.ch.wind.x * d * 0.25; hz -= g.ch.wind.z * d * 0.25; }
    const go = Math.min(Math.hypot(hx - f.x, hz - f.z) - 2, mode === 'come' ? 40 : 18);
    if (go > 2) {
      const a = Math.atan2(hz - f.z, hx - f.x);
      f.tx = f.x + Math.cos(a) * go; f.tz = f.z + Math.sin(a) * go; f.moving = true; f.sit = false; f.wait = 0;
      f.speed = mode === 'come' ? 1.25 : 1.0;
      if (g.firstDone && d > 15 && cat === 'mid') text = say(g, wrong ? 'wrongway' : 'comeback');
    }
  }
  // Hints, more specific the longer you've been looking
  if (g.t > g.hintAt && d > 14) {
    const dir = compassWord(bearing(g.x, g.z, f.x, f.z));
    text += ` I reckon I'm ${dir} of you.`;
    g.compassHint = g.t > g.hintAt + 70 ? 1 : 0;
  }
  const [sx, sz] = windShift(g, f.x, f.z);
  const muffle = walls > 0 ? 1 : 0;
  const riverMask = P.ch.river ? clamp(1 - riverDist(P, g.x, g.z) / 14, 0, 1) : 0;
  const reply = { t: g.t + delay, type: 'reply', text, x: sx, z: sz, trueX: f.x, trueZ: f.z, d, muffle, mask: riverMask, whistle: kind === 'whistle', hint: g.compassHint };
  g.pending.push(reply);
  if (g.ch.farm && g.t > 0) f.torch = Math.max(f.torch, 0);
  if (g.ch.farm) g.pending.push({ t: reply.t, type: 'torch' });
  addEchoes(g, sx, sz, 'reply', 1, delay);
  g.replies++;
  return true;
}

function addEchoes(g, sx, sz, what, gain, t0) {
  const P = g.place;
  const near = P.reflectors
    .map((rf) => ({ rf, dl: Math.hypot(rf.x - g.x, rf.z - g.z) }))
    .filter((o) => o.dl < 46 && o.dl > 4)
    .sort((a, b) => b.rf.k / b.dl - a.rf.k / a.dl)
    .slice(0, what === 'reply' ? 2 : 1);
  for (const { rf, dl } of near) {
    const path = Math.hypot(sx - rf.x, sz - rf.z) + dl, direct = Math.hypot(sx - g.x, sz - g.z);
    const lag = 0.35 + (path - direct) / SOUND_SPEED * 6;           // exaggerated, so it reads
    g.pending.push({ t: g.t + t0 + lag, type: 'echo', what, text: what === 'reply' ? pick(g.r, ['...olo...', '...polo...', '...lo...']) : what === 'whistle' ? '...wheet...' : '...arco...', x: rf.x, z: rf.z, gain: gain * rf.k * clamp(1.2 - dl / 50, 0.2, 1), d: dl });
  }
}

export function fireFlare(g) {
  if (g.flares <= 0 || g.found) return false;
  g.flares--; g.flareT = g.t; g.flareAt = { x: g.x, z: g.z };
  const f = g.fen, d = Math.hypot(f.x - g.x, f.z - g.z);
  if (d < 110) {
    g.pending.push({ t: g.t + 2.2, type: 'reply', text: say(g, 'flareSeen'), x: f.x, z: f.z, trueX: f.x, trueZ: f.z, d, muffle: 0, mask: 0 });
    f.tx = g.x; f.tz = g.z; f.moving = true; f.sit = false; f.speed = 1.5; f.wait = 0; f.chase = 30;
  } else {
    g.pending.push({ t: g.t + 3.5, type: 'nothing', text: LINES.flareFar[0] });
  }
  return true;
}

/** Advance the world. input: {fwd, side, turn} each -1..1. Returns events that came due. */
export function step(g, dt, input = {}) {
  g.t += dt; g.cool = Math.max(0, g.cool - dt);
  const out = [];
  if (!g.found) {
    g.yaw = wrap(g.yaw + (input.turn || 0) * dt * 2.2);
    const fwd = clamp(input.fwd || 0, -1, 1), side = clamp(input.side || 0, -1, 1);
    const m = Math.hypot(fwd, side);
    if (m > 0.05) {
      const k = Math.min(1, m) / m * SPEED * dt;
      const sy = Math.sin(g.yaw), cy = Math.cos(g.yaw);
      const dx = (-sy * fwd + cy * side) * k, dz = (-cy * fwd - sy * side) * k;
      const r = moveBody(g.place, g.x, g.z, dx, dz, 0.35);
      g.walked += Math.hypot(r.x - g.x, r.z - g.z);
      g.x = r.x; g.z = r.z;
      if (r.bog && g.t - g.bogT > 8) { g.bogT = g.t; out.push({ type: 'note', text: pick(g.r, LINES.bog) }); }
    }
  }
  // Fen
  const f = g.fen;
  const d = Math.hypot(f.x - g.x, f.z - g.z);
  if (!g.found) {
    if (f.chase > 0 && g.flareAt) { f.chase -= dt; f.tx = g.flareAt.x; f.tz = g.flareAt.z; f.moving = true; }
    if (f.moving) {
      const ex = f.tx - f.x, ez = f.tz - f.z, L = Math.hypot(ex, ez);
      if (L < 0.4) { f.moving = false; f.wait = 4 + g.r() * 8; }
      else {
        const k = Math.min(L, f.speed * dt);
        const r = moveBody(g.place, f.x, f.z, ex / L * k, ez / L * k, 0.35);
        const moved = Math.hypot(r.x - f.x, r.z - f.z);
        f.walk += moved; f.yaw = Math.atan2(-ex, -ez);
        if (moved < k * 0.2) { f.stuck = (f.stuck || 0) + dt; if (f.stuck > 1.5) { f.moving = false; f.wait = 2; f.stuck = 0; } }
        else f.stuck = 0;
        f.x = r.x; f.z = r.z;
      }
    } else if (!f.sit) {
      f.wait -= dt;
      if (f.wait <= 0) wander(g);
    }
    if (d < SEE && !f.seen && !wallsBetween(g.place, g.x, g.z, f.x, f.z)) { f.seen = true; out.push({ type: 'reply', text: say(g, 'see'), x: f.x, z: f.z, trueX: f.x, trueZ: f.z, d, muffle: 0, mask: 0, quiet: true }); f.sit = false; f.chase = 0; }
    if (f.seen && d < SEE + 6) {
      // they come the last few steps to meet you
      if (d > FOUND * 0.8) { f.tx = g.x; f.tz = g.z; f.moving = true; f.speed = 1.1; f.wait = 0; }
      else { f.moving = false; f.yaw = bearing(f.x, f.z, g.x, g.z); }
    }
    if (d < FOUND) { g.found = true; g.foundT = g.t; out.push({ type: 'found' }); g.pending.length = 0; }
    // Fen calls out on their own now and then
    if (!g.found && g.t - g.lastHeard > 26 && g.t - g.lastIdle > 34 && d < 70 && g.t > 20) {
      g.lastIdle = g.t;
      const [sx, sz] = windShift(g, f.x, f.z);
      out.push({ type: 'reply', text: say(g, 'idle'), x: sx, z: sz, trueX: f.x, trueZ: f.z, d, muffle: wallsBetween(g.place, g.x, g.z, f.x, f.z) ? 1 : 0, mask: 0, idle: true });
    }
  }
  for (let i = g.pending.length - 1; i >= 0; i--) if (g.pending[i].t <= g.t) out.push(g.pending.splice(i, 1)[0]);
  out.sort((a, b) => (a.t || 0) - (b.t || 0));
  return out;
}

function wander(g) {
  const f = g.fen, ch = g.ch, r = g.r;
  let cx = ch.fen[0], cz = ch.fen[1], rad = 10;
  if (ch.fenMode === 'circle') { cx = ch.ring.x; cz = ch.ring.z; rad = 30; }
  if (ch.fenMode === 'roam') { cx = ch.farm.x; cz = ch.farm.z; rad = 26; }
  if (ch.fenMode === 'come') { cx = f.x; cz = f.z; rad = 6; }
  if (ch.fenMode === 'drift') { cx = f.x; cz = f.z; rad = 14; }
  const a = r() * Math.PI * 2, dd = Math.sqrt(r()) * rad;
  f.tx = cx + Math.cos(a) * dd; f.tz = cz + Math.sin(a) * dd;
  f.moving = true; f.speed = ch.fenMode === 'roam' ? 1.0 : 0.6;
}
