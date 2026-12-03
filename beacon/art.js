// Beacon: drawing. A woodblock print of a harbour chart, cut in two states:
// the night block (indigo on indigo) and the day block (Prussian blue, ochre, vermilion).
// Wherever the lamp falls, the day block shows through.

import { W, TYPES, GLOW, HW, inChannel } from './game.js';

export const INK = '#221d18';
export const PAL = {
  day: { sea: '#2f5279', sea2: '#244467', wave: 'rgba(196,216,232,.30)', shallow: 'rgba(120,160,190,.45)', foam: '#eef0e6',
    rock: '#7c7a72', rockS: '#56544e', moss: '#6f8a4a', land: '#cfab68', land2: '#b89252', grass: '#7a944c', pine: '#2f4f36',
    wall: '#a7a196', roof: '#5b6670', roofR: '#a8452f', tower: '#f3ecdc', band: '#c4432b', top: '#1f3a5c' },
  night: { sea: '#101b2e', sea2: '#0b1423', wave: 'rgba(120,150,190,.11)', shallow: 'rgba(60,90,130,.25)', foam: '#4d5d78',
    rock: '#232a3a', rockS: '#181d29', moss: '#1f2a2a', land: '#1d222b', land2: '#171b22', grass: '#1a2223', pine: '#0f1616',
    wall: '#2a2f3a', roof: '#1a1f28', roofR: '#2b2228', tower: '#5d6270', band: '#4a2b2b', top: '#070c16' },
};
const GOLD = '#f2d68a', VERM = '#c4432b';

// ---------------------------------------------------------------- textures

let grainPat = null;
function grainCanvas() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 384;
  const x = c.getContext('2d');
  // wood grain: long sinuous streaks across the block, then a little paper fibre
  let s = 9;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 90; k++) {
    const y0 = r() * 384, a = 2 + r() * 6, f = .008 + r() * .02, ph = r() * 6;
    x.strokeStyle = `rgba(60,40,20,${.05 + r() * .09})`;
    x.lineWidth = .6 + r() * 1.6;
    x.beginPath();
    for (let X = -4; X <= 388; X += 6) {
      const Y = y0 + Math.sin(X * f + ph) * a + Math.sin(X * f * 3.1 + ph * 2) * a * .3;
      X < 0 ? x.moveTo(X, Y) : x.lineTo(X, Y);
    }
    x.stroke();
    // wrap vertically so the tile seams vanish
    x.save(); x.translate(0, y0 > 192 ? -384 : 384); x.stroke(); x.restore();
  }
  const id = x.getImageData(0, 0, 384, 384), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = r();
    if (n < .06) { d[i] = 255; d[i + 1] = 250; d[i + 2] = 235; d[i + 3] = Math.max(d[i + 3], 40); }
    else if (n > .985) { d[i] = 40; d[i + 1] = 30; d[i + 2] = 20; d[i + 3] = Math.max(d[i + 3], 50); }
  }
  x.putImageData(id, 0, 0);
  return c;
}
export function grain(ctx) {
  if (!grainPat) grainPat = ctx.createPattern(grainCanvas(), 'repeat');
  return grainPat;
}

// A slightly wavering keyline, as if cut by hand.
function wobblePoly(ctx, pts, j = .7, seed = 1) {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280 - .5) * j;
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x + r(), y + r()) : ctx.moveTo(x + r(), y + r()));
  ctx.closePath();
}

// ---------------------------------------------------------------- the static block

