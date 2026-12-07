// Bonspiel: the painting. Everything is cobalt (and a little manganese) brushed onto tin-glazed tile.
import { T, HOUSE, R, HALF, HOG, BACK, END_Y } from './game.js';

export const GLAZE = '#f4f0e4';
export const COBALT = '#1b3683';
export const MID = '#3a5cab';
export const PALE = 'rgba(52, 88, 170, 0.16)';
export const MANG = '#5e3551';
export const BANK = 0.34;           // metres of snowy bank either side of the ice

const TAU = Math.PI * 2;

export function seeded(seed) {
  let s = seed >>> 0 || 7;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ------------------------------------------------------------------ brush helpers

// a wobbly stroke: a wide pale pass, then a narrower darker one, like a loaded brush
export function brush(ctx, pts, w, col = COBALT, a = 1, rand = Math.random) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col;
  for (const [mul, al] of [[1.25, 0.28], [0.8, 0.75]]) {
    ctx.globalAlpha = a * al; ctx.lineWidth = w * mul;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const j = w * 0.12;
      const px = x + (rand() - 0.5) * j, py = y + (rand() - 0.5) * j;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
}

// a ring brushed in short dabs, so it pools and thins as it goes round
export function brushRing(ctx, x, y, r, w, col = COBALT, a = 1, rand = Math.random) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineCap = 'round';
  const n = Math.max(10, Math.round(r / 6));
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = a0 + TAU / n * 1.15;
    ctx.globalAlpha = a * (0.55 + rand() * 0.4);
    ctx.lineWidth = w * (0.7 + rand() * 0.6);
    ctx.beginPath(); ctx.arc(x, y, r + (rand() - 0.5) * w * 0.3, a0, a1); ctx.stroke();
  }
  ctx.restore();
}

// a flat wash, darker at its edge where the pigment dried
export function wash(ctx, path, col, a, lw = 1.2) {
  ctx.save();
  ctx.fillStyle = col; ctx.globalAlpha = a; ctx.fill(path);
  ctx.strokeStyle = col; ctx.globalAlpha = a * 0.9; ctx.lineWidth = lw; ctx.stroke(path);
  ctx.restore();
}

// ------------------------------------------------------------------ the wall of single tiles

const MOTIFS = ['mill', 'boat', 'skater', 'church', 'tulip', 'sweeper', 'bird', 'boat', 'mill', 'skater'];

export function makeWall(w, h, dpr, tile) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  g.fillStyle = GLAZE; g.fillRect(0, 0, w, h);
  const rand = seeded(11);
  const cols = Math.ceil(w / tile), rows = Math.ceil(h / tile);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = i * tile, y = j * tile;
      // each tile fired a shade apart
      const gr = g.createRadialGradient(x + tile * 0.35, y + tile * 0.3, tile * 0.1, x + tile / 2, y + tile / 2, tile * 0.8);
      const warm = rand() * 0.05;
      gr.addColorStop(0, `rgba(255,255,250,${0.5 + warm})`);
      gr.addColorStop(1, `rgba(200,190,160,${0.12 + warm})`);
      g.fillStyle = gr; g.fillRect(x, y, tile, tile);
      const m = MOTIFS[(i * 7 + j * 3 + ((i * j) % 5)) % MOTIFS.length];
      g.save(); g.translate(x + tile / 2, y + tile / 2); g.scale(tile / 2, tile / 2);
      motif(g, m, seeded(i * 31 + j * 17 + 3), 2 / tile);
      g.restore();
    }
  }
  // corner ornaments, shared by four tiles
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) corner(g, i * tile, j * tile, tile, rand);
  return c;
}

function corner(g, x, y, tile, rand) {
  const r = tile * 0.075;
  g.save(); g.translate(x, y);
  g.fillStyle = COBALT; g.globalAlpha = 0.8;
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.globalAlpha = 1; g.fillStyle = GLAZE;
  g.beginPath(); g.arc(0, 0, r * 0.38, 0, TAU); g.fill();
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    const p1 = [Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1], p2 = [Math.cos(a) * r * 2.3, Math.sin(a) * r * 2.3];
    const p3 = [p2[0] + Math.cos(a + 1.3) * r * 0.6, p2[1] + Math.sin(a + 1.3) * r * 0.6];
    brush(g, [p1, p2, p3], tile * 0.016, COBALT, 0.85, rand);
  }
  g.restore();
}

