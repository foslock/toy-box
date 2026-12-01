// Moving Day — painted canvas textures (no image files)
import * as THREE from 'three';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const R = (a, b) => a + (b - a) * rnd();

function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rep = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function speckle(g, w, h, n, col, a0, a1, s0 = 1, s1 = 2) {
  for (let i = 0; i < n; i++) { g.globalAlpha = R(a0, a1); g.fillStyle = col; const s = R(s0, s1); g.fillRect(R(0, w), R(0, h), s, s); }
  g.globalAlpha = 1;
}
function mottle(g, w, h, col, n = 60, a = 0.05) {
  for (let i = 0; i < n; i++) {
    const x = R(0, w), y = R(0, h), r = R(w * 0.05, w * 0.25);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = R(a * 0.3, a); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    // wrap
    for (const [dx, dy] of [[w, 0], [-w, 0], [0, h], [0, -h]]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  g.globalAlpha = 1;
}

function plaster(base, dark = 'rgba(80,60,40,1)', light = 'rgba(255,250,235,1)') {
  const [c, g] = canvas(256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  mottle(g, 256, 256, dark, 40, 0.035); mottle(g, 256, 256, light, 40, 0.06);
  speckle(g, 256, 256, 1600, '#000', 0.02, 0.06); speckle(g, 256, 256, 900, '#fff', 0.03, 0.08);
  return tex(c);
}
// dado wall: lower 1 m one colour, rail, upper another (texture is 2 m tall, mapped 1 tile = 2 m)
function dado(lo, hi, rail) {
  const [c, g] = canvas(256); g.fillStyle = hi; g.fillRect(0, 0, 256, 256);
  g.fillStyle = lo; g.fillRect(0, 128, 256, 128);
  g.fillStyle = rail; g.fillRect(0, 122, 256, 9); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 131, 256, 3);
  mottle(g, 256, 256, 'rgba(60,40,30,1)', 40, 0.04); speckle(g, 256, 256, 1600, '#000', 0.02, 0.05);
  const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function planks(cols, w = 512) {
  const [c, g] = canvas(w); const n = 6, ph = w / n;
  for (let r = 0; r < n; r++) {
    let x = -R(0, w);
    while (x < w) {
      const L = R(w * 0.45, w * 1.1); const col = cols[Math.floor(R(0, cols.length))];
      g.fillStyle = col; g.fillRect(x, r * ph, L, ph);
      for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(60,35,15,${R(0.05, 0.14)})`; g.lineWidth = R(0.6, 1.6); g.beginPath();
        const y0 = r * ph + R(2, ph - 2); g.moveTo(x, y0); g.bezierCurveTo(x + L * 0.3, y0 + R(-4, 4), x + L * 0.6, y0 + R(-4, 4), x + L, y0 + R(-3, 3)); g.stroke(); }
      g.fillStyle = 'rgba(30,18,8,.55)'; g.fillRect(x, r * ph, 2, ph);
      // wrap the plank across the seam
      if (x + L > w) { g.save(); g.translate(-w, 0); g.fillStyle = col; g.fillRect(x, r * ph, L, ph); g.restore(); }
      x += L;
    }
    g.fillStyle = 'rgba(30,18,8,.6)'; g.fillRect(0, r * ph, w, 2);
  }
  speckle(g, w, w, 2000, '#2a1a0a', 0.03, 0.1);
  return tex(c);
}
function tiles(a, b, grout, n = 4, checker = true) {
  const [c, g] = canvas(256); const s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = checker ? ((i + j) % 2 ? a : b) : a; g.fillRect(i * s, j * s, s, s);
    g.fillStyle = `rgba(${R(0, 1) > 0.5 ? '255,255,255' : '0,0,0'},${R(0.02, 0.07)})`; g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = grout; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(256, i * s); g.stroke(); }
  speckle(g, 256, 256, 900, '#000', 0.03, 0.07);
  return tex(c);
}
function kraft(base = '#b98a55') {
  const [c, g] = canvas(256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(90,55,20,${0.05 + (i % 8 ? 0 : 0.04)})`; g.fillRect(0, i, 256, 2); }
  for (let i = 0; i < 600; i++) { g.strokeStyle = `rgba(${R(0, 1) > 0.5 ? '70,40,15' : '230,200,150'},${R(0.08, 0.2)})`; g.lineWidth = R(0.4, 1); g.beginPath();
    const x = R(0, 256), y = R(0, 256); g.moveTo(x, y); g.lineTo(x + R(-8, 8), y + R(-3, 3)); g.stroke(); }
  mottle(g, 256, 256, 'rgba(80,45,15,1)', 30, 0.1);
  return tex(c);
}
function bricks(base = '#9a4a32', mortar = '#c8b49a', withWindows = false) {
  const [c, g] = canvas(512); g.fillStyle = mortar; g.fillRect(0, 0, 512, 512);
  const bh = 512 / 24, bw = bh * 2.6;
  for (let r = 0; r < 24; r++) for (let x = (r % 2) * -bw / 2; x < 512; x += bw) {
    const l = R(-14, 14); g.fillStyle = shade(base, l); g.fillRect(x + 1.5, r * bh + 1.5, bw - 3, bh - 3);
  }
  speckle(g, 512, 512, 3000, '#000', 0.03, 0.12);
  if (withWindows) {
    // 4 m tile: two sash windows per storey
    for (const [x, y] of [[60, 40], [310, 40], [60, 300], [310, 300]]) {
      g.fillStyle = '#e9e1cf'; g.fillRect(x - 10, y - 10, 162, 202);
      const sky = g.createLinearGradient(0, y, 0, y + 180); sky.addColorStop(0, '#f3c98d'); sky.addColorStop(1, '#5b4a5e');
      g.fillStyle = sky; g.fillRect(x, y, 142, 182);
      if (R(0, 1) > 0.55) { g.fillStyle = 'rgba(255,214,140,.85)'; g.fillRect(x, y, 142, 182); }
      g.fillStyle = '#e9e1cf'; g.fillRect(x, y + 86, 142, 10); g.fillRect(x + 66, y, 10, 182);
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 10, y + 192, 162, 10);
      if (R(0, 1) > 0.4) { g.fillStyle = R(0, 1) > 0.5 ? '#c96a4a' : '#6d8a8e'; g.fillRect(x, y, 142, 26 + R(0, 40)); }
    }
  }
  return tex(c);
}
function noiseTex(base, n = 4000, dark = '#000', light = '#fff') {
  const [c, g] = canvas(256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  mottle(g, 256, 256, 'rgba(0,0,0,1)', 30, 0.08);
  speckle(g, 256, 256, n, dark, 0.05, 0.2); speckle(g, 256, 256, n / 2, light, 0.04, 0.12);
  return tex(c);
}
function slabs() {
  const [c, g] = canvas(256); g.fillStyle = '#a9a39a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = shade('#aaa49a', R(-10, 10)); g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
  speckle(g, 256, 256, 3000, '#000', 0.04, 0.14);
  return tex(c);
}
function ticking() {
  const [c, g] = canvas(128); g.fillStyle = '#ece4d2'; g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 16) { g.fillStyle = 'rgba(70,90,130,.55)'; g.fillRect(x, 0, 4, 128); g.fillStyle = 'rgba(70,90,130,.25)'; g.fillRect(x + 7, 0, 2, 128); }
  speckle(g, 128, 128, 500, '#000', 0.03, 0.08);
  return tex(c);
}
function cabinet() {
  const [c, g] = canvas(256); g.fillStyle = '#d9cdb2'; g.fillRect(0, 0, 256, 256);
  // top band is the worktop edge (texture spans 1 m vertically, 0.92 counter)
  g.fillStyle = '#6f7d74'; g.fillRect(0, 0, 256, 22);
  g.strokeStyle = 'rgba(60,45,30,.45)'; g.lineWidth = 3;
  g.strokeRect(10, 40, 108, 200); g.strokeRect(138, 40, 108, 200);
  g.fillStyle = '#8f8a7a'; g.fillRect(100, 60, 8, 34); g.fillRect(148, 60, 8, 34);
  mottle(g, 256, 256, 'rgba(60,45,30,1)', 20, 0.06);
  return tex(c);
}
export function shade(hex, l) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, r + l)); gg = Math.max(0, Math.min(255, gg + l)); b = Math.max(0, Math.min(255, b + l));
  return `rgb(${r|0},${gg|0},${b|0})`;
}

