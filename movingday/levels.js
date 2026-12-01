// Moving Day — the five spaces and the new place. Data plus small rule hooks; no DOM.

export const KINDS = {
  shoebox:  { size: [0.34, 0.13, 0.21], name: 'Shoebox', density: 120 },
  wardrobe: { size: [1.2, 2.0, 0.62], name: 'Wardrobe', density: 260 },
  lamp:     { size: [0.36, 1.55, 0.36], name: 'Floor lamp', density: 90 },
  fridge:   { size: [0.74, 1.8, 0.7], name: 'Fridge', density: 300 },
  kettle:   { size: [0.22, 0.25, 0.16], name: 'Kettle', density: 220 },
  toaster:  { size: [0.3, 0.2, 0.18], name: 'Toaster', density: 300 },
  cereal:   { size: [0.2, 0.3, 0.07], name: 'Cereal box', density: 80 },
  stool:    { size: [0.38, 0.5, 0.38], name: 'Stool', density: 110 },
  door:     { size: [0.84, 0.05, 2.0], name: 'Bathroom door', density: 420 },
  piano:    { size: [1.5, 1.3, 0.62], name: 'Piano', density: 520 },
  records:  { size: [0.36, 0.3, 0.36], name: 'Records', density: 420 },
  carrier:  { size: [0.48, 0.34, 0.32], name: 'Cat carrier', density: 110 },
  fig:      { size: [0.46, 1.3, 0.46], name: 'Fig tree', density: 240 },
  brick:    { size: [0.22, 0.075, 0.105], name: 'Brick', density: 1900 },
  parcel:   { size: [0.4, 0.26, 0.3], name: 'Parcel', density: 200 },
  couch:    { size: [2.0, 0.85, 0.9], name: 'Sofa', density: 160 },
  books:    { size: [0.46, 0.4, 0.46], name: 'Box of books', density: 650 },
  van:      { size: [0.3, 0.32, 0.6], name: 'Van', density: 250, smin: 0.5, smax: 10, parts: [
    { min: [-0.15, -0.16, -0.3], max: [0.15, -0.11, 0.3] },     // chassis
    { min: [-0.15, -0.11, -0.3], max: [0.15, 0.12, -0.12] },    // cab
    { min: [-0.15, -0.11, -0.12], max: [-0.135, 0.16, 0.3] },   // left side
    { min: [0.135, -0.11, -0.12], max: [0.15, 0.16, 0.3] },     // right side
    { min: [-0.15, 0.145, -0.12], max: [0.15, 0.16, 0.3] },     // roof
  ] },
};
export const VAN_HOLD = { min: [-0.135, -0.11, -0.12], max: [0.135, 0.145, 0.3] };

const B = (x0, y0, z0, x1, y1, z1, m, extra) => ({ min: [x0, y0, z0], max: [x1, y1, z1], m, ...extra });
const T = 0.2;

function segs(a, b, holes, h, mk) {
  const out = []; let cur = a;
  for (const [h0, h1, y0, y1] of [...holes].sort((p, q) => p[0] - q[0])) {
    if (h0 > cur) out.push(mk(cur, h0, 0, h));
    if (y0 > 0) out.push(mk(h0, h1, 0, y0));
    if (y1 < h) out.push(mk(h0, h1, y1, h));
    cur = h1;
  }
  if (cur < b) out.push(mk(cur, b, 0, h));
  return out;
}

// a box room: floor, ceiling, four walls (holes are [from, to, y0, y1] along the wall)
function room({ x0, x1, z0, z1, h, y = 0, floor = 'wood', wall = 'plaster', ceil = 'ceil', holes = {}, noCeil }) {
  const s = [];
  s.push(B(x0 - T, y - 0.3, z0 - T, x1 + T, y, z1 + T, floor));
  if (!noCeil) s.push(B(x0 - T, y + h, z0 - T, x1 + T, y + h + 0.2, z1 + T, ceil));
  s.push(...segs(x0 - T, x1 + T, holes.n || [], h, (a, b, c, d) => B(a, y + c, z0 - T, b, y + d, z0, wall)));
  s.push(...segs(x0 - T, x1 + T, holes.s || [], h, (a, b, c, d) => B(a, y + c, z1, b, y + d, z1 + T, wall)));
  s.push(...segs(z0, z1, holes.w || [], h, (a, b, c, d) => B(x0 - T, y + c, a, x0, y + d, b, wall)));
  s.push(...segs(z0, z1, holes.e || [], h, (a, b, c, d) => B(x1, y + c, a, x1 + T, y + d, b, wall)));
  return s;
}