export function bake(map, px, lit) {
  const H = map.H, P = lit ? PAL.day : PAL.night;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * px); c.height = Math.ceil(H * px);
  const x = c.getContext('2d');
  x.scale(px, px);
  x.lineJoin = 'round'; x.lineCap = 'round';
  // sea, with a bokashi wipe darkening the top edge as a printer would wipe the block
  x.fillStyle = P.sea; x.fillRect(0, 0, W, H);
  let gr = x.createLinearGradient(0, 0, 0, 220);
  gr.addColorStop(0, P.top); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, W, 220);
  // ripple pattern: rows of little cut arcs, some missing, as if the block was worn
  let s = map.seed * 13 + 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.strokeStyle = P.wave; x.lineWidth = 1.1;
  for (let row = 0, y = 10; y < H - 30; y += 11, row++) {
    for (let X = (row % 2) * 9 - 9; X < W + 18; X += 18) {
      if (r() < .42) continue;
      const yy = y + (r() - .5) * 2;
      if (yy > map.shore[Math.max(0, Math.min(W, Math.round(X)))] - 8) continue;
      x.beginPath(); x.arc(X, yy - 5, 7, .22 * Math.PI, .78 * Math.PI); x.stroke();
      if (r() < .4) { x.beginPath(); x.arc(X, yy - 5, 4, .28 * Math.PI, .72 * Math.PI); x.stroke(); }
    }
  }
  // shallows along the shore
  x.fillStyle = P.shallow;
  x.beginPath(); x.moveTo(0, H);
  for (let X = 0; X <= W; X += 4) x.lineTo(X, Math.min(H + 2, map.shore[X] - 14 - 4 * Math.sin(X * .2)));
  x.lineTo(W, H); x.closePath(); x.fill();
  // shallows around each rock
  for (const k of map.rocks) {
    x.fillStyle = P.shallow;
    x.beginPath();
    k.pts.forEach(([a, b], i) => { const f = 1 + 11 / k.r + (i % 2) * .06; i ? x.lineTo(k.x + a * f, k.y + b * f) : x.moveTo(k.x + a * f, k.y + b * f); });
    x.closePath(); x.fill();
  }
  // rocks
  map.rocks.forEach((k, i) => drawRock(x, k, P, i));
  // land
  drawLand(x, map, P, lit);
  return c;
}

function drawRock(x, k, P, i) {
  const pts = k.pts.map(([a, b]) => [k.x + a, k.y + b]);
  x.save();
  wobblePoly(x, pts, .5, i + 3); x.fillStyle = P.rock; x.fill();
  x.clip();
  // a flat shadow block on one side
  const a = k.shade;
  x.fillStyle = P.rockS;
  x.beginPath();
  x.moveTo(k.x + Math.cos(a) * k.r * 2, k.y + Math.sin(a) * k.r * 2);
  x.lineTo(k.x + Math.cos(a + 1.6) * k.r * 2, k.y + Math.sin(a + 1.6) * k.r * 2);
  x.lineTo(k.x + Math.cos(a + 1.6) * k.r * .2 + Math.cos(a) * k.r * .1, k.y + Math.sin(a + 1.6) * k.r * .2);
  x.closePath(); x.fill();
  x.fillRect(k.x - k.r * 2, k.y + k.r * .35, k.r * 4, k.r * 2);
  // moss: a scatter of dots, the woodcutter's shorthand
  x.fillStyle = P.moss;
  let s = i * 77 + 3;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let m = 0; m < k.r * .6; m++) {
    const aa = r() * 6.28, rr = r() * k.r * .75;
    x.beginPath(); x.arc(k.x + Math.cos(aa) * rr, k.y - k.r * .25 + Math.sin(aa) * rr * .5, .9 + r() * 1.3, 0, 7); x.fill();
  }
  // cut lines in the stone
  x.strokeStyle = 'rgba(30,25,20,.45)'; x.lineWidth = .9;
  for (let m = 0; m < 3; m++) {
    const aa = r() * 6.28;
    x.beginPath(); x.moveTo(k.x + Math.cos(aa) * k.r * .2, k.y + Math.sin(aa) * k.r * .2);
    x.quadraticCurveTo(k.x + Math.cos(aa + .4) * k.r * .6, k.y + Math.sin(aa + .4) * k.r * .6, k.x + Math.cos(aa) * k.r * .95, k.y + Math.sin(aa) * k.r * .95);
    x.stroke();
  }
  x.restore();
  x.strokeStyle = INK; x.lineWidth = 1.6;
  wobblePoly(x, pts, .5, i + 3); x.stroke();
}

function pine(x, px, py, s, P) {
  x.strokeStyle = INK; x.lineWidth = 1;
  x.fillStyle = '#5a3d28';
  x.fillRect(px - .8 * s, py - 3 * s, 1.6 * s, 4 * s);
  x.fillStyle = P.pine;
  for (let k = 0; k < 3; k++) {
    const y = py - 3 * s - k * 3.2 * s, w = (7 - k * 1.8) * s;
    x.beginPath(); x.ellipse(px + (k % 2 ? 1 : -1) * s, y, w, 2.2 * s, 0, 0, 7); x.fill(); x.stroke();
  }
}