// a hand-lettered label (marker on paper), returned as a texture
export function labelTex(text, { w = 256, h = 128, bg = '#d9373a', fg = '#fff6e8', font = '64px "Sedgwick Ave", "Nanum Pen Script", sans-serif', round = 18, border, rot = 0 } = {}) {
  const [c, g] = canvas(w, h);
  if (bg) { g.fillStyle = bg; rr(g, 4, 4, w - 8, h - 8, round); g.fill(); }
  if (border) { g.strokeStyle = border; g.lineWidth = 6; rr(g, 10, 10, w - 20, h - 20, round - 6); g.stroke(); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(w / 2, h / 2 + 4); g.rotate(rot);
  const lines = text.split('\n'); const lh = parseInt(font, 10) * 0.95;
  lines.forEach((ln, i) => g.fillText(ln, 0, (i - (lines.length - 1) / 2) * lh));
  g.restore();
  speckle(g, w, h, 300, '#000', 0.02, 0.06);
  const t = tex(c, false); return t;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// a box texture: kraft with tape and a marker word
export function boxTex(word, base = '#b98a55') {
  const [c, g] = canvas(256); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) { g.strokeStyle = `rgba(${R(0, 1) > 0.5 ? '70,40,15' : '230,200,150'},${R(0.08, 0.2)})`; g.lineWidth = R(0.4, 1); g.beginPath();
    const x = R(0, 256), y = R(0, 256); g.moveTo(x, y); g.lineTo(x + R(-8, 8), y + R(-3, 3)); g.stroke(); }
  g.fillStyle = 'rgba(214,190,140,.75)'; g.fillRect(0, 0, 256, 46);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 8, 256, 6);
  if (word) { g.fillStyle = '#1d1a1a'; g.font = '58px "Sedgwick Ave", "Nanum Pen Script", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(128, 150); g.rotate(-0.06); g.fillText(word, 0, 0); g.restore(); }
  return tex(c, false);
}
export function cerealTex() {
  const [c, g] = canvas(128, 192);
  const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#f2b134'); gr.addColorStop(1, '#e0762c'); g.fillStyle = gr; g.fillRect(0, 0, 128, 192);
  g.fillStyle = '#fff6e0'; g.beginPath(); g.ellipse(64, 120, 46, 30, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 14; i++) { g.fillStyle = '#c98a2d'; g.beginPath(); g.ellipse(R(28, 100), R(104, 136), 7, 5, R(0, 3), 0, 7); g.fill(); }
  g.fillStyle = '#7b2b1e'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.fillText('OATY', 64, 44); g.fillText('RINGS', 64, 74);
  return tex(c, false);
}
export function vanTex() {
  const [c, g] = canvas(512, 256); g.fillStyle = '#f1ece1'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#2f5d8a'; g.fillRect(0, 150, 512, 26); g.fillStyle = '#e07b39'; g.fillRect(0, 176, 512, 8);
  g.fillStyle = '#2f5d8a'; g.font = '54px "Sedgwick Ave", sans-serif'; g.textAlign = 'center'; g.fillText('SMALL MOVES', 256, 100);
  g.font = '24px "Courier Prime", monospace'; g.fillText('no job too big', 256, 136);
  speckle(g, 512, 256, 800, '#000', 0.02, 0.05);
  return tex(c, false);
}
export function skyTex() {
  const [c, g] = canvas(16, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#6f86b4'); gr.addColorStop(0.35, '#b7a7c0'); gr.addColorStop(0.5, '#f3c48f'); gr.addColorStop(0.56, '#f6dcb0'); gr.addColorStop(1, '#8a7f86');
  g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
  const t = tex(c, false); return t;
}

// material table, keyed by the level's static material names. tile = metres per texture repeat
export function makeMaterials() {
  const M = {};
  const std = (map, tile, extra = {}) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.88, metalness: 0, ...extra }); m.userData.tile = tile; return m; };
  M.wood = std(planks(['#a7774a', '#9b6c41', '#b4825a', '#8f6038']), 1.2);
  M.boards = std(planks(['#8a6a4f', '#7d5f45', '#977659', '#73543a']), 1.4);
  M.plaster = std(dado('#b9c4b4', '#efe3cc', '#f6efe0'), 2);
  M.paint2 = std(plaster('#e6d7a8'), 2);
  M.paint4 = std(dado('#3f5f57', '#e8dcc2', '#d8cdb3'), 2);
  M.paint5 = std(plaster('#f1e6d2'), 2);
  M.stair = std(plaster('#e2cfb0'), 2.5);
  M.ceil = std(plaster('#fbf5ea'), 2);
  M.door = std(plaster('#f2ede2'), 2);
  M.mattress = std(ticking(), 0.5);
  M.kraft = std(kraft(), 0.6);
  M.tile = std(tiles('#e9e3d3', '#6f8f8a', '#cfc6b3', 4), 1.2);
  M.checker = std(tiles('#ece5d5', '#2b2a2a', '#9c9486', 4), 1.4);
  M.counter = std(cabinet(), 1);
  M.table = std(planks(['#c79a63', '#b88b56']), 0.8);
  M.dark = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1 });
  M.stone = std(slabs(), 1.2);
  M.scale = std(noiseTex('#7d8a7a', 2500), 1, { metalness: 0.3, roughness: 0.6 });
  M.asphalt = std(noiseTex('#4b4a4c', 6000, '#000', '#999'), 2.5);
  M.pave = std(slabs(), 1.6);
  M.brick = std(bricks(), 1.5);
  M.terrace = std(bricks('#8c4a36', '#c8b49a', true), 4);
  M.terrace2 = std(bricks('#a7664a', '#cdbb9f', true), 4);
  M.house = std(bricks('#7b4a3e', '#c8b49a', true), 4);
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xdde9ee, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.16, depthWrite: false });
  return M;
}