// Little scenes for the single tiles: drawn in a -1..1 box, px is one pixel in those units.
const washP = (...a) => wash(...a);
export function motif(g, kind, rand, px) {
  const B = (pts, w = 3, a = 1, col = COBALT) => brush(g, pts, w * px, col, a, rand);
  const wash = (path, col, a) => washP(g, path, col, a, px * 1.2);
  const ground = (y = 0.5) => {
    B([[-0.42, y], [-0.12, y + 0.01]], 2, 0.7); B([[0.0, y + 0.02], [0.4, y]], 2, 0.6);
    B([[-0.22, y + 0.1], [0.18, y + 0.1]], 1.4, 0.4);
  };
  g.save();
  switch (kind) {
    case 'mill': {
      const body = new Path2D('M -0.16 0.48 L -0.09 -0.08 L 0.09 -0.08 L 0.16 0.48 Z');
      wash(body, MID, 0.55);
      B([[-0.16, 0.48], [-0.09, -0.08], [0.09, -0.08], [0.16, 0.48]], 2.4);
      B([[-0.03, 0.48], [-0.03, 0.32], [0.03, 0.32], [0.03, 0.48]], 1.6);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.6, ex = Math.cos(a) * 0.5, ey = -0.12 + Math.sin(a) * 0.5;
        B([[0, -0.12], [ex, ey]], 2.2);
        const nx = -Math.sin(a) * 0.07, ny = Math.cos(a) * 0.07;
        B([[ex * 0.3, -0.12 + (ey + 0.12) * 0.3], [ex * 0.3 + nx, -0.12 + (ey + 0.12) * 0.3 + ny], [ex + nx, ey + ny], [ex, ey]], 1.2, 0.7);
      }
      ground(0.5);
      break;
    }
    case 'boat': {
      wash(new Path2D('M -0.4 0.2 Q 0 0.36 0.36 0.18 L 0.3 0.12 L -0.34 0.14 Z'), COBALT, 0.6);
      B([[-0.4, 0.2], [0, 0.3], [0.36, 0.18]], 2.6);
      B([[0, 0.18], [0, -0.5]], 2);
      wash(new Path2D('M 0.02 -0.46 L 0.02 0.1 L 0.34 0.1 Z'), MID, 0.4);
      B([[0.02, -0.46], [0.34, 0.1], [0.02, 0.1]], 1.6, 0.8);
      B([[-0.02, -0.36], [-0.28, 0.08], [-0.02, 0.08]], 1.4, 0.7);
      B([[0, -0.5], [-0.12, -0.46]], 1.6);
      B([[-0.46, 0.38], [-0.34, 0.34], [-0.22, 0.38], [-0.1, 0.34]], 1.4, 0.55);
      B([[0.08, 0.42], [0.2, 0.38], [0.32, 0.42], [0.44, 0.38]], 1.4, 0.55);
      break;
    }
    case 'skater': {
      g.translate(0.02, 0);
      wash(new Path2D('M -0.1 -0.18 Q 0.12 -0.24 0.12 -0.02 L 0.08 0.18 L -0.12 0.18 Z'), COBALT, 0.65);
      g.beginPath(); g.arc(0.06, -0.3, 0.07, 0, TAU); g.fillStyle = COBALT; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
      B([[-0.02, -0.38], [0.14, -0.38]], 3);           // the hat brim
      B([[0.0, 0.16], [-0.14, 0.42], [-0.24, 0.43]], 2.4);
      B([[0.06, 0.16], [0.2, 0.4], [0.32, 0.4]], 2.4);
      B([[-0.06, -0.12], [-0.22, -0.02], [-0.18, 0.06]], 2);
      B([[-0.4, 0.47], [0.4, 0.47]], 1.4, 0.45);
      B([[-0.3, 0.52], [0.06, 0.52]], 1.2, 0.35);
      break;
    }
    case 'church': {
      wash(new Path2D('M -0.12 0.44 L -0.12 -0.1 L 0.0 -0.48 L 0.12 -0.1 L 0.12 0.44 Z'), MID, 0.5);
      B([[-0.12, 0.44], [-0.12, -0.1], [0.0, -0.48], [0.12, -0.1], [0.12, 0.44]], 2.2);
      B([[-0.12, -0.1], [0.12, -0.1]], 1.6);
      B([[0, -0.48], [0, -0.58]], 1.4); B([[-0.04, -0.54], [0.04, -0.54]], 1.4);
      B([[-0.42, 0.44], [-0.42, 0.16], [-0.3, 0.04], [-0.18, 0.16], [-0.18, 0.44]], 1.8, 0.8);
      B([[0.18, 0.44], [0.18, 0.2], [0.3, 0.08], [0.42, 0.2], [0.42, 0.44]], 1.8, 0.8);
      g.fillStyle = COBALT; g.globalAlpha = 0.8; g.fillRect(-0.03, 0.1, 0.06, 0.12); g.globalAlpha = 1;
      ground(0.46);
      break;
    }
    case 'tulip': {
      B([[0, 0.5], [0.02, 0.1], [0, -0.1]], 2.2);
      B([[0.02, 0.3], [0.22, 0.1], [0.26, -0.04]], 2, 0.8);
      B([[0.01, 0.36], [-0.2, 0.2], [-0.28, 0.06]], 2, 0.8);
      wash(new Path2D('M -0.16 -0.14 Q -0.2 -0.44 -0.08 -0.38 L 0 -0.5 L 0.08 -0.38 Q 0.2 -0.44 0.16 -0.14 Q 0 -0.04 -0.16 -0.14 Z'), COBALT, 0.7);
      B([[0, -0.46], [0, -0.16]], 1.2, 0.4, GLAZE);
      B([[-0.3, 0.5], [0.3, 0.5]], 1.6, 0.5);
      break;
    }
    case 'sweeper': {
      // a curler, bent over the broom
      wash(new Path2D('M -0.2 -0.12 Q 0.0 -0.26 0.16 -0.06 L 0.08 0.2 L -0.16 0.16 Z'), COBALT, 0.65);
      g.beginPath(); g.arc(-0.24, -0.2, 0.065, 0, TAU); g.fillStyle = COBALT; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1;
      B([[-0.3, -0.28], [-0.16, -0.3]], 2.6);
      B([[-0.1, 0.16], [-0.18, 0.44]], 2.2); B([[0.06, 0.18], [0.16, 0.44]], 2.2);
      B([[0.1, -0.12], [-0.36, 0.36]], 1.8);
      B([[-0.46, 0.36], [-0.26, 0.4]], 3.4);
      g.beginPath(); g.ellipse(0.32, 0.38, 0.1, 0.05, 0, 0, TAU); g.fillStyle = MID; g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1;
      B([[0.28, 0.33], [0.36, 0.33]], 1.6);
      B([[-0.46, 0.46], [0.46, 0.46]], 1.2, 0.4);
      break;
    }
    case 'bird': {
      B([[-0.34, -0.1], [-0.2, -0.2], [-0.08, -0.1]], 2); B([[-0.08, -0.1], [0.04, -0.22], [0.16, -0.12]], 2);
      B([[0.1, 0.12], [0.2, 0.04], [0.28, 0.12]], 1.6); B([[0.28, 0.12], [0.36, 0.04], [0.44, 0.12]], 1.6);
      B([[-0.4, 0.4], [-0.1, 0.38], [0.2, 0.41], [0.4, 0.39]], 1.4, 0.45);
      break;
    }
  }
  g.restore();
}

