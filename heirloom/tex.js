// Heirloom — procedural textures: walnut, oak, brass wear, paper, printed and written things.
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function makeNoise(seed) {
  const r = rng(seed), P = new Float32Array(256 * 256);
  for (let i = 0; i < P.length; i++) P[i] = r();
  const at = (x, y) => P[(y & 255) * 256 + (x & 255)];
  const sm = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  n.fbm = (x, y, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += n(x * f, y * f) * a; f *= 2; a *= 0.5; } return v; };
  return n;
}
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const lerp = (a, b, t) => a + (b - a) * t;

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

// Long grain along u. Returns { map, bump } canvases.
export function woodCanvases({ size = 512, seed = 3, dark, mid, light, freq = 34, warp = 1, pores = 0.35, figure = 0.5 }) {
  const n = makeNoise(seed), w = size, h = size;
  const col = canvas(w, h), bmp = canvas(w, h);
  const cg = col.getContext('2d'), bg = bmp.getContext('2d');
  const ci = cg.createImageData(w, h), bi = bg.createImageData(w, h);
  const D = hex(dark), M = hex(mid), L = hex(light);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h;
    // tileable-ish: warp from fbm on a torus-free domain (texture repeats, edges are hidden by uv scale)
    const wv = n.fbm(u * 3, v * 9, 4) - 0.5;
    const g = (v * freq + wv * warp * 6 + Math.sin(u * 6.283 * 2 + v * 4) * figure * 0.6);
    const ring = 0.5 + 0.5 * Math.sin(g * 6.283);
    const ringS = Math.pow(ring, 2.2);
    const pore = n(u * 420, v * 60) > 0.78 ? pores : 0;
    const streak = n.fbm(u * 1.5, v * 40, 3);
    let t = 0.2 + ringS * 0.45 + (streak - 0.5) * 0.5 + (n.fbm(u * 0.8, v * 2.5, 2) - 0.5) * 0.5 - pore * 0.4;
    t = Math.max(0, Math.min(1, t));
    const k = (y * w + x) * 4;
    const a = t < 0.5 ? D : M, b = t < 0.5 ? M : L, tt = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    ci.data[k] = lerp(a[0], b[0], tt); ci.data[k + 1] = lerp(a[1], b[1], tt); ci.data[k + 2] = lerp(a[2], b[2], tt); ci.data[k + 3] = 255;
    const bv = 150 + ringS * 50 - pore * 160 + streak * 30;
    bi.data[k] = bi.data[k + 1] = bi.data[k + 2] = bv; bi.data[k + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); bg.putImageData(bi, 0, 0);
  return { col, bmp };
}
export function woodTextures(opts) {
  const { col, bmp } = woodCanvases(opts);
  return { map: tex(col, { repeat: true }), bump: tex(bmp, { srgb: false, repeat: true }), col };
}

// Brass: patina blotches in colour, polish and scratches in roughness.
export function brassTextures(seed = 7) {
  const n = makeNoise(seed), s = 256, r = rng(seed);
  const col = canvas(s, s), rough = canvas(s, s);
  const cg = col.getContext('2d'), rg = rough.getContext('2d');
  const ci = cg.createImageData(s, s), ri = rg.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const f = n.fbm(x / 40, y / 40, 4), k = (y * s + x) * 4;
    const pat = Math.max(0, f - 0.55) * 2.2;
    ci.data[k] = 255 - pat * 70; ci.data[k + 1] = 232 - pat * 40; ci.data[k + 2] = 190 - pat * 10; ci.data[k + 3] = 255;
    const rv = 70 + f * 70 + pat * 90;
    ri.data[k] = ri.data[k + 1] = ri.data[k + 2] = rv; ri.data[k + 3] = 255;
  }
  cg.putImageData(ci, 0, 0); rg.putImageData(ri, 0, 0);
  rg.strokeStyle = 'rgba(30,30,30,.55)'; rg.lineWidth = 0.7;
  for (let i = 0; i < 90; i++) { const x = r() * s, y = r() * s, a = r() * 6.28, l = 6 + r() * 30; rg.beginPath(); rg.moveTo(x, y); rg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); rg.stroke(); }
  return { map: tex(col, { repeat: true }), rough: tex(rough, { srgb: false, repeat: true }) };
}

// Brushed aluminium (roughness streaks)
export function brushedTexture(seed = 11) {
  const n = makeNoise(seed), s = 256, c = canvas(s, s), g = c.getContext('2d'), im = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = 90 + n(x / 90, y * 2.3) * 90; const k = (y * s + x) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0);
  return tex(c, { srgb: false, repeat: true });
}