// an open cardboard box to pack things into; interior is w×d, walls 4 cm
function packBox(cx, y, cz, w = 0.8, d = 0.8, h = 0.42) {
  const t = 0.04, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const tag = { box: true };
  return {
    statics: [
      B(x0 - t, y, z0 - t, x1 + t, y + 0.03, z1 + t, 'kraft', tag),
      B(x0 - t, y, z0 - t, x0, y + h, z1 + t, 'kraft', tag),
      B(x1, y, z0 - t, x1 + t, y + h, z1 + t, 'kraft', tag),
      B(x0, y, z0 - t, x1, y + h, z0, 'kraft', tag),
      B(x0, y, z1, x1, y + h, z1 + t, 'kraft', tag),
    ],
    interior: { min: [x0, y + 0.03, z0], max: [x1, y + h, z1] },
  };
}

function it(kind, at, extra = {}) { return { kind, at, ...KINDS[kind], ...extra }; }

function standardRules(box, extra) {
  return (w, dt) => {
    w.packInto(box.interior);
    const more = extra ? extra(w, dt) : true;
    const ok = w.allPacked() && more;
    w.setDoor('exit', ok);
  };
}

// ------------------------------------------------------------------ 1 · bedroom
function bedroom() {
  const box = packBox(-0.6, 0, -3.15);
  const statics = [
    ...room({ x0: -3, x1: 3, z0: -4, z1: 3, h: 2.7, holes: { n: [[1.3, 2.5, 0, 2.15]], e: [[-1.6, 0.4, 0.9, 2.1]] } }),
    // corridor past the door
    B(1.1, -0.3, -6.6, 2.7, 0, -4.2, 'wood'), B(1.1, 0, -6.6, 1.3, 2.15, -4.2, 'plaster'), B(2.5, 0, -6.6, 2.7, 2.15, -4.2, 'plaster'),
    B(1.1, 2.15, -6.6, 2.7, 2.4, -4.2, 'ceil'), B(1.1, 0, -6.8, 2.7, 2.4, -6.6, 'plaster'),
    B(1.3, 0, -4.12, 2.5, 2.15, -4.06, 'door', { door: 'exit' }),
    B(3.0, 0.9, -1.6, 3.06, 2.1, 0.4, 'glass', { seeThrough: true, glass: true }),
    // bare mattress and headboard
    B(-3, 0, -1.1, -1.3, 0.5, 1.2, 'mattress'), B(-3, 0, -1.1, -2.88, 1.05, 1.2, 'wood'),
    ...box.statics,
  ];
  return {
    id: 'bedroom', n: 1, title: 'The Bedroom', killY: -6,
    statics, box: box.interior,
    items: [
      it('shoebox', [-2.1, 0.5, 0.1], { sticker: true }),
      it('wardrobe', [1.9, 0, -3.5], { sticker: true }),
      it('lamp', [2.45, 0, 2.3]),
    ],
    start: { p: [0, 0, 2.1], yaw: 0 },
    exit: { min: [1.3, -1, -6.6], max: [2.5, 3, -5.3] },
    rules: standardRules(box),
    light: { sun: [8, 6, -1], window: 'e' },
    note: 'The wardrobe is in front of the door.',
    hints: ['Pick the wardrobe up from across the room, then look down at the floor right in front of you before you let go.',
      'Anything with a red TO VAN sticker goes in the open box. It has to fit inside it.'],
  };
}

