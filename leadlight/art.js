// Leadlight: everything painted. Dark glass, lead came, and light that adds.
import { DX, DY } from './game.js';

export const LIGHT = { 1: '#ff4d5e', 2: '#3be88a', 4: '#5a8cff', 3: '#ffd23f', 6: '#42ecf0', 5: '#e66cff', 7: '#fff2d2' };
export const PANE = {
  1: ['#f0364d', '#8e1026'], 2: ['#1fc46e', '#0b6b3c'], 4: ['#4574f5', '#1a3aa0'],
  3: ['#f6c431', '#a9700a'], 6: ['#2bd0de', '#0b7a8e'], 5: ['#b955e8', '#68209a'],
};
const LEAD = '#0c0a10', LEAD_HI = '#4b4658', BRASS = '#c19a4b', BRASS_D = '#6e5321';
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- textures

function noiseCanvas(n, seed, blobs) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d');
  let a = seed;
  const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  for (let i = 0; i < blobs; i++) {
    const px = r() * n, py = r() * n, rad = 6 + r() * 30, dark = r() < .5;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, rad);
      g.addColorStop(0, dark ? 'rgba(0,0,20,.16)' : 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px + ox - rad, py + oy - rad, rad * 2, rad * 2);
    }
  }
  // seeds and streaks, as in old rolled glass
  for (let i = 0; i < 26; i++) {
    const px = r() * n, py = r() * n, L = 8 + r() * 26, ang = r() * TAU;
    x.strokeStyle = r() < .5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.14)'; x.lineWidth = .8 + r();
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(ang) * L * .6, py + Math.sin(ang) * L * .4, px + Math.cos(ang) * L, py + Math.sin(ang) * L); x.stroke();
  }
  for (let i = 0; i < 18; i++) { x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(r() * n, r() * n, .6 + r() * 1.1, 0, TAU); x.fill(); }
  return c;
}
function stoneCanvas() {
  const w = 96, h = 48, c = document.createElement('canvas'); c.width = w; c.height = h * 2;
  const x = c.getContext('2d');
  let a = 7; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  for (let row = 0; row < 2; row++) {
    const off = row ? w / 2 : 0;
    for (let k = -1; k < 2; k++) {
      const bx = k * w + off, by = row * h, l = 52 + r() * 14;
      x.fillStyle = `hsl(${32 + r() * 10},${9 + r() * 6}%,${l * .62}%)`;
      x.fillRect(bx, by, w, h);
      for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${r() < .5 ? '255,245,225' : '0,0,0'},${.03 + r() * .05})`; x.fillRect(bx + r() * w, by + r() * h, 2 + r() * 8, 1 + r() * 2); }
      x.fillStyle = 'rgba(255,240,210,.14)'; x.fillRect(bx, by, w, 2);
    }
    x.fillStyle = 'rgba(8,6,6,.85)'; x.fillRect(0, row * h, w, 2);
    for (const k of [0, 1, 2]) x.fillRect(k * w + off - 1, row * h, 2, h);
    x.fillRect(off + w - 1, row * h, 2, h);
  }
  return c;
}
let TEX = null;
export function textures(ctx) {
  if (!TEX) TEX = { glass: ctx.createPattern(noiseCanvas(160, 11, 70), 'repeat'), glass2: ctx.createPattern(noiseCanvas(160, 5, 40), 'repeat'), stone: ctx.createPattern(stoneCanvas(), 'repeat') };
  return TEX;
}

// ---------------------------------------------------------------- the window's outline

// pointed top over a rectangle. x, y: top-left of the rectangle; cap: height of the point
export function archPath(ctx, x, y, w, h, cap) {
  const m = x + w / 2;
  ctx.moveTo(x, y + h); ctx.lineTo(x, y);
  ctx.bezierCurveTo(x, y - cap * .72, m - w * .2, y - cap * .86, m, y - cap);
  ctx.bezierCurveTo(m + w * .2, y - cap * .86, x + w, y - cap * .72, x + w, y);
  ctx.lineTo(x + w, y + h); ctx.closePath();
}

// ---------------------------------------------------------------- pieces

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function rivet(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r);
  g.addColorStop(0, '#f1d58e'); g.addColorStop(1, BRASS_D);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

// a loose or leaded-in piece of glass, centred on (cx, cy), tile size s
export function drawPiece(ctx, p, cx, cy, s, o = {}) {
  const { lift = 0, alpha = 1, ang = null, glow = 0 } = o;
  ctx.save();
  ctx.globalAlpha = alpha;
  const t = s * .84, x0 = cx - t / 2, y0 = cy - t / 2 - lift * s * .08;
  if (lift) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = s * .3; ctx.shadowOffsetY = s * .14; }
  // tile
  roundRect(ctx, x0, y0, t, t, s * .09);
  ctx.fillStyle = p.k === 'filter' ? '#10131f' : '#1d2338'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save(); roundRect(ctx, x0, y0, t, t, s * .09); ctx.clip();
  if (p.k === 'filter') {
    const [a, b] = PANE[p.c];
    const g = ctx.createLinearGradient(x0, y0, x0 + t, y0 + t); g.addColorStop(0, a); g.addColorStop(1, b);
    ctx.fillStyle = g; ctx.fillRect(x0, y0, t, t);
    // quarries
    ctx.strokeStyle = 'rgba(8,6,12,.55)'; ctx.lineWidth = Math.max(1, s * .025);
    ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(cx, y0); ctx.lineTo(x0 + t, cy); ctx.lineTo(cx, y0 + t); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.moveTo(x0 + t * .12, y0 + t * .1); ctx.lineTo(x0 + t * .52, y0 + t * .1); ctx.lineTo(x0 + t * .1, y0 + t * .5); ctx.closePath(); ctx.fill();
    if (glow) { ctx.fillStyle = `rgba(255,255,255,${.25 * glow})`; ctx.fillRect(x0, y0, t, t); }
  } else {
    // a mirror is a strip of silvered glass on the diagonal
    const a = ang === null ? (p.o === 0 ? -Math.PI / 4 : Math.PI / 4) : ang;
    ctx.translate(cx, cy - lift * s * .08); ctx.rotate(a);
    const L = t * 1.5, th = s * (p.k === 'split' ? .15 : .2);
    const g = ctx.createLinearGradient(0, -th, 0, th);
    if (p.k === 'split') { g.addColorStop(0, 'rgba(235,242,255,.85)'); g.addColorStop(.5, 'rgba(150,180,215,.45)'); g.addColorStop(1, 'rgba(235,242,255,.85)'); }
    else { g.addColorStop(0, '#fbfdff'); g.addColorStop(.45, '#a9bad0'); g.addColorStop(1, '#6d7e98'); }
    ctx.fillStyle = g; ctx.fillRect(-L / 2, -th, L, th * 2);
    ctx.strokeStyle = LEAD; ctx.lineWidth = Math.max(1.2, s * .035); ctx.strokeRect(-L / 2, -th, L, th * 2);
    if (p.k === 'split') {
      ctx.setLineDash([s * .06, s * .08]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1, s * .03);
      ctx.beginPath(); ctx.moveTo(-L / 2, 0); ctx.lineTo(L / 2, 0); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1, s * .025);
      ctx.beginPath(); ctx.moveTo(-L / 2, -th * .45); ctx.lineTo(L / 2, -th * .45); ctx.stroke();
    }
  }
  ctx.restore();
  // lead edge, and brass pins where it cannot be lifted
  roundRect(ctx, x0, y0, t, t, s * .09);
  ctx.lineWidth = Math.max(2, s * .06); ctx.strokeStyle = p.lock ? BRASS_D : LEAD; ctx.stroke();
  if (p.lock) {
    ctx.lineWidth = Math.max(1, s * .025); ctx.strokeStyle = BRASS; roundRect(ctx, x0 + s * .02, y0 + s * .02, t - s * .04, t - s * .04, s * .07); ctx.stroke();
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) rivet(ctx, cx + dx * t * .4, cy + dy * t * .4 - lift * s * .08, Math.max(1.6, s * .05));
  } else {
    // a pull of lead along the top, so loose glass looks loose
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x0 + s * .08, y0 + 1, t - s * .16, Math.max(1.5, s * .03));
  }
  ctx.restore();
}

export function drawWall(ctx, x, y, s) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + s, y + s); g.addColorStop(0, '#4a463f'); g.addColorStop(1, '#2a2723');
  ctx.fillStyle = g; ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, s * .03);
  ctx.beginPath(); ctx.moveTo(x, y + s * .5); ctx.lineTo(x + s, y + s * .5); ctx.moveTo(x + s * .35, y); ctx.lineTo(x + s * .35, y + s * .5); ctx.moveTo(x + s * .7, y + s * .5); ctx.lineTo(x + s * .7, y + s); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,215,.12)'; ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + s, y + 1); ctx.moveTo(x + 1, y); ctx.lineTo(x + 1, y + s); ctx.stroke();
  ctx.restore();
}

// the lamp: a brass lantern with a flame in the colour it throws
export function drawLamp(ctx, f, x, y, s, time) {
  const cx = x + s / 2, cy = y + s / 2;
  drawWall(ctx, x, y, s);
  const col = LIGHT[f.c];
  const fl = 1 + Math.sin(time * 7 + f.x * 3 + f.y) * .06;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * .55);
  g.addColorStop(0, col); g.addColorStop(.5, col + '88'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, s * .55 * fl, 0, TAU); ctx.fill(); ctx.restore();
  // brass ring and flame
  ctx.beginPath(); ctx.arc(cx, cy, s * .27, 0, TAU); ctx.fillStyle = '#17120c'; ctx.fill();
  ctx.lineWidth = Math.max(2, s * .06); ctx.strokeStyle = BRASS; ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, s * .15 * fl, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.globalAlpha = .75; ctx.beginPath(); ctx.arc(cx, cy, s * .07, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  // the nozzle points the way the light goes
  const dx = DX[f.d], dy = DY[f.d];
  ctx.fillStyle = BRASS; ctx.strokeStyle = LEAD; ctx.lineWidth = Math.max(1, s * .03);
  ctx.beginPath();
  const bx = cx + dx * s * .27, by = cy + dy * s * .27, tx = cx + dx * s * .5, ty = cy + dy * s * .5, px = -dy * s * .13, py = dx * s * .13;
  ctx.moveTo(bx + px, by + py); ctx.lineTo(tx + px * .45, ty + py * .45); ctx.lineTo(tx - px * .45, ty - py * .45); ctx.lineTo(bx - px, by - py); ctx.closePath(); ctx.fill(); ctx.stroke();
}

// a roundel that wants one colour. The ring says what it wants, the middle what it has.
export function drawTarget(ctx, f, got, x, y, s, time, done) {
  const cx = x + s / 2, cy = y + s / 2, r = s * .36;
  const want = LIGHT[f.c], have = got ? LIGHT[got] || '#fff' : null;
  // halo
  if (done) {
    const g = ctx.createRadialGradient(cx, cy, r * .4, cx, cy, s * .95);
    g.addColorStop(0, want + 'cc'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .75 + Math.sin(time * 4) * .12; ctx.fillStyle = g; ctx.fillRect(x - s * .5, y - s * .5, s * 2, s * 2); ctx.restore();
  }
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fillStyle = '#0d0f1a'; ctx.fill();
  // the inner glass
  const ir = r * .78;
  ctx.beginPath(); ctx.arc(cx, cy, ir, 0, TAU);
  if (have) { const g = ctx.createRadialGradient(cx - ir * .3, cy - ir * .3, 0, cx, cy, ir); g.addColorStop(0, '#fff'); g.addColorStop(.35, have); g.addColorStop(1, have); ctx.fillStyle = g; }
  else ctx.fillStyle = want + '30';
  ctx.fill();
  // the wanted colour, as a ring of beads
  const nb = 12;
  for (let i = 0; i < nb; i++) {
    const a = i / nb * TAU + (done ? time * .6 : 0);
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * .93, cy + Math.sin(a) * r * .93, Math.max(1.8, s * .045), 0, TAU);
    ctx.fillStyle = want; ctx.globalAlpha = done ? 1 : .9; ctx.fill(); ctx.globalAlpha = 1;
  }
  ctx.lineWidth = Math.max(2, s * .06); ctx.strokeStyle = LEAD; ctx.beginPath(); ctx.arc(cx, cy, ir, 0, TAU); ctx.stroke();
  ctx.lineWidth = Math.max(1, s * .025); ctx.strokeStyle = LEAD_HI; ctx.beginPath(); ctx.arc(cx, cy, r * 1.04, 0, TAU); ctx.stroke();
  if (have && got !== f.c) {   // wrong light: a slash through it
    ctx.strokeStyle = 'rgba(12,10,16,.85)'; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(cx - ir * .55, cy + ir * .55); ctx.lineTo(cx + ir * .55, cy - ir * .55); ctx.stroke();
  }
}

// ---------------------------------------------------------------- the rose

export function drawRose(ctx, cx, cy, R, targets, time, win) {
  const n = Math.max(3, targets.length);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(win ? time * .25 : 0);
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = '#0d1020'; ctx.fill();
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU - Math.PI / 2 - Math.PI / n * 0, a1 = (i + 1) / n * TAU - Math.PI / 2;
    const t = targets[i], on = t && t.on;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R * .92, a0, a1); ctx.closePath();
    ctx.fillStyle = on ? LIGHT[t.c] : t ? LIGHT[t.c] + '26' : '#161a2c'; ctx.fill();
    if (on) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, R * .1, 0, 0, R * 1.1); g.addColorStop(0, LIGHT[t.c] + 'aa'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fill(); ctx.restore();
    }
    // a petal in each wedge
    ctx.save(); ctx.beginPath(); ctx.arc(Math.cos((a0 + a1) / 2) * R * .6, Math.sin((a0 + a1) / 2) * R * .6, R * .2, 0, TAU);
    ctx.fillStyle = on ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.05)'; ctx.fill(); ctx.restore();
  }
  ctx.lineWidth = Math.max(1.5, R * .07); ctx.strokeStyle = LEAD;
  for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, R * .92, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * .24, 0, TAU); ctx.fillStyle = win ? '#fff2d2' : '#1b1f33'; ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.lineWidth = Math.max(2, R * .09); ctx.strokeStyle = BRASS_D; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
}

// ---------------------------------------------------------------- beams

export function drawBeams(ctx, segs, g, time) {
  const { bx, by, s } = g;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'butt';
  for (const pass of [0, 1]) {
    for (const q of segs) {
      const cx = bx + (q.x + .5) * s, cy = by + (q.y + .5) * s;
      const ex = cx + DX[q.side] * s * .5, ey = cy + DY[q.side] * s * .5;
      const col = LIGHT[q.m] || '#fff';
      if (pass === 0) { ctx.strokeStyle = col; ctx.globalAlpha = .2; ctx.lineWidth = s * .46; }
      else { ctx.strokeStyle = col; ctx.globalAlpha = .9; ctx.lineWidth = s * .13; }
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    }
  }
  // a hot white core
  ctx.globalAlpha = .55; ctx.strokeStyle = '#fff'; ctx.lineWidth = s * .045;
  for (const q of segs) {
    const cx = bx + (q.x + .5) * s, cy = by + (q.y + .5) * s;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + DX[q.side] * s * .5, cy + DY[q.side] * s * .5); ctx.stroke();
  }
  // motes riding the light
  ctx.globalAlpha = .9; ctx.fillStyle = '#fff';
  segs.forEach((q, i) => {
    const k = (time * .8 + i * .37) % 1;
    const cx = bx + (q.x + .5) * s, cy = by + (q.y + .5) * s;
    ctx.beginPath(); ctx.arc(cx + DX[q.side] * s * .5 * k, cy + DY[q.side] * s * .5 * k, s * .028, 0, TAU); ctx.fill();
  });
  ctx.restore();
}