// Fibrous paper
export function paperCanvas(w, h, base = '#efe3c6', seed = 5) {
  const c = canvas(w, h), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 60; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,90,50' : '255,250,235'},${0.04 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(110,70,20,.28)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  return c;
}
export const toTex = (c, o) => tex(c, o);

// --- specific prints ------------------------------------------------------

export function lidMarquetry(walnut, holly) {
  const s = 1024, c = canvas(s, Math.round(s * 0.7)), g = c.getContext('2d'), W = c.width, H = c.height;
  g.drawImage(walnut, 0, 0, W, H);
  const pat = g.createPattern(holly, 'repeat');
  // stringing border
  g.strokeStyle = pat; g.lineWidth = 7; g.strokeRect(34, 34, W - 68, H - 68);
  g.lineWidth = 3; g.strokeRect(52, 52, W - 104, H - 104);
  g.strokeStyle = 'rgba(20,10,4,.6)'; g.lineWidth = 1; g.strokeRect(30.5, 30.5, W - 61, H - 61); g.strokeRect(37.5, 37.5, W - 75, H - 75);
  // compass star, alternating light and shaded segments
  const cx = W / 2, cy = H / 2, R = H * 0.3, r = R * 0.18;
  const pts = 8;
  for (let i = 0; i < pts * 2; i++) {
    const big = i % 2 === 0, a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2, rr = big ? R : R * 0.55;
    const a1 = a - Math.PI / (pts * 2), a2 = a + Math.PI / (pts * 2);
    for (const side of [0, 1]) {
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      const ab = side ? a2 : a1; g.lineTo(cx + Math.cos(ab) * r * 1.6, cy + Math.sin(ab) * r * 1.6); g.closePath();
      g.fillStyle = pat; g.fill();
      if (side) { g.fillStyle = big ? 'rgba(70,40,15,.38)' : 'rgba(70,40,15,.55)'; g.fill(); }
      g.strokeStyle = 'rgba(25,12,4,.55)'; g.lineWidth = 1.2; g.stroke();
    }
  }
  g.beginPath(); g.arc(cx, cy, R * 1.12, 0, 7); g.strokeStyle = pat; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.arc(cx, cy, R * 1.12, 0, 7); g.strokeStyle = 'rgba(25,12,4,.5)'; g.lineWidth = 1; g.stroke();
  // corner fans
  for (const [x, y, a0] of [[52, 52, 0], [W - 52, 52, Math.PI / 2], [W - 52, H - 52, Math.PI], [52, H - 52, Math.PI * 1.5]]) {
    for (let i = 0; i < 5; i++) {
      const a = a0 + (i / 5) * Math.PI / 2, b = a0 + ((i + 1) / 5) * Math.PI / 2;
      g.beginPath(); g.moveTo(x, y); g.arc(x, y, 70, a, b); g.closePath(); g.fillStyle = pat; g.fill();
      if (i % 2) { g.fillStyle = 'rgba(70,40,15,.4)'; g.fill(); }
      g.strokeStyle = 'rgba(25,12,4,.5)'; g.lineWidth = 1; g.stroke();
    }
  }
  return tex(c);
}

const FELL = '"IM Fell English", Georgia, serif';
const FELLSC = '"IM Fell English SC", Georgia, serif';
const TYPE = '"Courier Prime", "Courier New", monospace';
const HAND = '"Gochi Hand", "Comic Sans MS", cursive';
const PIX = '"Silkscreen", monospace';
const PIX2 = '"Tiny5", monospace';