// ------------------------------------------------------------------ 2 · kitchen
function kitchen() {
  const box = packBox(1.0, 0, -3.4);
  const statics = [
    ...room({ x0: -3, x1: 3, z0: -6, z1: 3, h: 3.4, floor: 'tile', wall: 'paint2', holes: { n: [[-0.7, 0.7, 1.4, 3.3]], e: [[-0.5, 1.5, 1.2, 2.4]] } }),
    // back passage, up where the steps used to be
    B(-0.9, 1.1, -8.7, 0.9, 1.4, -6.2, 'wood'), B(-0.9, 1.4, -8.7, -0.7, 3.3, -6.2, 'paint2'), B(0.7, 1.4, -8.7, 0.9, 3.3, -6.2, 'paint2'),
    B(-0.9, 3.3, -8.7, 0.9, 3.5, -6.2, 'ceil'), B(-0.9, 1.1, -8.9, 0.9, 3.5, -8.7, 'paint2'),
    B(-0.7, 1.4, -6.12, 0.7, 3.3, -6.06, 'door', { door: 'exit' }),
    B(3.0, 1.2, -0.5, 3.06, 2.4, 1.5, 'glass', { seeThrough: true, glass: true }),
    // counters and a table
    B(-3, 0, -3.6, -2.38, 0.92, 2.2, 'counter'), B(2.38, 0, -0.9, 3, 0.92, 2.6, 'counter'),
    B(-0.65, 0, -0.45, 0.65, 0.76, 0.45, 'table'),
    ...box.statics,
  ];
  return {
    id: 'kitchen', n: 2, title: 'The Kitchen', killY: -6,
    statics, box: box.interior,
    items: [
      it('fridge', [2.2, 0, -5.5], { sticker: true }),
      it('kettle', [-2.68, 0.92, -1.2], { sticker: true }),
      it('toaster', [-2.68, 0.92, 0.5], { sticker: true }),
      it('cereal', [0.2, 0.76, 0.05]),
      it('stool', [-1.2, 0, 1.7]),
      it('stool', [1.4, 0, 1.9]),
    ],
    start: { p: [0, 0, 2.2], yaw: 0 },
    exit: { min: [-0.7, 0.9, -8.7], max: [0.7, 4, -7.4] },
    rules: standardRules(box),
    light: { sun: [9, 7, 2], window: 'e' },
    note: 'The back steps have gone. You will have to make some.',
    hints: ['Hold the cereal box and look at the wall under the back door. Let go and it lands there, big.',
      'You can jump about two thirds of a metre. A stool, then something a bit taller, then the doorway.'],
  };
}

// ------------------------------------------------------------------ 3 · stairwell
function stairwell() {
  const box = packBox(1.15, -1.5, -8.6);
  const statics = [
    B(-2, -12, -1, 2, 0, 3, 'boards'),                 // near landing (solid down to the bottom)
    B(-2, -12, -10, 2, -1.5, -4.5, 'boards'),          // far landing, a floor lower
    B(-2, -12.3, -4.5, 2, -12, -1, 'dark'),
    B(-2.2, -12.3, -10.2, -2, 7, 3.2, 'stair'), B(2, -12.3, -10.2, 2.2, 7, 3.2, 'stair'),
    B(-2.2, -12.3, 3, 2.2, 7, 3.2, 'stair'),
    B(-2.2, -12.3, -10.2, -0.6, 7, -10, 'stair'), B(0.6, -12.3, -10.2, 2.2, 7, -10, 'stair'),
    B(-0.6, 0.65, -10.2, 0.6, 7, -10, 'stair'), B(-0.6, -12.3, -10.2, 0.6, -1.5, -10, 'stair'),
    B(-2.2, 7, -10.2, 2.2, 7.2, 3.2, 'ceil', { skylight: true }),
    // passage out
    B(-0.8, -1.8, -12.8, 0.8, -1.5, -10.2, 'boards'), B(-0.8, -1.5, -12.8, -0.6, 0.65, -10.2, 'stair'), B(0.6, -1.5, -12.8, 0.8, 0.65, -10.2, 'stair'),
    B(-0.8, 0.65, -12.8, 0.8, 0.9, -10.2, 'ceil'), B(-0.8, -1.8, -13, 0.8, 0.9, -12.8, 'stair'),
    B(-0.6, -1.5, -10.12, 0.6, 0.65, -10.06, 'door', { door: 'exit' }),
    ...box.statics,
  ];
  return {
    id: 'stairwell', n: 3, title: 'The Stairwell', killY: -7,
    statics, box: box.interior,
    items: [
      it('door', [0.5, 0, 1.1]),
      it('piano', [-1.1, 0, 2.3], { sticker: true }),
      it('records', [1.5, 0, 2.55], { sticker: true }),
    ],
    start: { p: [0, 0, 2.0], yaw: 0 },
    exit: { min: [-0.6, -2.5, -12.8], max: [0.6, 1, -11.5] },
    rules: standardRules(box),
    light: { sun: [3, 14, 6], window: 'top' },
    note: 'The stairs went with the last tenants. The box is on the next landing down.',
    hints: ['A door lying flat makes a good bridge. Pick it up and look across at the far landing before you let go.',
      'The piano can go across first: hold it, look at the far landing, let go. Shrink it once you are over there.'],
  };
}