// ------------------------------------------------------------------ grout and crackle (over everything)

export function makeGrout(w, h, dpr, tile) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const rand = seeded(5);
  g.strokeStyle = 'rgba(120, 108, 84, 0.38)'; g.lineWidth = 1.4;
  for (let x = tile; x < w; x += tile) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = tile; y < h; y += tile) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 0.8;
  for (let x = tile; x < w; x += tile) { g.beginPath(); g.moveTo(x + 1.3, 0); g.lineTo(x + 1.3, h); g.stroke(); }
  for (let y = tile; y < h; y += tile) { g.beginPath(); g.moveTo(0, y + 1.3); g.lineTo(w, y + 1.3); g.stroke(); }
  // crazing in the glaze
  g.strokeStyle = 'rgba(110, 96, 70, 0.13)'; g.lineWidth = 0.6;
  const n = Math.round(w * h / 9000);
  for (let i = 0; i < n; i++) {
    let x = rand() * w, y = rand() * h, a = rand() * TAU;
    g.beginPath(); g.moveTo(x, y);
    const segs = 2 + Math.floor(rand() * 4);
    for (let k = 0; k < segs; k++) { a += (rand() - 0.5) * 1.4; x += Math.cos(a) * (6 + rand() * 16); y += Math.sin(a) * (6 + rand() * 16); g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}

// ------------------------------------------------------------------ the canal

// A strip of painted ice, LOOP metres tall, that repeats up the sheet.
export const LOOP = 8;
export function makeIce(k, dpr) {
  const wm = HALF * 2 + BANK * 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(wm * k * dpr); c.height = Math.ceil(LOOP * k * dpr);
  const g = c.getContext('2d'); g.scale(dpr * k, dpr * k);   // now in metres, y down
  const rand = seeded(23);
  g.fillStyle = GLAZE; g.fillRect(0, 0, wm, LOOP);
  // the ice: a pale wash with long horizontal strokes, the way Delft painters did water
  g.fillStyle = 'rgba(60, 96, 176, 0.11)'; g.fillRect(BANK, 0, HALF * 2, LOOP);
  for (let i = 0; i < 46; i++) {
    const y = rand() * LOOP, x = BANK + rand() * HALF * 2 * 0.8, len = 0.3 + rand() * 1.4;
    brush(g, [[x, y], [x + len * 0.5, y + (rand() - 0.5) * 0.04], [Math.min(BANK + HALF * 2 - 0.05, x + len), y]], 0.02 + rand() * 0.02, MID, 0.25 + rand() * 0.25, rand);
  }
  // the banks: snow, hatched in the shade, with reeds
  for (const side of [0, 1]) {
    const x0 = side ? BANK + HALF * 2 : 0;
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x0, 0, BANK, LOOP);
    for (let y = 0; y < LOOP; y += 0.09) {
      const edge = side ? x0 : x0 + BANK;
      const len = 0.08 + rand() * 0.18;
      brush(g, [[edge, y], [side ? edge + len : edge - len, y + 0.05]], 0.012, MID, 0.4, rand);
    }
    for (let k2 = 0; k2 < 3; k2++) {
      const ry = rand() * LOOP, rx = x0 + BANK * (0.25 + rand() * 0.5);
      for (let q = 0; q < 5; q++) {
        const lean = (rand() - 0.5) * 0.18;
        brush(g, [[rx + q * 0.025, ry + 0.25], [rx + q * 0.025 + lean, ry - 0.05 - rand() * 0.15]], 0.014, COBALT, 0.8, rand);
      }
    }
  }
  // the edges of the sheet
  brush(g, [[BANK, 0], [BANK, LOOP]], 0.035, COBALT, 0.9, rand);
  brush(g, [[BANK + HALF * 2, 0], [BANK + HALF * 2, LOOP]], 0.035, COBALT, 0.9, rand);
  return c;
}