export function dialPlate() {
  const s = 512, c = canvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#e9dcbb'; g.fillRect(0, 0, s, s);
  const gr = g.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(120,90,40,.25)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // hole k at φ = φs + 30k°, φ measured CCW from +x as seen from above; on the texture (top face, u→+x, v→+z), screen y = +z = -sin
  const PHS = -55 * Math.PI / 180, R = s / 2 * (0.092 / 0.135);
  for (let k = 1; k <= 10; k++) {
    const a = PHS + k * Math.PI / 6, x = s / 2 + Math.cos(a) * R, y = s / 2 - Math.sin(a) * R;
    g.font = `bold 44px ${TYPE}`; g.fillText(String(k % 10), x, y + 2);
  }
  g.font = `600 22px ${FELLSC}`; g.fillStyle = '#5b1712';
  return tex(c);
}
export function dialCap() {
  const s = 256, c = canvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#efe4c8'; g.fillRect(0, 0, s, s);
  g.strokeStyle = '#5b1712'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
  g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 30px ${FELLSC}`; g.fillText('Exchange', 128, 96);
  g.font = `bold 50px ${TYPE}`; g.fillText('ELM', 128, 148);
  g.font = `22px ${TYPE}`; g.fillText('— 1944 —', 128, 192);
  return tex(c);
}

export function telegram() {
  const w = 640, h = 400, c = paperCanvas(w, h, '#eadcb3', 21), g = c.getContext('2d');
  g.fillStyle = '#6b2a1a'; g.font = `600 34px ${FELLSC}`; g.textAlign = 'center'; g.fillText('Telegram', w / 2, 52);
  g.fillStyle = 'rgba(107,42,26,.8)'; g.fillRect(40, 66, w - 80, 2);
  g.font = `16px ${TYPE}`; g.textAlign = 'left'; g.fillText('No. 2911     HANDED IN 23.10     4 APR 1944', 44, 92);
  // pasted tape strips
  const strips = ['TO MRS R HAYES', 'NIGHT EXCHANGE STOP', 'YOUR POSITION IS ASSIGNED', 'TELL NO ONE WHAT YOU HEAR STOP'];
  strips.forEach((t, i) => {
    const y = 128 + i * 58; g.fillStyle = '#f6f0dc'; g.fillRect(40, y - 26, w - 80, 40);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(40, y + 14, w - 80, 2);
    g.fillStyle = '#1f1712'; g.font = `bold 26px ${TYPE}`; g.fillText(t, 56, y + 2);
  });
  return tex(c);
}
export function pencil(text, w = 640, h = 400, x = 380, y = 350, size = 58, rot = -0.08) {
  const c = canvas(w, h), g = c.getContext('2d');
  g.save(); g.translate(x, y); g.rotate(rot);
  g.font = `${size}px ${HAND}`; g.textAlign = 'center'; g.fillStyle = 'rgba(40,40,52,.85)';
  for (let i = 0; i < 3; i++) { g.globalAlpha = 0.45; g.fillText(text, i * 0.8, i * 0.6); }
  g.restore();
  return tex(c);
}
export function edithNote() {
  const w = 512, h = 360, c = paperCanvas(w, h, '#f1e7cf', 31), g = c.getContext('2d');
  g.fillStyle = '#2b1d12'; g.textAlign = 'left';
  g.font = `italic 24px ${FELL}`; g.fillText('Hallam Street, ten minutes', 36, 54); g.fillText('past four, 3rd May 1889', 36, 84);
  g.font = `italic 30px ${FELL}`; g.fillText('To whoever has my box', 36, 150); g.fillText('after me —', 36, 188);
  g.globalAlpha = 0.45; for (let i = 0; i < 4; i++) { g.fillRect(36, 228 + i * 26, 300 + (i * 57) % 120, 2); }
  g.globalAlpha = 1; g.font = `italic 28px ${FELL}`; g.fillText('E. M.', 360, 330);
  return tex(c);
}
export function cassetteLabel() {
  const w = 512, h = 320, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#2a2622'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f2ead6'; g.fillRect(24, 20, w - 48, 200);
  const stripes = ['#d4621d', '#e59a2b', '#7a3b1b'];
  stripes.forEach((s, i) => { g.fillStyle = s; g.fillRect(24, 150 + i * 14, w - 48, 14); });
  g.fillStyle = '#1d2f6b'; g.font = `38px ${HAND}`; g.fillText('A  ·  for Mum', 44, 70);
  g.font = `30px ${HAND}`; g.fillText('love, June  \'77', 230, 128);
  g.fillStyle = '#2a2622'; g.font = `bold 20px ${TYPE}`; g.fillText('C60', 430, 46);
  // window
  g.fillStyle = '#18130f'; g.beginPath(); g.roundRect(120, 236, 272, 64, 28); g.fill();
  g.fillStyle = '#4a3324'; g.beginPath(); g.ellipse(196, 268, 46, 24, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(316, 268, 30, 18, 0, 0, 7); g.fill();
  return tex(c);
}
export function scrawl() {
  const w = 512, h = 300, c = canvas(w, h), g = c.getContext('2d');
  g.translate(w / 2, h / 2); g.rotate(-0.06);
  g.fillStyle = 'rgba(18,18,24,.92)'; g.textAlign = 'center';
  g.font = `52px ${HAND}`; g.fillText('PHONE PIN =', 0, -64);
  g.font = `46px ${HAND}`; g.fillText('my nans name', 0, -8);
  g.font = `34px ${HAND}`; g.fillText('(its on her tape)', 0, 44);
  g.font = `46px ${HAND}`; g.fillText('— D.', 120, 104);
  return tex(c);
}
export function clockFace() {
  const s = 512, c = canvas(s, s), g = c.getContext('2d');
  g.fillStyle = '#f1ead8'; g.fillRect(0, 0, s, s);
  const gr = g.createRadialGradient(256, 256, 40, 256, 256, 256); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(140,110,60,.3)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.translate(256, 256);
  g.strokeStyle = '#2a1d12';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2, big = i % 5 === 0;
    g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(Math.sin(a) * 236, -Math.cos(a) * 236); g.lineTo(Math.sin(a) * (big ? 208 : 222), -Math.cos(a) * (big ? 208 : 222)); g.stroke();
  }
  const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  g.fillStyle = '#2a1d12'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `44px ${FELL}`;
  R.forEach((t, i) => { const a = i / 12 * Math.PI * 2; g.save(); g.translate(Math.sin(a) * 168, -Math.cos(a) * 168); g.rotate(a); g.fillText(t, 0, 2); g.restore(); });
  g.font = `italic 26px ${FELL}`; g.fillText('E. Marlow', 0, -72); g.font = `20px ${FELLSC}`; g.fillText('Hallam St.', 0, 78);
  return tex(c);
}
export function makerPlate() {
  const w = 512, h = 256, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#c9a050'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(60,35,10,.8)'; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32);
  g.fillStyle = 'rgba(55,30,8,.92)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `64px ${FELLSC}`; g.fillText('E. Marlow', w / 2, 100);
  g.font = `italic 40px ${FELL}`; g.fillText('fecit · 1889', w / 2, 170);
  return tex(c);
}
// phone keypad (on the base top face) and screen
export const PHONE_KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
export function phoneKeyTex(k) {
  const c = canvas(128, 96), g = c.getContext('2d');
  g.fillStyle = '#3b4048'; g.fillRect(0, 0, 128, 96);
  const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 96);
  g.fillStyle = '#e9f3ff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold 52px ${TYPE}`; g.fillText(k[0], k[1] ? 42 : 64, 50);
  if (k[1]) { g.font = `bold 22px ${TYPE}`; g.fillStyle = '#9fd0ff'; g.fillText(k[1], 92, 52); }
  return tex(c);
}
export function phoneScreen(mode, data = '') {
  const w = 256, h = 320, c = canvas(w, h), g = c.getContext('2d');
  if (mode === 'off') { g.fillStyle = '#0d1114'; g.fillRect(0, 0, w, h); return c; }
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#bfe0ef'); gr.addColorStop(1, '#8fc0d8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b3550'; g.fillRect(0, 0, w, 34);
  g.fillStyle = '#e8f6ff'; g.font = `16px ${PIX}`; g.textBaseline = 'middle'; g.fillText('▮▮▮▯', 10, 18); g.textAlign = 'right'; g.fillText('16:38', w - 10, 18);
  g.textAlign = 'center'; g.fillStyle = '#102236';
  if (mode === 'pin' || mode === 'wrong') {
    g.font = `22px ${PIX}`; g.fillText(mode === 'wrong' ? 'WRONG PIN' : 'ENTER PIN', w / 2, 96);
    g.fillStyle = '#f3fbff'; g.fillRect(40, 140, w - 80, 56); g.strokeStyle = '#1b3550'; g.lineWidth = 3; g.strokeRect(40, 140, w - 80, 56);
    g.fillStyle = '#102236'; g.font = `34px ${PIX}`; g.fillText((data.replace(/./g, '*') + '____').slice(0, 4).split('').join(' '), w / 2, 170);
    g.font = `16px ${PIX2}`; g.fillText('DANNY\'S PHONE', w / 2, 262);
  } else if (mode === 'ok') {
    g.font = `22px ${PIX}`; g.fillText('DRAFTS (1)', w / 2, 70);
    g.textAlign = 'left'; g.font = `17px ${PIX2}`;
    ['ok so nan gave me', 'the box bc mum said', 'it was junk. i broke', 'the little clock', 'when i was 9...'].forEach((l, i) => g.fillText(l, 18, 116 + i * 30));
    g.textAlign = 'center'; g.fillStyle = '#1b3550'; g.fillRect(0, h - 40, w, 40); g.fillStyle = '#e8f6ff'; g.font = `16px ${PIX}`; g.fillText('READ', w / 2, h - 20);
  }
  return c;
}
export function phoneLogo() {
  const c = canvas(256, 96), g = c.getContext('2d'); g.fillStyle = '#aeb4bb'; g.fillRect(0, 0, 256, 96);
  g.fillStyle = '#3d434b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 34px ${PIX}`; g.fillText('MOBO', 128, 50);
  return tex(c);
}

// soft star used for glints
export function glintTex() {
  const s = 128, c = canvas(s, s), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,245,215,1)'); gr.addColorStop(0.15, 'rgba(255,220,150,.55)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  g.globalCompositeOperation = 'lighter';
  for (const [w, h] of [[120, 3], [3, 120]]) { const l = g.createRadialGradient(64, 64, 0, 64, 64, 60); l.addColorStop(0, 'rgba(255,240,200,.9)'); l.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = l; g.fillRect(64 - w / 2, 64 - h / 2, w, h); }
  return tex(c);
}