// ------------------------------------------------------------------ 4 · lobby
function lobby() {
  const box = packBox(-2.6, 0, -7.4);
  const plate = { min: [-1.1, 0, -8.7], max: [1.1, 0.12, -6.9] };
  const statics = [
    ...room({ x0: -4, x1: 4, z0: -9, z1: 3, h: 4, floor: 'checker', wall: 'paint4', holes: { n: [[-1.2, 1.2, 0, 2.8]] } }),
    // porch
    B(-1.4, -0.3, -11.8, 1.4, 0, -9.2, 'stone'), B(-1.4, 0, -11.8, -1.2, 2.8, -9.2, 'paint4'), B(1.2, 0, -11.8, 1.4, 2.8, -9.2, 'paint4'),
    B(-1.4, 2.8, -11.8, 1.4, 3.0, -9.2, 'ceil'), B(-1.4, -0.3, -12, 1.4, 3, -11.8, 'glass', { seeThrough: true, glass: true, bright: true }),
    B(-1.2, 0, -9.12, 1.2, 2.8, -9.06, 'door', { door: 'exit', double: true }),
    B(plate.min[0], 0, plate.min[2], plate.max[0], plate.max[1], plate.max[2], 'scale', { plate: true }),
    // the porter's cupboard, with a hatch
    B(-2.7, 0, -3.1, -2.5, 4, -2.15, 'paint4'), B(-2.7, 0, -1.65, -2.5, 4, -0.7, 'paint4'),
    B(-2.7, 0, -2.15, -2.5, 1.0, -1.65, 'paint4'), B(-2.7, 1.55, -2.15, -2.5, 4, -1.65, 'paint4'),
    B(-4, 0, -3.1, -2.7, 4, -2.9, 'paint4'), B(-4, 0, -0.9, -2.7, 4, -0.7, 'paint4'),
    B(-4, 0, -2.9, -3.2, 0.95, -0.9, 'wood'),
    ...box.statics,
  ];
  const NEED = 250;
  return {
    id: 'lobby', n: 4, title: 'The Lobby', killY: -6,
    statics, box: box.interior, plate, need: NEED,
    items: [
      it('carrier', [-3.6, 0.95, -1.9], { sticker: true }),
      it('fig', [3.2, 0, -0.8], { sticker: true }),
      it('brick', [2.4, 0, -8.2]),
      it('parcel', [3.3, 0, 2.2]),
    ],
    start: { p: [0, 0, 1.8], yaw: 0 },
    exit: { min: [-1.2, -1, -11.8], max: [1.2, 3, -10.4] },
    rules: standardRules(box, (w) => { w.state.kg = w.massOn(plate); return w.state.kg >= NEED; }),
    light: { sun: [-4, 10, -14], window: 'door' },
    note: 'The front door only stays open with 250 kg on the old luggage scale.',
    hints: ['The cat carrier is behind the porter\'s hatch. You can reach through it.',
      'The brick is small, but a brick the size of an armchair is heavy. Look at the front door while you hold it.'],
  };
}