// The house, painted once per size: blue twelve-foot, white eight, manganese four, white button.
export function makeHouse(k, dpr) {
  const r = (HOUSE + 0.1) * k, s = Math.ceil(r * 2 * dpr);
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cx = r, cy = r, rand = seeded(9);
  const disc = (rad) => { const p = new Path2D(); p.arc(cx, cy, rad, 0, TAU); return p; };
  wash(g, disc(HOUSE * k), COBALT, 0.62);
  // hatching on the twelve-foot so it reads as painted, not printed
  g.save(); g.clip(disc(HOUSE * k));
  for (let i = -r; i < r; i += 3.2) brush(g, [[cx - r, cy + i], [cx + r, cy + i + r * 0.12]], 0.9, COBALT, 0.25, rand);
  g.restore();
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(disc(1.22 * k)); g.restore();
  g.fillStyle = 'rgba(60, 96, 176, 0.11)'; g.fill(disc(1.22 * k));
  wash(g, disc(0.61 * k), MANG, 0.55);
  g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(disc(0.15 * k)); g.restore();
  g.fillStyle = 'rgba(60, 96, 176, 0.11)'; g.fill(disc(0.15 * k));
  brushRing(g, cx, cy, HOUSE * k, 2.2, COBALT, 1, rand);
  brushRing(g, cx, cy, 1.22 * k, 1.6, COBALT, 0.9, rand);
  brushRing(g, cx, cy, 0.61 * k, 1.5, MANG, 0.9, rand);
  brushRing(g, cx, cy, 0.15 * k, 1.2, COBALT, 0.9, rand);
  return c;
}

// ------------------------------------------------------------------ stones

