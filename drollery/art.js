// Drollery: everything is drawn as if by a monk with a limited palette: vellum, iron-gall ink, lapis, vermilion,
// verdigris, rose madder and gold leaf. Sprites are drawn facing the way they move, in cell-width units from their feet.

export const C = {
  vellum: '#ecdcae', vellum2: '#e0c98f', vellum3: '#cdb272', ink: '#2a1d14', ink2: '#5a4430',
  lapis: '#274a8f', lapis2: '#1b3770', verm: '#c8321f', verm2: '#8e2214', green: '#3d7a5a', green2: '#2b5a42',
  rose: '#c9627a', gold: '#d9a933', gold2: '#f3d26b', gold3: '#9c7016', brown: '#7a5230', cream: '#f7ecca',
  iron: '#9aa0a8', iron2: '#6c727c', olive: '#b4a649', olive2: '#8a7d30',
};

export function toRoman(n) {
  n = Math.max(0, Math.round(n)); if (!n) return 'nil';
  const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s;
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const lines = (c, w = .05) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = w; c.strokeStyle = C.ink; };
const fs = (c, fill) => { c.fillStyle = fill; c.fill(); c.stroke(); };

// ---------------------------------------------------------------- the page
export function bakePage(W, H, dpr) {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const R = mulberry(41);
  c.fillStyle = C.vellum; c.fillRect(0, 0, W, H);
  // uneven vellum: soft patches
  for (let i = 0; i < 46; i++) {
    const x = R() * W, y = R() * H, r = 60 + R() * 200;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const dark = R() < .55;
    g.addColorStop(0, dark ? 'rgba(170,128,60,.10)' : 'rgba(255,248,214,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // pores and specks
  for (let i = 0; i < W * H / 260; i++) {
    c.fillStyle = `rgba(90,60,20,${.05 + R() * .09})`; const s = .5 + R() * 1.1;
    c.fillRect(R() * W, R() * H, s, s);
  }
  // edge darkening
  const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .8);
  v.addColorStop(0, 'rgba(120,80,30,0)'); v.addColorStop(1, 'rgba(100,60,20,.38)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
  // pricking holes down the left (where the ruling was pricked)
  c.fillStyle = 'rgba(60,40,20,.5)';
  for (let y = 14; y < H; y += 22) { c.beginPath(); c.arc(5, y, 1, 0, 7); c.fill(); }

  // the border: a lapis band with gold dots and a vermilion edge line, corners with roundels
  const b = 9;
  c.fillStyle = C.lapis; c.fillRect(0, 0, W, b); c.fillRect(0, H - b, W, b); c.fillRect(0, 0, b, H); c.fillRect(W - b, 0, b, H);
  c.strokeStyle = C.gold; c.lineWidth = 1.6; c.strokeRect(b, b, W - b * 2, H - b * 2);
  c.strokeStyle = C.verm; c.lineWidth = 1.2; c.strokeRect(b + 3, b + 3, W - b * 2 - 6, H - b * 2 - 6);
  c.fillStyle = C.gold2;
  for (let x = 14; x < W - 10; x += 16) { for (const y of [b / 2, H - b / 2]) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); } }
  for (let y = 14; y < H - 10; y += 16) { for (const x of [b / 2, W - b / 2]) { c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); } }
  for (const [x, y] of [[b + 4, b + 4], [W - b - 4, b + 4], [b + 4, H - b - 4], [W - b - 4, H - b - 4]]) {
    c.fillStyle = C.verm; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
    c.strokeStyle = C.gold; c.lineWidth = 1.6; c.stroke();
    c.fillStyle = C.gold2; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill();
  }
  return cv;
}