// ------------------------------------------------------------------ 5 · street
function street() {
  const statics = [
    B(-30, -0.3, -64, 30, 0, 14, 'asphalt'),
    B(-12, 0, -64, -7, 14, 14, 'terrace'), B(7, 0, -64, 12, 14, 14, 'terrace'),
    B(-12, 0, -66, 12, 14, -61, 'terrace2'), B(-12, 0, 12, 12, 14, 14, 'house'),
    B(-7, 0, -61, -4.6, 0.14, 12, 'pave'), B(4.6, 0, -61, 7, 0.14, 12, 'pave'),
    B(-2.4, 0, 6.9, -0.9, 0.55, 7.7, 'brick'),         // the garden wall the van is parked on
  ];
  return {
    id: 'street', n: 5, title: 'The Street', killY: -6, outdoor: true,
    statics,
    items: [
      it('van', [-1.6, 0.55, 7.3]),
      it('couch', [2.4, 0.14, 4.6], { sticker: true }),
      it('lamp', [3.8, 0.14, 6.6], { sticker: true }),
      it('books', [1.2, 0, 8.6], { sticker: true }),
    ],
    start: { p: [0, 0, 10.4], yaw: 0 },
    rules: (w) => {
      const van = w.byId.van0 || w.items.find((x) => x.kind === 'van');
      const ok = van.state === 'rest';
      const s = van.s, p = van.pos;
      const min = VAN_HOLD.min.map((v, i) => p[i] + v * s), max = VAN_HOLD.max.map((v, i) => p[i] + v * s);
      w.state.hold = { min, max };
      let all = true;
      for (const x of w.items) {
        if (!x.sticker) continue;
        x.inVan = ok && x.state === 'rest' && w.inside(x, min, max, 0.05);
        if (!x.inVan) all = false;
      }
      const P = w.player.p;
      w.state.inVan = ok && P[0] > min[0] && P[0] < max[0] && P[2] > min[2] && P[2] < max[2] && P[1] > min[1] - 0.2 && P[1] < max[1];
      w.state.tooSmall = ok && (max[1] - min[1]) < 1.7;
      if (all && w.state.inVan && !w.done) { w.done = true; w.events.push({ t: 'exit', van: true }); }
    },
    light: { sun: [-14, 9, -20], window: 'out' },
    note: 'The van came. It is a bit small.',
    hints: ['Pick up the little van and look down the street at the road a fair way off. Let go.',
      'Get the sofa, the lamp and the books into the back of the van, then climb in after them.'],
  };
}

// ------------------------------------------------------------------ 6 · the new place
export const HOME_KINDS = ['shoebox', 'wardrobe', 'fridge', 'kettle', 'toaster', 'piano', 'records', 'carrier', 'fig', 'couch', 'lamp', 'books'];
function home() {
  const statics = [
    ...room({ x0: -3.5, x1: 3.5, z0: -3.5, z1: 3.5, h: 3.2, floor: 'boards', wall: 'paint5', noCeil: true, holes: { n: [[-1.2, 1.2, 0.9, 2.6]] } }),
    B(-1.2, 0.9, -3.62, 1.2, 2.6, -3.56, 'glass', { seeThrough: true, glass: true, bright: true }),
  ];
  const spots = [[-2.2, -2.2], [0, -2.2], [2.2, -2.2], [-2.6, 0], [2.6, 0], [-2.2, 2.4], [2.2, 2.4], [0, -0.6], [-1.3, 1.2], [1.3, 1.2], [-1.4, -1.1], [1.4, -1.1]];
  const order = ['couch', 'wardrobe', 'fridge', 'piano', 'fig', 'lamp', 'books', 'carrier', 'records', 'toaster', 'kettle', 'shoebox'];
  const items = order.map((k, i) => it(k, [spots[i][0], 5 + i * 2.2, spots[i][1]], { s: k === 'couch' ? 0.8 : k === 'piano' ? 0.75 : 1 }));
  return {
    id: 'home', n: 6, title: 'The New Place', killY: -6, roofless: true,
    statics, items,
    start: { p: [0, 0, 1.2], yaw: 0, pitch: 0.25 },
    light: { sun: [6, 10, -10], window: 'n' },
    note: '',
    hints: [],
  };
}

export const LEVELS = [bedroom, kitchen, stairwell, lobby, street, home];
export function makeLevel(i) { return LEVELS[i](); }