function drawLand(x, map, P, lit) {
  const H = map.H, sh = map.shore;
  const landPath = () => {
    x.beginPath(); x.moveTo(-2, H + 2);
    for (let X = 0; X <= W; X += 2) {
      if (inChannel(X) || Math.abs(X - 340) < 22) { x.lineTo(X, H + 2); continue; }
      x.lineTo(X, sh[X]);
    }
    x.lineTo(W + 2, H + 2); x.closePath();
  };
  // foam along the shore
  x.strokeStyle = P.foam; x.lineWidth = 2; x.setLineDash([5, 4]);
  x.beginPath();
  for (let X = 0; X <= W; X += 2) { if (Math.abs(X - 340) < 24) { x.moveTo(X + 2, sh[Math.min(W, X + 2)] - 5); continue; } x.lineTo(X, sh[X] - 5); }
  x.stroke(); x.setLineDash([]);
  landPath(); x.fillStyle = P.land; x.fill();
  x.save(); landPath(); x.clip();
  // a grass band along the top of the land, then a darker ochre lower down
  x.fillStyle = P.grass;
  x.beginPath(); x.moveTo(0, H);
  for (let X = 0; X <= W; X += 2) x.lineTo(X, sh[X] + 9 + 3 * Math.sin(X * .13));
  x.lineTo(W, H); x.lineTo(W, 0); x.lineTo(0, 0); x.closePath();
  x.globalCompositeOperation = 'source-atop';
  x.beginPath();
  for (let X = 0; X <= W; X += 2) x.lineTo(X, sh[X] - 2);
  for (let X = W; X >= 0; X -= 2) x.lineTo(X, sh[X] + 9 + 3 * Math.sin(X * .13));
  x.closePath(); x.fill();
  x.fillStyle = P.land2;
  x.fillRect(0, H - 22, W, 30);
  x.globalCompositeOperation = 'source-over';
  // field strokes
  x.strokeStyle = 'rgba(40,30,20,.22)'; x.lineWidth = .8;
  for (let X = 8; X < W; X += 11) { const y = sh[X] + 16; x.beginPath(); x.moveTo(X, y); x.lineTo(X + 5, y + 2); x.stroke(); }
  x.restore();
  landPath(); x.strokeStyle = INK; x.lineWidth = 1.8; x.stroke();
  // jetties either side of the channel
  for (const side of [-1, 1]) {
    const X = 340 + side * 25;
    x.fillStyle = P.wall;
    const y0 = Math.min(sh[X - side * 6], sh[X + side * 6]) - 10;
    x.fillRect(X - 4, y0, 8, H - y0 + 2);
    x.strokeStyle = INK; x.lineWidth = 1.3; x.strokeRect(X - 4, y0, 8, H - y0 + 2);
    for (let y = y0 + 6; y < H; y += 7) { x.beginPath(); x.moveTo(X - 4, y); x.lineTo(X + 4, y); x.lineWidth = .7; x.stroke(); }
  }
  // houses along the harbour
  const houses = [[382, -4], [404, -1], [428, 2], [455, -3], [290, 4], [262, 9]];
  for (const [hx, dy] of houses) {
    const base = sh[hx] + 16 + dy;
    if (base > H - 4) continue;
    x.fillStyle = P.wall; x.fillRect(hx - 8, base - 8, 16, 9);
    x.strokeStyle = INK; x.lineWidth = 1.1; x.strokeRect(hx - 8, base - 8, 16, 9);
    x.fillStyle = hx % 2 ? P.roof : P.roofR;
    x.beginPath(); x.moveTo(hx - 11, base - 8); x.lineTo(hx, base - 16); x.lineTo(hx + 11, base - 8); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = lit ? '#3a3026' : '#e0a548';
    x.fillRect(hx - 2, base - 6, 3, 3);
  }
  // pines
  for (const [px, dy, s] of [[30, 18, 1.2], [60, 26, 1], [96, 14, 1.3], [128, 30, 1], [480, 20, 1.1], [150, 16, .9], [466, 34, .9]]) {
    const y = sh[px] + dy;
    if (y < H - 2) pine(x, px, y, s, P);
  }
  // the lighthouse on the Point
  const L = map.L;
  const baseY = L.y + 30;
  x.fillStyle = P.wall;
  x.fillRect(L.x + 10, baseY - 9, 18, 10); x.strokeStyle = INK; x.lineWidth = 1.1; x.strokeRect(L.x + 10, baseY - 9, 18, 10);
  x.fillStyle = P.roofR; x.beginPath(); x.moveTo(L.x + 7, baseY - 9); x.lineTo(L.x + 19, baseY - 17); x.lineTo(L.x + 31, baseY - 9); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = P.tower;
  x.beginPath(); x.moveTo(L.x - 8, baseY); x.lineTo(L.x - 5, L.y + 5); x.lineTo(L.x + 5, L.y + 5); x.lineTo(L.x + 8, baseY); x.closePath(); x.fill();
  x.save(); x.clip();
  x.fillStyle = P.band;
  for (let k = 0; k < 2; k++) x.fillRect(L.x - 10, L.y + 11 + k * 10, 20, 5);
  x.restore();
  x.beginPath(); x.moveTo(L.x - 8, baseY); x.lineTo(L.x - 5, L.y + 5); x.lineTo(L.x + 5, L.y + 5); x.lineTo(L.x + 8, baseY); x.closePath();
  x.lineWidth = 1.4; x.stroke();
  x.fillStyle = INK; x.fillRect(L.x - 7, L.y + 3, 14, 3);                    // gallery
  x.fillStyle = '#2a2a2a'; x.fillRect(L.x - 4, L.y - 5, 8, 8);
  x.fillStyle = P.band; x.beginPath(); x.moveTo(L.x - 6, L.y - 5); x.lineTo(L.x, L.y - 11); x.lineTo(L.x + 6, L.y - 5); x.closePath(); x.fill(); x.stroke();
}