// the lines of the page: ruled lanes and a faint gothic line of text on each
const LATIN = ['In principio erat verbum, et verbum erat apud deum, et deus erat verbum. Hoc erat in principio apud deum. ',
  'Omnia per ipsum facta sunt, et sine ipso factum est nihil quod factum est. In ipso vita erat, et vita erat lux hominum. ',
  'Et lux in tenebris lucet, et tenebrae eam non comprehenderunt. Fuit homo missus a deo, cui nomen erat Iohannes. ',
  'Hic venit in testimonium, ut testimonium perhiberet de lumine, ut omnes crederent per illum. Non erat ille lux. ',
  'Erat lux vera, quae illuminat omnem hominem venientem in mundum. In mundo erat, et mundus per ipsum factus est. '];
export function bakeBoard(L) {
  const { W, H, dpr } = L;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const bw = L.cw * 8, top = L.y0, lane = L.ch;
  for (let l = 0; l < L.lanes; l++) {
    const y = top + l * lane;
    if (l % 2 === 0) { c.fillStyle = 'rgba(170,125,50,.09)'; c.fillRect(L.x0, y, bw, lane); }
    // the text of the line, in a gothic hand, faint
    c.save(); c.beginPath(); c.rect(L.x0, y, bw, lane); c.clip();
    c.fillStyle = 'rgba(42,29,20,.2)'; c.font = `${Math.round(lane * .34)}px "UnifrakturCook", "IM Fell English", serif`; c.textBaseline = 'alphabetic';
    c.fillText(LATIN[l % LATIN.length].repeat(3), L.x0 + 4 - l * 13, y + lane * .66);
    c.restore();
    // ruling
    c.strokeStyle = 'rgba(160,60,40,.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(L.x0 - L.stripW, y + lane); c.lineTo(L.x0 + bw, y + lane); c.stroke();
    if (l === 0) { c.beginPath(); c.moveTo(L.x0 - L.stripW, y); c.lineTo(L.x0 + bw, y); c.stroke(); }
  }
  // the vertical rules, pale
  c.strokeStyle = 'rgba(160,60,40,.3)';
  for (const x of [L.x0 - L.stripW, L.x0, L.x0 + bw]) { c.beginPath(); c.moveTo(x, top); c.lineTo(x, top + L.lanes * lane); c.stroke(); }
  // the margin strip: lapis tiles with gold lozenges
  for (let l = 0; l < L.lanes; l++) {
    const y = top + l * lane, x = L.x0 - L.stripW;
    c.fillStyle = C.lapis; c.fillRect(x, y, L.stripW, lane);
    c.strokeStyle = C.gold; c.lineWidth = 1.4; c.strokeRect(x + 2.5, y + 2.5, L.stripW - 5, lane - 5);
    c.fillStyle = 'rgba(243,210,107,.55)';
    for (let k = 0; k < 3; k++) { const cx = x + L.stripW / 2, cy = y + lane * (.2 + k * .3); c.beginPath(); c.moveTo(cx, cy - 4); c.lineTo(cx + 3, cy); c.lineTo(cx, cy + 4); c.lineTo(cx - 3, cy); c.closePath(); c.fill(); }
  }
  return cv;
}