export function drawStone(g, x, y, r, team, ang, alpha = 1, ghost = false) {
  const col = team === 0 ? COBALT : MANG;
  g.save(); g.globalAlpha = alpha; g.translate(x, y);
  if (ghost) {
    g.setLineDash([r * 0.35, r * 0.3]); g.strokeStyle = col; g.lineWidth = Math.max(1.2, r * 0.16);
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); g.restore(); return;
  }
  // shadow on the ice
  g.fillStyle = 'rgba(27, 54, 131, 0.18)'; g.beginPath(); g.ellipse(r * 0.12, r * 0.18, r * 1.05, r * 1.0, 0, 0, TAU); g.fill();
  // yours are pale granite with a cobalt band; theirs are dark manganese
  const dark = team === 1;
  g.fillStyle = dark ? MANG : GLAZE; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  if (!dark) { g.fillStyle = COBALT; g.globalAlpha = alpha * 0.16; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }
  g.globalAlpha = alpha;
  g.lineWidth = Math.max(1.4, r * 0.22); g.strokeStyle = dark ? '#3a1f33' : col;
  g.beginPath(); g.arc(0, 0, r - g.lineWidth / 2, 0, TAU); g.stroke();
  if (dark) { g.strokeStyle = 'rgba(244,240,228,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * 0.62, 0, TAU); g.stroke(); }
  // the handle
  g.rotate(ang);
  const hc = dark ? GLAZE : col;
  g.fillStyle = hc; g.strokeStyle = hc;
  g.beginPath(); g.arc(0, 0, r * 0.28, 0, TAU); g.fill();
  g.lineCap = 'round'; g.lineWidth = Math.max(1.6, r * 0.26);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r * 0.7); g.stroke();
  g.restore();
}

// a skip's broom, laid on the ice as the mark to aim at
export function drawBroom(g, x, y, s, team, wob = 0) {
  const col = team === 0 ? COBALT : MANG;
  g.save(); g.translate(x, y); g.rotate(wob);
  g.strokeStyle = col; g.lineCap = 'round';
  g.lineWidth = Math.max(1.4, s * 0.09);
  g.beginPath(); g.moveTo(0, s * 0.1); g.lineTo(0, s * 1.15); g.stroke();
  g.fillStyle = col; g.globalAlpha = 0.85;
  g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.16, 0, 0, TAU); g.fill();
  g.globalAlpha = 1; g.strokeStyle = GLAZE; g.lineWidth = 1;
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * s * 0.1, -s * 0.1); g.lineTo(i * s * 0.11, s * 0.1); g.stroke(); }
  g.restore();
}

// the two sweepers' brooms, scrubbing ahead of the stone
export function drawSweepers(g, x, y, r, dir, on, t, team) {
  const col = team === 0 ? COBALT : MANG;
  const ux = Math.cos(dir), uy = Math.sin(dir), px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const phase = Math.sin(t * 26 + side) * (on ? 1 : 0.15);
    const ahead = r * (on ? 2.2 : 2.8);
    const bx = x + ux * ahead + px * (side * r * 0.8 + phase * r * 0.9);
    const by = y + uy * ahead + py * (side * r * 0.8 + phase * r * 0.9);
    g.save(); g.translate(bx, by); g.rotate(dir + Math.PI / 2);
    g.globalAlpha = on ? 0.95 : 0.55;
    g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, r * 0.75, r * 0.26, 0, 0, TAU); g.fill();
    g.strokeStyle = col; g.lineWidth = Math.max(1.2, r * 0.14); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(side * r * 1.4, r * 1.9); g.stroke();
    g.restore();
  }
}

// snow on the ice: little dabs, thinner where it has been swept
export function drawSnow(g, p, X, Y, k, rand) {
  const n = Math.round(p.r * p.r * 60);
  g.save();
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU, q = Math.sqrt(rand()) * p.r;
    const keep = rand();
    if (keep > p.d) continue;
    const x = X(p.x + Math.cos(a) * q), y = Y(p.y + Math.sin(a) * q);
    g.globalAlpha = 0.25 + 0.5 * (1 - q / p.r);
    g.fillStyle = rand() < 0.5 ? '#ffffff' : MID;
    g.beginPath(); g.arc(x, y, (0.012 + rand() * 0.02) * k, 0, TAU); g.fill();
  }
  g.restore();
}

export { TAU, T, HOUSE, R, HALF, HOG, BACK, END_Y };