// ---------------------------------------------------------------- boats

export function drawBoat(x, s, t, lit, scale = 1) {
  const T = TYPES[s.type], P = lit ? PAL.day : PAL.night;
  const L = T.len * scale;
  const face = Math.cos(s.hdg) < 0 ? -1 : 1;
  x.save();
  x.scale(face, 1);
  x.lineJoin = 'round'; x.lineCap = 'round';
  x.strokeStyle = INK; x.lineWidth = 1.2;
  const hull = s.type === 'steamer' ? (lit ? '#2b2724' : '#141820') : (lit ? '#6e4426' : '#1e2027');
  // masts and sails first so the hull sits in front
  if (s.type === 'skiff') {
    x.beginPath(); x.moveTo(-L * .05, -2); x.lineTo(-L * .05, -L * .82); x.stroke();
    x.fillStyle = lit ? '#f1ead8' : '#3a4152';
    x.beginPath(); x.moveTo(-L * .02, -L * .78); x.quadraticCurveTo(L * .28, -L * .45, L * .3, -L * .12); x.lineTo(-L * .02, -L * .1); x.closePath(); x.fill(); x.stroke();
    x.lineWidth = .7; for (let k = 1; k < 3; k++) { const y = -L * (.1 + k * .2); x.beginPath(); x.moveTo(-L * .02, y); x.lineTo(L * (.3 - k * .06), y + 1); x.stroke(); }
  } else if (s.type === 'lugger') {
    for (const [mx, h, c] of [[-L * .22, .7, lit ? '#b4552f' : '#3a2c30'], [L * .14, .9, lit ? '#c98d3b' : '#3d3730']]) {
      x.lineWidth = 1.2; x.beginPath(); x.moveTo(mx, -2); x.lineTo(mx, -L * h); x.stroke();
      x.fillStyle = c;
      x.beginPath(); x.moveTo(mx - L * .08, -L * (h - .06)); x.lineTo(mx + L * .17, -L * (h - .02)); x.lineTo(mx + L * .2, -L * .12); x.lineTo(mx - L * .06, -L * .1); x.closePath(); x.fill(); x.stroke();
    }
  } else {
    // steamer: white deckhouse, a funnel with the line's red band
    x.fillStyle = lit ? '#ece5d3' : '#343a48';
    x.fillRect(-L * .28, -L * .3, L * .42, L * .22); x.strokeRect(-L * .28, -L * .3, L * .42, L * .22);
    x.fillStyle = lit ? '#24211e' : '#10131a';
    x.fillRect(-L * .08, -L * .62, L * .13, L * .34); x.strokeRect(-L * .08, -L * .62, L * .13, L * .34);
    x.fillStyle = lit ? VERM : '#3b2328'; x.fillRect(-L * .08, -L * .55, L * .13, L * .07);
    x.lineWidth = 1; x.beginPath(); x.moveTo(L * .3, -2); x.lineTo(L * .3, -L * .5); x.moveTo(-L * .4, -2); x.lineTo(-L * .4, -L * .38); x.stroke();
    if (s.mail) { x.fillStyle = lit ? '#e7c35a' : '#5b5030'; x.fillRect(L * .3, -L * .5, L * .12, L * .08); }
  }
  // hull
  x.fillStyle = hull;
  x.beginPath();
  x.moveTo(-L * .5, -L * .1);
  x.lineTo(L * .5, -L * .14);
  x.quadraticCurveTo(L * .42, L * .1, L * .3, L * .12);
  x.lineTo(-L * .38, L * .12);
  x.quadraticCurveTo(-L * .48, L * .05, -L * .5, -L * .1);
  x.closePath(); x.fill(); x.lineWidth = 1.3; x.stroke();
  if (s.type === 'steamer') { x.fillStyle = lit ? VERM : '#30222a'; x.fillRect(-L * .42, L * .04, L * .8, L * .05); }
  else { x.strokeStyle = lit ? 'rgba(240,220,180,.6)' : 'rgba(120,130,150,.3)'; x.lineWidth = .8; x.beginPath(); x.moveTo(-L * .44, -L * .02); x.lineTo(L * .44, -L * .05); x.stroke(); }
  x.restore();
}