// ---------------------------------------------------------------- sprites
// each: c is translated to the feet and scaled to one cell width
export function snail(c, t, o = {}) {
  const w = Math.sin(t * 3 + (o.wob || 0)), e = o.eating ? Math.sin(t * 9) * .03 : 0;
  c.save(); lines(c);
  // slime
  c.fillStyle = 'rgba(243,210,107,.55)'; c.beginPath(); c.ellipse(.55, -.02, .38, .03, 0, 0, 7); c.fill();
  // the body
  c.beginPath();
  c.moveTo(.54, 0); c.bezierCurveTo(.4, -.2, .05, -.2, -.18, -.22);
  c.bezierCurveTo(-.3, -.3, -.3 + e, -.46, -.4 + e, -.5);
  c.bezierCurveTo(-.5 + e, -.5, -.54 + e, -.36, -.52 + e, -.24);
  c.bezierCurveTo(-.55, -.12, -.56 + w * .03, -.04, -.5 + w * .04, 0); c.closePath();
  fs(c, o.hit ? C.cream : C.olive);
  // the eyestalks
  for (const k of [0, 1]) {
    c.beginPath(); c.moveTo(-.4 + e + k * .06, -.5); c.quadraticCurveTo(-.46 + e + k * .1 + w * .02, -.62 - k * .02, -.45 + e + k * .12, -.7 - k * .02); c.stroke();
    c.beginPath(); c.arc(-.45 + e + k * .12, -.71 - k * .02, .04, 0, 7); fs(c, C.cream);
    c.beginPath(); c.arc(-.46 + e + k * .12, -.71 - k * .02, .015, 0, 7); c.fillStyle = C.ink; c.fill();
  }
  // the shell: a gold spiral on madder or lapis
  const sc = o.shell || C.verm;
  c.beginPath(); c.arc(.12, -.36, .29, 0, 7); fs(c, sc);
  c.lineWidth = .035; c.strokeStyle = C.gold2; c.beginPath();
  for (let a = 0; a < 17; a += .3) { const r = .02 + a * .0145; const x = .12 + Math.cos(a + 2) * r, y = -.36 + Math.sin(a + 2) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
  c.lineWidth = .05; c.strokeStyle = C.ink; c.beginPath(); c.arc(.12, -.36, .29, 0, 7); c.stroke();
  if (o.helmet) {      // an iron cap with a nasal bar
    c.beginPath(); c.arc(-.42 + e, -.5, .13, Math.PI * 1.02, Math.PI * 2.05); c.lineTo(-.29 + e, -.5); c.closePath(); fs(c, C.iron);
    c.beginPath(); c.moveTo(-.42 + e, -.62); c.lineTo(-.4 + e, -.44); c.stroke();
    c.beginPath(); c.arc(-.42 + e, -.63, .03, 0, 7); fs(c, C.verm);
  }
  if (o.mitre) {       // a bishop's mitre in gold
    c.beginPath(); c.moveTo(-.55, -.55); c.lineTo(-.3, -.55); c.lineTo(-.42, -.95); c.closePath(); fs(c, C.gold);
    c.beginPath(); c.moveTo(-.42, -.62); c.lineTo(-.42, -.84); c.moveTo(-.48, -.72); c.lineTo(-.36, -.72); c.strokeStyle = C.verm; c.lineWidth = .045; c.stroke();
  }
  c.restore();
}

export function worm(c, t, o = {}) {
  c.save(); lines(c, .05);
  const pts = [];
  for (let i = 0; i < 7; i++) pts.push([-.42 + i * .13, -.14 - Math.abs(Math.sin(t * 9 - i * .7)) * .12 * (i ? 1 : .6)]);
  for (let i = 6; i >= 0; i--) {
    const [x, y] = pts[i]; c.beginPath(); c.arc(x, y, i === 0 ? .15 : .12 - i * .004, 0, 7); fs(c, o.hit ? C.cream : (i % 2 ? C.rose : '#d68a9a'));
  }
  const [hx, hy] = pts[0];
  // spectacles, because it is a bookworm
  c.strokeStyle = C.gold3; c.lineWidth = .035;
  c.beginPath(); c.arc(hx - .05, hy - .03, .045, 0, 7); c.arc(hx + .05, hy - .03, .045, 0, 7); c.stroke();
  c.fillStyle = C.ink; c.beginPath(); c.arc(hx - .05, hy - .03, .015, 0, 7); c.arc(hx + .05, hy - .03, .015, 0, 7); c.fill();
  c.strokeStyle = C.ink; c.lineWidth = .03; c.beginPath(); c.arc(hx - .03, hy + .05, .04, .2, Math.PI - .2); c.stroke();
  c.restore();
}

export function foe(c, type, t, o) {
  if (type === 'snail') snail(c, t, o);
  else if (type === 'helmet') snail(c, t, { ...o, helmet: 1, shell: C.lapis });
  else if (type === 'great') snail(c, t, { ...o, helmet: 0, mitre: 1, shell: C.green });
  else worm(c, t, o);
}

export function monk(c, t, o = {}) {
  const bob = Math.sin(t * 2.4 + (o.seed || 0)) * .015, glow = o.make ? Math.max(0, 1 - o.make / .7) : 0;
  c.save(); lines(c); c.translate(0, bob);
  // robe
  c.beginPath(); c.moveTo(-.3, 0); c.quadraticCurveTo(-.27, -.35, -.15, -.5); c.lineTo(.15, -.5); c.quadraticCurveTo(.27, -.35, .3, 0); c.closePath(); fs(c, o.hit ? C.cream : C.brown);
  c.beginPath(); c.moveTo(-.28, -.14); c.lineTo(.28, -.14); c.strokeStyle = C.cream; c.lineWidth = .04; c.stroke();     // rope belt
  lines(c);
  // hood and face
  c.beginPath(); c.arc(0, -.64, .19, 0, 7); fs(c, o.hit ? C.cream : C.brown);
  c.beginPath(); c.arc(0, -.62, .12, 0, 7); fs(c, '#f1d3a6');
  c.fillStyle = C.ink; c.beginPath(); c.arc(-.045, -.64, .014, 0, 7); c.arc(.045, -.64, .014, 0, 7); c.fill();
  c.lineWidth = .025; c.beginPath(); c.arc(0, -.6, .04, .3, Math.PI - .3); c.stroke(); lines(c);
  // the inkwell, with a quill
  c.save(); c.translate(.27, -.22 - glow * .06);
  c.beginPath(); c.moveTo(-.1, 0); c.quadraticCurveTo(-.13, -.14, -.05, -.17); c.lineTo(.05, -.17); c.quadraticCurveTo(.13, -.14, .1, 0); c.closePath(); fs(c, C.lapis);
  c.beginPath(); c.moveTo(.0, -.17); c.quadraticCurveTo(.1, -.35, .2, -.46); c.quadraticCurveTo(.12, -.38, .1, -.3); c.quadraticCurveTo(.1, -.24, .02, -.17); fs(c, C.cream);
  if (glow) { c.globalAlpha = glow; c.fillStyle = C.gold2; c.beginPath(); c.arc(0, -.1, .17, 0, 7); c.fill(); c.globalAlpha = 1; }
  c.restore(); c.restore();
}

export function bow(c, t, o = {}) {
  const bob = Math.sin(t * 2 + (o.seed || 0)) * .012, pulled = o.fired !== undefined && o.fired < .22;
  c.save(); lines(c); c.translate(0, bob);
  // tunic and legs
  c.beginPath(); c.moveTo(-.22, 0); c.lineTo(-.2, -.12); c.lineTo(.2, -.12); c.lineTo(.22, 0); c.closePath(); fs(c, C.ink2);
  c.beginPath(); c.moveTo(-.22, -.1); c.lineTo(-.17, -.5); c.lineTo(.17, -.5); c.lineTo(.22, -.1); c.closePath(); fs(c, o.hit ? C.cream : C.green);
  c.beginPath(); c.moveTo(-.21, -.2); c.lineTo(.21, -.2); c.strokeStyle = C.gold; c.lineWidth = .045; c.stroke(); lines(c);
  // head and a red hood with a long tail
  c.beginPath(); c.arc(.0, -.62, .13, 0, 7); fs(c, '#f1d3a6');
  c.beginPath(); c.moveTo(-.14, -.6); c.quadraticCurveTo(-.16, -.8, .02, -.78); c.quadraticCurveTo(-.12, -.9, -.32, -.76); c.quadraticCurveTo(-.2, -.76, -.04, -.76); c.quadraticCurveTo(.14, -.74, .14, -.6); c.quadraticCurveTo(.08, -.7, -.14, -.6); fs(c, C.verm);
  c.fillStyle = C.ink; c.beginPath(); c.arc(.055, -.63, .014, 0, 7); c.fill();
  // crossbow
  c.save(); c.translate(.06, -.36);
  c.beginPath(); c.moveTo(-.1, -.03); c.lineTo(.42, -.03); c.lineTo(.42, .03); c.lineTo(-.1, .03); c.closePath(); fs(c, C.brown);
  const sp = pulled ? 0 : .13;
  c.strokeStyle = C.brown; c.lineWidth = .06; c.beginPath(); c.moveTo(.3 - sp, -.22); c.quadraticCurveTo(.4 - sp * .3, 0, .3 - sp, .22); c.stroke();
  c.strokeStyle = C.ink; c.lineWidth = .02; c.beginPath(); c.moveTo(.3 - sp, -.22); c.lineTo(pulled ? .08 : .25 - sp, 0); c.lineTo(.3 - sp, .22); c.stroke();
  if (!pulled) { c.lineWidth = .03; c.beginPath(); c.moveTo(.12, 0); c.lineTo(.46, 0); c.stroke(); c.fillStyle = C.gold; c.beginPath(); c.moveTo(.46, -.035); c.lineTo(.54, 0); c.lineTo(.46, .035); c.fill(); }
  c.restore(); c.restore();
}

export function knight(c, t, o = {}) {
  const sw = o.swung !== undefined && o.swung < .28 ? o.swung / .28 : -1;
  c.save(); lines(c);
  const bob = Math.sin(t * 1.8 + (o.seed || 0)) * .01; c.translate(0, bob);
  c.beginPath(); c.moveTo(-.2, 0); c.lineTo(-.18, -.2); c.lineTo(.18, -.2); c.lineTo(.2, 0); c.closePath(); fs(c, C.iron2);
  // surcoat
  c.beginPath(); c.moveTo(-.26, -.1); c.lineTo(-.2, -.56); c.lineTo(.2, -.56); c.lineTo(.26, -.1); c.closePath(); fs(c, o.hit ? C.cream : C.lapis);
  c.beginPath(); c.moveTo(0, -.54); c.lineTo(0, -.14); c.moveTo(-.12, -.38); c.lineTo(.12, -.38); c.strokeStyle = C.gold; c.lineWidth = .05; c.stroke(); lines(c);
  // helm with a plume
  c.beginPath(); c.arc(0, -.68, .16, 0, 7); fs(c, C.iron);
  c.beginPath(); c.moveTo(.0, -.7); c.lineTo(.16, -.7); c.moveTo(.0, -.66); c.lineTo(.15, -.66); c.lineWidth = .03; c.stroke(); lines(c);
  c.beginPath(); c.moveTo(-.02, -.84); c.quadraticCurveTo(-.16, -1.0, -.3, -.9); c.quadraticCurveTo(-.18, -.9, -.08, -.8); fs(c, C.verm);
  // sword
  c.save(); c.translate(-.08, -.4); c.rotate(sw >= 0 ? (-1.3 + sw * 2.1) : -.5);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(.05, -.52); c.lineTo(.0, -.58); c.lineTo(-.05, -.52); c.closePath(); fs(c, C.cream);
  c.beginPath(); c.moveTo(-.1, 0); c.lineTo(.1, 0); c.lineWidth = .06; c.strokeStyle = C.gold3; c.stroke(); c.restore();
  // shield in front
  c.save(); c.translate(.2, -.36);
  c.beginPath(); c.moveTo(-.1, -.2); c.lineTo(.12, -.2); c.lineTo(.12, .0); c.quadraticCurveTo(.12, .17, 0, .24); c.quadraticCurveTo(-.1, .17, -.1, 0); c.closePath(); fs(c, C.verm);
  c.beginPath(); c.moveTo(-.1, -.06); c.lineTo(.12, -.06); c.moveTo(.01, -.2); c.lineTo(.01, .22); c.strokeStyle = C.gold2; c.lineWidth = .05; c.stroke();
  c.restore(); c.restore();
}

export function hare(c, t, o = {}) {
  const f = Math.max(0, Math.min(1, 1 - (o.fuse ?? .7) / .7));
  const jx = Math.sin(t * 60) * .018 * f, jy = Math.cos(t * 52) * .014 * f;
  c.save(); lines(c); c.translate(jx, jy);
  // haunches and body
  c.beginPath(); c.ellipse(-.02, -.2, .27, .2, 0, 0, 7); fs(c, C.cream);
  c.beginPath(); c.ellipse(-.1, -.06, .2, .09, 0, 0, 7); fs(c, '#eadfc0');
  // head, with long ears
  for (const k of [0, 1]) {
    c.beginPath(); c.ellipse(.05 + k * .1, -.82, .055, .21, .18 - k * .1 + f * .4 * (k ? 1 : -1), 0, 7); fs(c, C.cream);
    c.beginPath(); c.ellipse(.05 + k * .1, -.81, .02, .14, .18 - k * .1 + f * .4 * (k ? 1 : -1), 0, 7); c.fillStyle = C.rose; c.fill();
  }
  c.beginPath(); c.ellipse(.1, -.52, .17, .14, 0, 0, 7); fs(c, C.cream);
  c.fillStyle = C.verm; c.beginPath(); c.arc(.16, -.56, .028, 0, 7); c.fill(); c.stroke();
  c.lineWidth = .035; c.beginPath(); c.moveTo(.1, -.62); c.lineTo(.22, -.58); c.stroke();            // a furious brow
  c.lineWidth = .03; c.beginPath(); c.moveTo(.22, -.47); c.lineTo(.3, -.49); c.stroke();
  c.fillStyle = C.cream; c.lineWidth = .02; c.beginPath(); c.rect(.2, -.46, .04, .06); c.fill(); c.stroke();     // a tooth
  // the bomb on a string, with a lit fuse
  c.save(); c.translate(.32, -.22);
  c.beginPath(); c.arc(0, 0, .15, 0, 7); lines(c); fs(c, C.ink);
  c.strokeStyle = C.gold; c.lineWidth = .03; c.beginPath(); c.moveTo(-.02, -.15); c.quadraticCurveTo(0, -.24, .08, -.26); c.stroke();
  const sp = .5 + Math.sin(t * 40) * .5; c.fillStyle = sp > .5 ? C.gold2 : C.verm; c.beginPath(); c.arc(.09, -.27, .04 + sp * .03, 0, 7); c.fill();
  c.restore(); c.restore();
}

export function unit(c, u, t, now) {
  const o = { hit: u.hit > 0, seed: u.id };
  if (u.type === 'monk') monk(c, t, { ...o, make: u.madeAt !== undefined ? now - u.madeAt : 9 });
  else if (u.type === 'bow') bow(c, t, { ...o, fired: u.fired !== undefined ? now - u.fired : undefined });
  else if (u.type === 'knight') knight(c, t, { ...o, swung: u.swung !== undefined ? now - u.swung : undefined });
  else hare(c, t, { ...o, fuse: u.fuse });
}

export function blot(c, t, o = {}) {
  const pulse = 1 + Math.sin(t * 6 + o.seed) * .06;
  c.save(); c.scale(pulse, pulse); lines(c, .035);
  // a halo so it reads as something to tap
  c.strokeStyle = C.gold; c.globalAlpha = .55 + Math.sin(t * 5 + o.seed) * .25; c.lineWidth = .05; c.setLineDash([.06, .06]);
  c.beginPath(); c.arc(0, 0, .3, 0, 7); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  lines(c, .03);
  c.beginPath();
  const n = 9, R = mulberry(o.seed || 1);
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = .17 + R() * .05, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.closePath(); c.fillStyle = C.ink; c.fill(); c.strokeStyle = C.gold2; c.stroke();
  c.fillStyle = C.gold2; c.beginPath(); c.ellipse(-.06, -.07, .045, .028, -.6, 0, 7); c.fill();
  c.restore();
}

export function bolt(c) {
  c.save(); lines(c, .03);
  c.beginPath(); c.moveTo(-.2, 0); c.lineTo(.12, 0); c.stroke();
  c.fillStyle = C.gold; c.beginPath(); c.moveTo(.1, -.045); c.lineTo(.22, 0); c.lineTo(.1, .045); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = C.cream; c.beginPath(); c.moveTo(-.2, 0); c.lineTo(-.26, -.04); c.lineTo(-.22, 0); c.lineTo(-.26, .04); c.fill();
  c.restore();
}

// the pumice stone each line keeps by the margin
export function pumice(c, o = {}) {
  c.save(); lines(c, .04); c.rotate(o.rot || 0);
  c.beginPath(); c.moveTo(-.2, .02); c.quadraticCurveTo(-.24, -.2, -.02, -.24); c.quadraticCurveTo(.22, -.26, .22, -.04); c.quadraticCurveTo(.2, .12, -.04, .1); c.quadraticCurveTo(-.18, .12, -.2, .02);
  fs(c, o.spent ? '#8d877b' : '#cfc7b2');
  c.fillStyle = 'rgba(60,50,40,.55)';
  for (const [x, y, r] of [[-.08, -.14, .03], [.08, -.1, .025], [.02, .0, .03], [-.12, -.02, .02], [.14, 0, .02]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  c.restore();
}

// a manicule: the little pointing hand scribes drew in margins to say "this one"
export function manicule(c, t) {
  c.save(); lines(c, .045);
  const nudge = Math.sin(t * 5) * .06; c.translate(nudge, 0);
  c.beginPath(); c.moveTo(-.5, -.1); c.lineTo(-.5, .12); c.lineTo(-.34, .12); c.lineTo(-.34, -.1); c.closePath(); fs(c, C.lapis);              // the cuff
  c.beginPath(); c.moveTo(-.34, -.11); c.lineTo(-.12, -.12); c.lineTo(-.1, -.2); c.lineTo(.04, -.2); c.lineTo(.04, -.12);     // back of the hand
  c.lineTo(.3, -.05); c.quadraticCurveTo(.36, -.02, .3, .01); c.lineTo(.04, .02);                                           // the finger
  c.quadraticCurveTo(.12, .08, .0, .1); c.quadraticCurveTo(.06, .17, -.06, .17); c.quadraticCurveTo(-.1, .22, -.2, .2); c.lineTo(-.34, .12); c.closePath();
  fs(c, C.cream);
  c.beginPath(); c.moveTo(.04, .02); c.lineTo(-.04, .02); c.moveTo(.0, .1); c.lineTo(-.08, .1); c.lineWidth = .025; c.stroke();
  c.restore();
}

export function burst(c, k, big) {   // the Hare: a gilded starburst of petals, drawn expanding
  const e = Math.min(1, k), r = (.4 + e * 1.9) * big, a = 1 - e * e;
  c.save(); c.globalAlpha = a; lines(c, .05);
  const n = 12;
  for (let i = 0; i < n; i++) {
    c.save(); c.rotate(i / n * Math.PI * 2 + e * .5);
    c.beginPath(); c.moveTo(r * .35, 0); c.quadraticCurveTo(r * .7, -.16 * big, r, 0); c.quadraticCurveTo(r * .7, .16 * big, r * .35, 0);
    c.fillStyle = i % 2 ? C.gold2 : C.verm; c.fill(); c.stroke(); c.restore();
  }
  c.beginPath(); c.arc(0, 0, r * .3, 0, 7); c.fillStyle = C.cream; c.fill(); c.stroke();
  c.restore();
}