export function lanternPos(s) {
  const T = TYPES[s.type], face = Math.cos(s.hdg) < 0 ? -1 : 1;
  const h = s.type === 'skiff' ? .82 : s.type === 'lugger' ? .9 : .5;
  return [face * (s.type === 'skiff' ? -T.len * .05 : s.type === 'lugger' ? T.len * .14 : T.len * .3), -T.len * h];
}

// ---------------------------------------------------------------- small marks

export function cross(x, cx, cy, r, a = 1) {
  x.save(); x.globalAlpha *= a;
  x.strokeStyle = VERM; x.lineCap = 'round';
  for (const [dx, dy] of [[1, 1], [1, -1]]) {
    x.lineWidth = r * .5;
    x.beginPath(); x.moveTo(cx - dx * r, cy - dy * r); x.lineTo(cx + dx * r, cy + dy * r); x.stroke();
  }
  x.restore();
}

export function mistBand(x, m, lit, t) {
  // kasumi: a long cloud band with scalloped ends, a flat colour with a keyline
  const { x: cx, y: cy, rx, ry } = m;
  x.save();
  x.beginPath();
  const n = 4;
  x.moveTo(cx - rx + ry, cy - ry);
  x.lineTo(cx + rx - ry, cy - ry);
  for (let k = 0; k < n; k++) { const yy = cy - ry + (k + .5) * 2 * ry / n; x.arc(cx + rx - ry + (k % 2 ? 0 : ry * .3), yy, ry / n * 1.05, -Math.PI / 2, Math.PI / 2); }
  x.lineTo(cx - rx + ry, cy + ry);
  for (let k = n - 1; k >= 0; k--) { const yy = cy - ry + (k + .5) * 2 * ry / n; x.arc(cx - rx + ry - (k % 2 ? 0 : ry * .3), yy, ry / n * 1.05, Math.PI / 2, Math.PI * 1.5); }
  x.closePath();
  x.fillStyle = lit ? 'rgba(240,232,210,.93)' : 'rgba(64,74,96,.9)';
  x.fill();
  x.strokeStyle = lit ? 'rgba(34,29,24,.8)' : 'rgba(10,12,20,.8)'; x.lineWidth = 1.3; x.stroke();
  // two drifting interior lines
  x.strokeStyle = lit ? 'rgba(180,170,150,.7)' : 'rgba(90,100,125,.7)'; x.lineWidth = 1;
  for (const f of [-.3, .3]) {
    x.beginPath(); x.moveTo(cx - rx * .7 + Math.sin(t * .3 + f) * 10, cy + ry * f); x.lineTo(cx + rx * .6 + Math.sin(t * .3 + f) * 10, cy + ry * f); x.stroke();
  }
  x.restore();
}

export { GOLD, VERM };
