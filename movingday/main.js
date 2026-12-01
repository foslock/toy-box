// Moving Day — renderer, input, interface, tutorial
import * as THREE from 'three';
import { World, dirOf } from './world.js';
import { makeLevel, LEVELS, KINDS } from './levels.js';
import { makeMaterials, labelTex, skyTex, shade } from './tex.js';
import { buildItem } from './props.js';
import { Sound } from './sound.js';

const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo'), DEBUG = Q.has('debug');
const $ = (id) => document.getElementById(id);
const canvas = $('cv');
let TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
document.body.classList.toggle('touch', TOUCH);

// ------------------------------------------------------------------ save
const SAVE_KEY = 'movingday.v1';
let save = { reached: 0, tut: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh */ }
const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };

// ------------------------------------------------------------------ three
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEMO });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.75 : 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.03, 260);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xfff0dc, 0x6d5444, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd29a, 3.4); sun.castShadow = true;
sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const bulb = new THREE.PointLight(0xffcf96, 5, 0, 1.4); scene.add(bulb);
let M; // materials, made after fonts load
const sound = new Sound();

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 82 : w / h < 1.2 ? 76 : 68;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ------------------------------------------------------------------ level building
let world = null, levelIdx = 0, levelGroup = null, itemMeshes = new Map(), doorViews = [], anims = [], dusts = [], dialTex = null, dialCtx = null, lastKg = -1;
let skyDome = null;
const glassViewTex = {};

function worldUVBox(s, mat) {
  const w = s.max[0] - s.min[0], h = s.max[1] - s.min[1], d = s.max[2] - s.min[2];
  const c = [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2];
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const tile = mat.userData.tile || 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + c[0], y = pos.getY(i) + c[1], z = pos.getZ(i) + c[2];
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    let u, v;
    if (Math.abs(nx) > 0.5) { u = nx > 0 ? -z : z; v = y; }
    else if (Math.abs(ny) > 0.5) { u = x; v = ny > 0 ? -z : z; }
    else { u = nz > 0 ? x : -x; v = y; }
    uv.setXY(i, u / tile, v / tile);
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...c);
  return m;
}

function viewTex(bright) {
  const k = bright ? 'b' : 'v';
  if (glassViewTex[k]) return glassViewTex[k];
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#9fb4d4'); gr.addColorStop(0.55, '#ffd9a0'); gr.addColorStop(1, '#f6c27e');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#e8a36a'; g.beginPath(); g.arc(180, 150, 26, 0, 7); g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1;
  // rooftops and a tree
  g.fillStyle = bright ? '#c9967a' : '#7d5e57';
  let x = 0; while (x < 256) { const w = 30 + Math.random() * 40, h = 40 + Math.random() * 50; g.fillRect(x, 256 - h, w, h); g.beginPath(); g.moveTo(x, 256 - h); g.lineTo(x + w / 2, 256 - h - 18); g.lineTo(x + w, 256 - h); g.fill(); x += w; }
  g.fillStyle = bright ? '#8fa070' : '#4e6045'; g.beginPath(); g.arc(60, 170, 40, 0, 7); g.arc(95, 150, 34, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; glassViewTex[k] = t; return t;
}

function makeDoorView(s) {
  const w = s.max[0] - s.min[0], h = s.max[1] - s.min[1], d = s.max[2] - s.min[2];
  const mat = new THREE.MeshStandardMaterial({ color: 0xf0ebe0, roughness: 0.6 });
  const knob = new THREE.MeshStandardMaterial({ color: 0xc9a64a, metalness: 0.7, roughness: 0.3 });
  const leaves = s.double ? [[s.min[0], w / 2, 1], [s.max[0], w / 2, -1]] : [[s.min[0], w, 1]];
  const views = [];
  for (const [hx, lw, dir] of leaves) {
    const pivot = new THREE.Group(); pivot.position.set(hx, s.min[1], (s.min[2] + s.max[2]) / 2);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.01, h - 0.01, d), mat); leaf.position.set(dir * lw / 2, h / 2, 0); leaf.castShadow = leaf.receiveShadow = true;
    pivot.add(leaf);
    for (const [py, ph] of [[0.72, 0.5], [0.28, 0.32]]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(lw * 0.66, h * ph * 0.7, 0.012), new THREE.MeshStandardMaterial({ color: 0xe4ddce, roughness: 0.7 }));
      for (const sz of [1, -1]) { const p = pn.clone(); p.position.set(dir * lw / 2, h * py, sz * (d / 2 + 0.004)); pivot.add(p); } }
    for (const sz of [1, -1]) { const kn = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), knob); kn.position.set(dir * (lw - 0.09), h * 0.47, sz * (d / 2 + 0.04)); pivot.add(kn); }
    levelGroup.add(pivot);
    views.push({ pivot, dir });
  }
  return { s, views, t: 0 };
}

function addPackBox(box) {
  const kr = M.kraft;
  const [x0, y0, z0] = box.min, [x1, y1, z1] = box.max;
  const top = y1, w = x1 - x0, d = z1 - z0;
  const flap = (len, wid, px, pz, ry, tilt) => {
    const g = new THREE.Group(); g.position.set(px, top, pz); g.rotation.y = ry;
    const h = new THREE.Group(); h.rotation.x = tilt; g.add(h);
    const m = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.01, len), kr); m.position.set(0, 0, len / 2); m.castShadow = m.receiveShadow = true; h.add(m);
    levelGroup.add(g);
  };
  flap(d * 0.5, w + 0.08, (x0 + x1) / 2, z1 + 0.04, 0, -0.5);
  flap(d * 0.5, w + 0.08, (x0 + x1) / 2, z0 - 0.04, Math.PI, -0.5);
  flap(w * 0.5, d + 0.08, x1 + 0.04, (z0 + z1) / 2, Math.PI / 2, -0.4);
  flap(w * 0.5, d + 0.08, x0 - 0.04, (z0 + z1) / 2, -Math.PI / 2, -0.4);
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: labelTex('PACK\nME', { bg: null, fg: '#1d1a1a', font: '54px "Sedgwick Ave", sans-serif', rot: -0.08 }), transparent: true, roughness: 0.9 }));
  lbl.position.set((x0 + x1) / 2, y0 + (top - y0) * 0.5, z1 + 0.045); levelGroup.add(lbl);
}

function dial() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; dialCtx = c.getContext('2d');
  dialTex = new THREE.CanvasTexture(c); dialTex.colorSpace = THREE.SRGBColorSpace;
  return dialTex;
}
function drawDial(kg, need) {
  const g = dialCtx; if (!g) return;
  g.fillStyle = '#f1ead8'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#2b2622'; g.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, max = 400;
  for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; g.lineWidth = 3; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); g.stroke();
    g.fillStyle = '#2b2622'; g.font = 'bold 17px "Courier Prime", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i * 50), 128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); }
  const an = a0 + (a1 - a0) * (need / max); g.lineWidth = 10; g.strokeStyle = '#c8322f'; g.beginPath(); g.arc(128, 128, 108, an, a1); g.stroke();
  g.fillStyle = '#2b2622'; g.font = 'bold 20px "Courier Prime", monospace'; g.fillText('KG', 128, 178);
  const v = a0 + (a1 - a0) * Math.min(1.04, kg / max);
  g.strokeStyle = '#c8322f'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(v) * 96, 128 + Math.sin(v) * 96); g.stroke();
  g.fillStyle = '#2b2622'; g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill();
  dialTex.needsUpdate = true;
}

const DECOR = {
  bedroom(add) {
    ghost(add, [-3, 1.5, -2.6], 'x', 0.9, 0.7); ghost(add, [-0.8, 1.7, -4], 'z', 1.1, 0.6); ghost(add, [3, 1.6, 1.8], 'x', 0.5, 0.7);
    pendant(add, 0, 2.7, 0);
  },
  kitchen(add) {
    ghost(add, [-3, 1.6, -4.6], 'x', 0.8, 0.5); ghost(add, [1.5, 2.2, 3], 'z', 0.4, 0.4);
    pendant(add, 0, 3.4, -1.5);
    // a sink in the counter
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.4), new THREE.MeshStandardMaterial({ color: 0xbfc4c6, metalness: 0.6, roughness: 0.3 })); s.position.set(-2.7, 0.93, 1.5); add(s);
    const ledge = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.06), new THREE.MeshBasicMaterial({ color: 0x3a2c22 })); ledge.position.set(0, 1.38, -5.99); add(ledge);
  },
  stairwell(add) {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 9), new THREE.MeshBasicMaterial({ color: 0xfff1d6 })); sky.rotation.x = Math.PI / 2; sky.position.set(0, 6.98, -3.5); add(sky);
    // stubs of the old banister and stair stringers
    const wd = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.7 });
    for (const z of [-1.0, -4.5]) for (let x = -1.9; x <= 1.9; x += 0.95) { if (Math.abs(x) < 0.4) continue; const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, z === -1 ? 0.25 : 0.2, 0.05), wd); p.position.set(x, (z === -1 ? 0 : -1.5) + 0.1, z + (z === -1 ? 0.04 : -0.04)); p.castShadow = true; add(p); }
    for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.3), wd); st.position.set(-1.89, -2.6 - i * 0.6, -1.6 - i * 0.45); st.rotation.z = 0.2; add(st); }
    pendant(add, 0, 7, -7.5, 4);
  },
  lobby(add) {
    const tex = dial(); drawDial(0, 250);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0x332a20, emissiveIntensity: 0.25 }));
    d.position.set(2.1, 2.0, -8.98); add(d);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.03, 8, 40), new THREE.MeshStandardMaterial({ color: 0xb08d4c, metalness: 0.7, roughness: 0.3 })); rim.position.copy(d.position); add(rim);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.38), new THREE.MeshStandardMaterial({ map: labelTex('250 kg holds\nthe door', { w: 320, h: 128, bg: '#f4eedf', fg: '#231d19', font: '40px "Nanum Pen Script", cursive', round: 4, rot: 0.03 }), roughness: 0.9 }));
    sign.position.set(2.1, 1.4, -8.97); add(sign);
    // pigeonholes on the east wall
    const wd = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.7 });
    const ph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 1.6), wd); ph.position.set(3.85, 1.6, -3); add(ph);
    for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.4), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf4eedf : 0xd8c9a8 })); l.position.set(3.69, 1.3 + (i % 3) * 0.3, -3.5 + Math.floor(i / 3) * 0.9); add(l); }
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), new THREE.MeshStandardMaterial({ color: 0x8a3b2c, roughness: 1 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.005, 1.0); add(mat);
    pendant(add, 0, 4, -3); pendant(add, 0, 4, -7);
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshStandardMaterial({ map: labelTex('PORTER', { w: 256, h: 96, bg: '#231d19', fg: '#e9dcc0', font: 'bold 44px "Courier Prime", monospace', round: 6 }), roughness: 0.8 }));
    hatch.rotation.y = Math.PI / 2; hatch.position.set(-2.49, 1.85, -1.9); add(hatch);
  },
  street(add) {
    const pole = new THREE.MeshStandardMaterial({ color: 0x2c3330, roughness: 0.6, metalness: 0.3 });
    for (const z of [2, -16, -34, -52]) for (const x of [-5.4, 5.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.5, 8), pole); p.position.set(x, 2.25, z + (x > 0 ? 9 : 0)); p.castShadow = true; add(p);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc070, emissiveIntensity: 0.6 })); l.position.set(x - Math.sign(x) * 0.15, 4.5, z + (x > 0 ? 9 : 0)); add(l);
    }
    const trunk = new THREE.MeshStandardMaterial({ color: 0x5a4434, roughness: 0.9 }), leaf = new THREE.MeshStandardMaterial({ color: 0x6e7f43, roughness: 0.85 }), leaf2 = new THREE.MeshStandardMaterial({ color: 0x8a8a45, roughness: 0.85 });
    for (const [x, z] of [[-5.6, -6], [5.8, -24], [-5.8, -40], [5.6, 5]]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 3, 8), trunk); t.position.set(x, 1.5, z); t.castShadow = true; add(t);
      for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + Math.random() * 0.5, 0), i % 2 ? leaf : leaf2); b.position.set(x + (Math.random() - 0.5) * 1.6, 3.4 + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.6); b.castShadow = true; add(b); }
    }
    const line = new THREE.MeshBasicMaterial({ color: 0xe9e1c8 });
    for (let z = 10; z > -60; z -= 4) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 2), line); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.003, z); add(l); }
    // the front door you came out of, and parked cars far off
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshStandardMaterial({ color: 0x2f4a3e, roughness: 0.6 })); door.position.set(0, 1.3, 11.99); door.rotation.y = Math.PI; add(door);
    const carCols = [0x8a3b2c, 0x3d5a73, 0xc9b27c];
    [[-3.6, -22], [3.7, -30], [-3.6, -48]].forEach(([x, z], i) => { const c = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 4), new THREE.MeshStandardMaterial({ color: carCols[i], roughness: 0.5 })); b.position.y = 0.55; const t = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 2.2), new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.2 })); t.position.set(0, 1.15, -0.2); c.add(b, t); c.position.set(x, 0, z); c.traverse((o) => { o.castShadow = true; }); add(c); });
  },
  home(add) {
    pendant(add, 1.5, 3.2, 1.5);
  },
};
function addTable(s) {
  const top = { min: [s.min[0], s.max[1] - 0.05, s.min[2]], max: [...s.max] };
  const me = worldUVBox(top, M.table); me.castShadow = me.receiveShadow = true; levelGroup.add(me);
  const lm = new THREE.MeshStandardMaterial({ color: 0x8a5f36, roughness: 0.7 });
  for (const x of [s.min[0] + 0.07, s.max[0] - 0.07]) for (const z of [s.min[2] + 0.07, s.max[2] - 0.07]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, s.max[1] - 0.05, 0.06), lm); l.position.set(x, (s.max[1] - 0.05) / 2, z); l.castShadow = true; levelGroup.add(l);
  }
}
function ghost(add, p, axis, w, h) {
  // a paler patch where a picture used to hang
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: 0xfff7e6, transparent: true, opacity: 0.35, roughness: 1, depthWrite: false }));
  m.position.set(...p);
  if (axis === 'x') { m.rotation.y = p[0] > 0 ? -Math.PI / 2 : Math.PI / 2; m.position.x += p[0] > 0 ? -0.005 : 0.005; }
  else { m.rotation.y = p[2] > 0 ? Math.PI : 0; m.position.z += p[2] > 0 ? -0.005 : 0.005; }
  add(m);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: 0x555555 })); nail.position.copy(m.position); nail.position.y += h * 0.42; add(nail);
}
function pendant(add, x, y, z, len = 0.5) {
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, len, 4), new THREE.MeshBasicMaterial({ color: 0x222222 })); cord.position.set(x, y - len / 2, z); add(cord);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); b.position.set(x, y - len - 0.04, z); add(b);
}

function buildLevel(i) {
  if (levelGroup) { scene.remove(levelGroup); levelGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  levelGroup = new THREE.Group(); scene.add(levelGroup);
  itemMeshes = new Map(); doorViews = []; anims = []; dusts = []; dialCtx = null; lastKg = -1;
  levelIdx = i;
  const L = makeLevel(i);
  world = new World(L);
  const add = (o) => levelGroup.add(o);
  for (const s of world.statics) {
    if (s.door) { doorViews.push(makeDoorView(s)); continue; }
    if (s.glass) {
      const w = s.max[0] - s.min[0], d = s.max[2] - s.min[2], h = s.max[1] - s.min[1];
      const thinX = w < d; const c = [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2, (s.min[2] + s.max[2]) / 2];
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(thinX ? d : w, h), M.glass); pane.position.set(...c); if (thinX) pane.rotation.y = Math.PI / 2; add(pane);
      const out = thinX ? Math.sign(c[0] - L.start.p[0]) : Math.sign(c[2] - L.start.p[2]);
      const view = new THREE.Mesh(new THREE.PlaneGeometry((thinX ? d : w) * 3, h * 3), new THREE.MeshBasicMaterial({ map: viewTex(s.bright), fog: false }));
      view.position.set(c[0] + (thinX ? out * 1.2 : 0), c[1], c[2] + (thinX ? 0 : out * 1.2)); view.rotation.y = thinX ? (out > 0 ? -Math.PI / 2 : Math.PI / 2) : (out > 0 ? Math.PI : 0); add(view);
      const fm = new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.6 });
      const L2 = thinX ? d : w;
      for (const [a, b, ww, hh] of [[0, h / 2, L2 + 0.1, 0.07], [0, -h / 2, L2 + 0.14, 0.09], [-L2 / 2, 0, 0.07, h], [L2 / 2, 0, 0.07, h], [0, 0, 0.04, h]]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(thinX ? 0.08 : ww, hh, thinX ? ww : 0.08), fm);
        f.position.set(c[0] + (thinX ? 0 : a), c[1] + b, c[2] + (thinX ? a : 0)); f.castShadow = true; add(f);
      }
      continue;
    }
    if (s.m === 'table') { addTable(s); continue; }
    const mat = M[s.m] || M.plaster;
    const me = worldUVBox(s, mat);
    me.castShadow = !s.skylight; me.receiveShadow = true;
    add(me);
  }
  if (L.box) addPackBox(L.box);
  for (const it of world.items) {
    const g = buildItem(it); add(g); itemMeshes.set(it.id, g);
    if (Math.abs(it.home.pos[1] - it.half[1] * it.s) < 0.02 && !L.roofless && it.kind !== 'door') {
      const dm = new THREE.Mesh(new THREE.PlaneGeometry(it.half[0] * 2 * it.s, it.half[2] * 2 * it.s), new THREE.MeshBasicMaterial({ color: 0x3b2a1c, transparent: true, opacity: 0, depthWrite: false }));
      dm.rotation.x = -Math.PI / 2; dm.position.set(it.home.pos[0], 0.004, it.home.pos[2]); add(dm); dusts.push({ it, dm });
    }
  }
  DECOR[L.id]?.(add);
  // light
  const sb = L.light || {};
  const center = L.outdoor ? new THREE.Vector3(0, 0, -6) : new THREE.Vector3(0, 0, -1);
  const sd = new THREE.Vector3(...(sb.sun || [5, 8, 3])).normalize();
  sun.target.position.copy(center); sun.position.copy(center).addScaledVector(sd, 40);
  const r = L.outdoor ? 34 : 14;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 100 }); sun.shadow.camera.updateProjectionMatrix();
  sun.intensity = L.outdoor ? 2.6 : L.roofless ? 2.8 : 4.2;
  hemi.intensity = L.outdoor ? 1.25 : L.roofless ? 1.1 : 1.35;
  hemi.color.set(L.outdoor ? 0xf4d9c0 : 0xfff0dc); hemi.groundColor.set(L.outdoor ? 0x7a6050 : 0xa08670);
  const top = L.id === 'stairwell' ? [0, 2.9, -7.5] : L.id === 'kitchen' ? [0, 2.75, -1.5] : L.id === 'lobby' ? [0, 2.6, -4] : L.id === 'home' ? [1.5, 2.6, 1.5] : [0, 2.0, 0];
  bulb.position.set(...top); bulb.intensity = L.outdoor ? 0 : L.id === 'stairwell' ? 10 : L.roofless ? 2 : L.id === 'lobby' ? 7 : 4;
  if (L.outdoor || L.roofless) {
    if (!skyDome) { const t = skyTex(); skyDome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); }
    scene.add(skyDome); scene.fog = new THREE.Fog(0xe9c6a2, 30, 140);
  } else { if (skyDome) scene.remove(skyDome); scene.fog = new THREE.Fog(0x3a2a20, 14, 46); }
  scene.background = new THREE.Color(L.outdoor || L.roofless ? 0xe9c6a2 : 0x1d1612);
  sound.setOutdoor?.(!!(L.outdoor || L.roofless));
  camY = world.eye()[1];
  progressT = 0; hintsShown = 0; noteUntil = 0;
  buildInv();
}

// ------------------------------------------------------------------ interface
let mode = 'title', camY = 0;
const ui = { note: $('note'), toast: $('toast'), aim: $('aimtag'), cross: $('cross') };
let noteUntil = 0, toastT = 0, progressT = 0, hintsShown = 0, tutStep = -1, tutLook = 0, playTime = 0;
const stats = { packed: 0, falls: 0, small: null, big: null };

function note(html, { step, sig = '— the movers', dur = 0, skip } = {}) {
  ui.note.innerHTML = (step ? `<span class="step">${step}</span>` : '') + html + (sig ? `<span class="sig">${sig}</span>` : '') + (skip ? '<button type="button" id="skipTut">skip the lesson</button>' : '');
  ui.note.classList.remove('hide');
  noteUntil = dur ? clock + dur : Infinity;
  const sk = $('skipTut'); if (sk) sk.onclick = (e) => { e.stopPropagation(); endTutorial(); };
}
function hideNote() { ui.note.classList.add('hide'); noteUntil = 0; }
function toast(t, dur = 2.2) { ui.toast.textContent = t; ui.toast.classList.add('on'); toastT = dur; $('live').textContent = t; }

function buildInv() {
  const L = world.level;
  $('roomtag').innerHTML = `<span>${L.n}</span> · ${L.title}`;
  const list = world.items.filter((x) => x.sticker);
  $('inv').hidden = !list.length;
  $('invList').innerHTML = list.map((x) => `<li data-id="${x.id}"><i></i>${x.name}</li>`).join('');
  updateInv(true);
}
let invSig = '';
function updateInv(force) {
  const L = world.level, list = world.items.filter((x) => x.sticker);
  const done = (x) => !!(L.id === 'street' ? x.inVan : x.state === 'packed');
  let n = 0; for (const x of list) if (done(x)) n++;
  const ex = $('invExtra');
  let extra = '';
  if (L.id === 'lobby') { const kg = world.state.kg || 0; extra = `<div class="kg">Scale: <b>${Math.round(kg)}</b> / ${L.need} kg</div><div class="meter"><i style="width:${Math.min(100, kg / L.need * 100)}%"></i></div>`; }
  if (L.id === 'street') extra = `<div>${world.state.inVan ? '☑' : '☐'} You, in the back</div>`;
  const sig = list.map((x) => done(x) ? 1 : 0).join('') + extra;
  if (sig === invSig && !force) return; invSig = sig;
  $('invCount').textContent = `${n}/${list.length}`;
  for (const li of $('invList').children) { const x = world.byId[li.dataset.id]; li.classList.toggle('done', done(x)); }
  ex.hidden = !extra; ex.innerHTML = extra;
}

// ------------------------------------------------------------------ tutorial (room 1)
const TUT = [
  { id: 'look', html: () => TOUCH ? 'Drag your right thumb across the screen to look around.' : 'Click the room, then move the mouse to look around.' },
  { id: 'walk', html: () => TOUCH ? 'Walk over to the shoebox on the bed. Push with your left thumb.' : 'Walk over to the shoebox on the bed with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>.' },
  { id: 'grab', html: () => TOUCH ? 'Point at the shoebox and press <b>Grab</b>.' : 'Point at the shoebox and click to pick it up.' },
  { id: 'big', html: () => `Things stay the size they look. Look at the far wall, then ${TOUCH ? 'press <b>Grab</b>' : 'click'} to let go.` },
  { id: 'small', html: () => 'Big, isn\'t it. Pick it up again, look down at the floor by your feet, and let go.' },
  { id: 'pack', html: () => 'Anything with a red <b>TO VAN</b> sticker goes in the open box. Drop the shoebox in.' },
  { id: 'wardrobe', html: () => 'Now the wardrobe. It won\'t fit in the box like that. Make it small first.' },
  { id: 'out', html: () => 'That\'s the lot. The door\'s open.' },
];
function tutDone(id) {
  const sb = world.items.find((x) => x.kind === 'shoebox'), wd = world.items.find((x) => x.kind === 'wardrobe');
  switch (id) {
    case 'look': return tutLook > 1.1 || tutDone('walk');
    case 'walk': { const p = world.player.p; return Math.hypot(p[0] - sb.pos[0], p[2] - sb.pos[2]) < 2.1 || tutDone('grab'); }
    case 'grab': return world.held === sb || Math.abs(sb.s - 1) > 0.05;
    case 'big': return sb.state !== 'held' && sb.s >= 1.9;
    case 'small': return sb.state !== 'held' && sb.s <= 1.0 && sb.state !== 'fall';
    case 'pack': return sb.state === 'packed';
    case 'wardrobe': return wd.state === 'packed';
    default: return false;
  }
}
function tutTick() {
  if (tutStep < 0 || levelIdx !== 0) return;
  const sb = world.items.find((x) => x.kind === 'shoebox'), wd = world.items.find((x) => x.kind === 'wardrobe');
  let s = tutStep;
  if (sb.state === 'packed' && s < 5) s = 5;
  if (sb.state === 'packed' && wd.state === 'packed') s = 7;
  // a drop that didn't make it big: stay on 'big' but nudge
  while (s < TUT.length - 1 && tutDone(TUT[s].id)) s++;
  if (s !== tutStep) {
    tutStep = s;
    note(TUT[s].html(), { step: `Lesson ${s + 1} of ${TUT.length}`, skip: s < 6 });
    if (s > 0) sound.click();
    if (s === TUT.length - 1) { save.tut = true; store(); }
  }
}
function endTutorial() { tutStep = -1; save.tut = true; store(); hideNote(); }

// ------------------------------------------------------------------ input
const keys = new Set();
let jumpBuf = 0, locked = false, dragLook = TOUCH, wantLock = false;
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0, moved: 0, t0: 0 };
const SENS = 0.0022, TSENS = 0.0058;
function turn(dx, dy) {
  const P = world.player;
  P.yaw -= dx; P.pitch = Math.max(-1.48, Math.min(1.48, P.pitch - dy));
  tutLook += Math.abs(dx) + Math.abs(dy);
}
function doGrab() {
  if (mode !== 'play') return;
  sound.init(); sound.resume();
  world.grab();
}
addEventListener('keydown', (e) => {
  if (e.repeat && (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Space')) { if (mode === 'play') e.preventDefault(); return; }
  if (mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); return; }
  if (e.code === 'Escape') { if (mode === 'pause') resume(); else if (mode === 'play' && !locked) openPause(); return; }
  if (mode !== 'play') {
    if ((mode === 'pause' || mode === 'end') && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); const f = document.activeElement; if (f?.tagName === 'BUTTON') f.click(); }
    return;
  }
  keys.add(e.code);
  if (e.code === 'Space') { jumpBuf = 0.15; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'KeyF') doGrab();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let lockErrors = 0;
function requestLock() {
  if (TOUCH || DEMO || dragLook || !canvas.requestPointerLock || locked) return;
  wantLock = true;
  try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed here */ }
}
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && mode === 'play' && wantLock) openPause();
  if (locked) { wantLock = true; lockErrors = 0; }
});
document.addEventListener('pointerlockerror', () => { if (++lockErrors >= 2) dragLook = true; });

let mouseDown = null;
canvas.addEventListener('mousedown', (e) => {
  if (TOUCH || mode !== 'play') return;
  sound.init(); sound.resume();
  if (locked) { if (e.button === 0) doGrab(); return; }
  if (!dragLook) { requestLock(); return; }
  mouseDown = { x: e.clientX, y: e.clientY, moved: 0 };
});
addEventListener('mousemove', (e) => {
  if (mode !== 'play') return;
  if (locked) { turn(e.movementX * SENS, e.movementY * SENS); return; }
  if (mouseDown) { turn(e.movementX * SENS * 1.4, e.movementY * SENS * 1.4); mouseDown.moved += Math.abs(e.movementX) + Math.abs(e.movementY); }
});
addEventListener('mouseup', () => { if (mouseDown && mouseDown.moved < 6) doGrab(); mouseDown = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function touchOn() { if (!TOUCH) { TOUCH = true; dragLook = true; document.body.classList.add('touch'); if (tutStep >= 0) note(TUT[tutStep].html(), { step: `Lesson ${tutStep + 1} of ${TUT.length}`, skip: tutStep < 6 }); } }
addEventListener('touchstart', touchOn, { passive: true });
const zl = $('zl'), zr = $('zr'), stickEl = $('stick');
zl.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || stick.id !== null) return; sound.init(); sound.resume();
  stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
  stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.classList.add('on'); stickEl.firstElementChild.style.transform = '';
  zl.setPointerCapture?.(e.pointerId);
});
zl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stick.id) return;
  let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const l = Math.hypot(dx, dy), R = 50;
  if (l > R) { dx *= R / l; dy *= R / l; }
  stick.x = dx / R; stick.y = dy / R; stickEl.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
});
const stickUp = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; stickEl.classList.remove('on'); };
zl.addEventListener('pointerup', stickUp); zl.addEventListener('pointercancel', stickUp);
zr.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || look.id !== null) return; sound.init(); sound.resume();
  look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; look.moved = 0; look.t0 = performance.now();
  zr.setPointerCapture?.(e.pointerId);
});
zr.addEventListener('pointermove', (e) => {
  if (e.pointerId !== look.id) return;
  const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
  turn(dx * TSENS, dy * TSENS);
});
const lookUp = (e) => { if (e.pointerId !== look.id) return; look.id = null; if (look.moved < 8 && performance.now() - look.t0 < 260) doGrab(); };
zr.addEventListener('pointerup', lookUp); zr.addEventListener('pointercancel', (e) => { if (e.pointerId === look.id) look.id = null; });
$('tGrab').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); doGrab(); });
$('tJump').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); jumpBuf = 0.18; sound.init(); });

function inputVec() {
  let f = 0, r = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) r += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) r -= 1;
  if (stick.id !== null) { f -= stick.y; r += stick.x; }
  return { f, r, jump: jumpBuf > 0, run: keys.has('ShiftLeft') || keys.has('ShiftRight') };
}

// ------------------------------------------------------------------ menus and flow
function showHUD(v) { $('hud').hidden = !v; ui.cross.hidden = !v; $('touchui').style.display = v ? '' : 'none'; if (!v) { ui.aim.textContent = ''; } }
function start(i, { wipe = true } = {}) {
  sound.init(); sound.resume(); requestLock();
  $('title').hidden = true; $('end').hidden = true; $('pause').hidden = true;
  const go = () => {
    buildLevel(i);
    save.reached = Math.max(save.reached, i); store();
    mode = 'play'; showHUD(true);
    if (i === 0 && !save.tut) { tutStep = 0; note(TUT[0].html(), { step: `Lesson 1 of ${TUT.length}`, skip: true }); }
    else { tutStep = -1; if (world.level.note) note(world.level.note, { dur: 10 }); else hideNote(); }
    if (world.level.id === 'home') { showHUD(true); $('inv').hidden = true; }
  };
  if (!wipe) { go(); return; }
  const L = makeLevel(i);
  $('wipeLbl').innerHTML = `<span>${L.n}</span> · ${L.title}`;
  $('wipe').classList.add('on'); mode = 'wipe';
  setTimeout(() => { go(); mode = 'wipe'; setTimeout(() => { $('wipe').classList.remove('on'); mode = 'play'; }, 650); }, 520);
}
function openPause() {
  if (mode !== 'play') return;
  mode = 'pause'; $('pause').hidden = false; keys.clear(); stick.id = null; stickEl.classList.remove('on'); look.id = null;
  $('hintBox').hidden = true;
  $('hintBtn').hidden = !world.level.hints?.length;
  $('rooms').innerHTML = LEVELS.slice(0, 5).map((f, i) => { const L = makeLevel(i); return `<button class="room${i === levelIdx ? ' cur' : ''}" type="button" data-i="${i}" ${i > save.reached ? 'disabled' : ''}><span>${L.n}</span>${L.title}</button>`; }).join('');
  for (const b of $('rooms').children) b.onclick = () => { $('pause').hidden = true; start(+b.dataset.i); };
  $('resumeBtn').focus({ preventScroll: true });
}
function resume() { $('pause').hidden = true; mode = 'play'; requestLock(); }
$('pauseBtn').onclick = () => { if (locked) { wantLock = false; document.exitPointerLock?.(); } openPause(); };
$('resumeBtn').onclick = resume;
$('restartBtn').onclick = () => { $('pause').hidden = true; start(levelIdx); };
$('soundBtn').onclick = () => { sound.setOn(!sound.on); $('soundBtn').textContent = `Sound: ${sound.on ? 'on' : 'off'}`; };
$('hintBtn').onclick = () => {
  const H = world.level.hints; hintsShown = Math.min(H.length, Math.max(1, hintsShown + 1));
  $('hintBox').hidden = false; $('hintBox').innerHTML = H.slice(0, hintsShown).join('<br><br>');
};
$('inv').onclick = () => $('inv').classList.toggle('mini');
$('startBtn').onclick = () => { save.tut = false; start(0); };
$('carryBtn').onclick = () => start(Math.min(save.reached, 4));
$('stayBtn').onclick = () => { $('end').hidden = true; mode = 'play'; showHUD(true); $('inv').hidden = true; note('Put things where you like. It\'s your place now.', { sig: '', dur: 6 }); requestLock(); };
$('againBtn').onclick = () => { $('end').hidden = true; save.reached = 0; store(); start(0); };
if (save.reached > 0) { const L = makeLevel(Math.min(save.reached, 4)); $('carryBtn').hidden = false; $('carryBtn').textContent = `Carry on: ${L.title}`; }

function nextLevel() {
  const L = world.level;
  if (L.id === 'street') {
    sound.slam(); sound.engine(); stats.packed += world.items.filter((x) => x.sticker).length; hideNote();
    mode = 'wipe';
    $('wipeLbl').innerHTML = 'Off we go<span class="sub" style="color:var(--ink)">…the van pulls away</span>';
    $('wipe').classList.add('on');
    setTimeout(() => { start(5, { wipe: false }); mode = 'wipe'; endAt = clock + 6.5; $('inv').hidden = true; setTimeout(() => { $('wipe').classList.remove('on'); mode = 'play'; }, 1600); }, 3200);
    return;
  }
  start(levelIdx + 1);
}
let endAt = 0;
function showEnd() {
  endAt = 0;
  if (locked) { wantLock = false; document.exitPointerLock?.(); }
  mode = 'end'; $('end').hidden = false; ui.aim.textContent = '';
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const sm = stats.small, bg = stats.big;
  $('stats').innerHTML = `<div><b>Time on the job</b>${fmt(playTime)}</div><div><b>Things packed</b>${stats.packed}</div>` +
    (sm ? `<div class="w"><b>Smallest you made anything</b>the ${sm.name.toLowerCase()}, at ${sm.s < 0.1 ? sm.s.toFixed(2) : sm.s.toFixed(1)}× its size</div>` : '') +
    (bg ? `<div class="w"><b>Biggest</b>the ${bg.name.toLowerCase()}, at ${bg.s.toFixed(1)}× its size</div>` : '') +
    `<div class="w"><b>Falls</b>${stats.falls === 0 ? 'none at all' : stats.falls}</div>`;
  $('stayBtn').focus({ preventScroll: true });
}

// ------------------------------------------------------------------ loop
let clock = 0, acc = 0, stepAcc = 0, bob = 0, lastT = performance.now();
const tmpV = new THREE.Vector3();
function handleEvents() {
  for (const e of world.events) {
    const it = e.item;
    const size = it ? Math.max(...it.half) * 2 * it.s : 0;
    switch (e.t) {
      case 'grab': sound.grab(size); jumpBuf = 0; if (world.level.note && clock < noteUntil && tutStep < 0) noteUntil = Math.min(noteUntil, clock + 3); break;
      case 'drop': sound.release(size); break;
      case 'land':
        if (e.v > 0.8) sound.land(size, e.v);
        if (it.sticker && world.level.box && world.tooBigFor(it, world.level.box)) toast('Too big for the box. Shrink it first.');
        break;
      case 'pack': {
        sound.pack(); stats.packed++; progressT = 0; toast(`Packed: ${it.name.toLowerCase()}`);
        const m = itemMeshes.get(it.id); anims.push({ m, t: 0, y0: m.position.y, s0: m.scale.x });
        break;
      }
      case 'reject': sound.reject(); toast(`The ${it.name.toLowerCase()} stays here.`); break;
      case 'open': sound.open(); progressT = 0; if (tutStep < 0 && world.level.id !== 'lobby') toast('The door\'s open.'); if (world.level.id === 'lobby') toast('The front door swings open.'); break;
      case 'shut': sound.shut(); if (world.level.id === 'lobby') toast('Not enough on the scale. The door swings shut.'); break;
      case 'jump': jumpBuf = 0; sound.jump(); break;
      case 'thump': sound.thump(); break;
      case 'fell': sound.fell(); stats.falls++; toast('Mind the gap. Back to the top.'); break;
      case 'respawn': if (e.item.state !== 'held') toast(`The ${it.name.toLowerCase()} came back.`); break;
      case 'nograb': break;
      case 'exit': nextLevel(); break;
    }
  }
  world.events.length = 0;
}

function update(dt) {
  clock += dt;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.classList.remove('on'); }
  if (noteUntil && clock > noteUntil && noteUntil !== Infinity) hideNote();
  const running = mode === 'play' || (mode === 'wipe' && world?.level.id === 'home') || mode === 'end';
  if (!world || !running) return;
  if (mode === 'play') playTime += dt;
  acc += dt; let n = 0;
  const inp = mode === 'play' ? inputVec() : { f: 0, r: 0 };
  while (acc >= 1 / 60 && n < 6) { world.step(1 / 60, inp); acc -= 1 / 60; n++; if (inp.jump && !world.player.ground) jumpBuf = 0; }
  if (n === 6) acc = 0;
  jumpBuf = Math.max(0, jumpBuf - dt);
  handleEvents();
  if (mode !== 'play' && mode !== 'end' && mode !== 'wipe') return;
  // held-item records
  const h = world.held;
  if (h) {
    if (!stats.small || h.s < stats.small.s) stats.small = { name: h.name, s: h.s };
    if (!stats.big || h.s > stats.big.s) stats.big = { name: h.name, s: h.s };
  }
  // footsteps
  const P = world.player, sp = Math.hypot(P.v[0], P.v[2]);
  if (P.ground && sp > 0.4) { stepAcc += sp * dt; bob += sp * dt * 2.2; if (stepAcc > 0.62) { stepAcc = 0; sound.step(surfaceUnder()); } }
  // hints
  if (tutStep < 0 && world.level.hints?.length && mode === 'play') {
    progressT += dt;
    const at = [75, 150];
    if (hintsShown < world.level.hints.length && progressT > at[hintsShown]) { note(world.level.hints[hintsShown], { step: 'A hint', dur: 14 }); hintsShown++; }
  }
  tutTick();
  if (world.level.id === 'lobby') { const kg = Math.round(world.state.kg || 0); if (kg !== lastKg) { lastKg = kg; drawDial(kg, world.level.need); } }
  if (world.level.id === 'home' && endAt && clock > endAt && mode === 'play') showEnd();
  if (world.level.outdoor && Math.random() < dt * 0.2) sound.chirp();
  updateInv();
}
function surfaceUnder() {
  const p = world.player.p;
  const s = world.boxBlocked([p[0] - 0.1, p[1] - 0.05, p[2] - 0.1], [p[0] + 0.1, p[1] + 0.01, p[2] + 0.1], null, false);
  return s && s.m ? s.m : 'item';
}

function render() {
  if (world) {
    const P = world.player, e = world.eye();
    if (Math.abs(e[1] - camY) > 0.6) camY = e[1]; else camY += (e[1] - camY) * Math.min(1, 0.25 + 0.6 * (e[1] < camY ? 1 : 0.4));
    const bobY = P.ground ? Math.sin(bob * 3.1) * 0.025 : 0;
    camera.position.set(e[0], camY + bobY, e[2]);
    if (mode === 'title') { P.yaw += 0.0012; }
    camera.rotation.set(P.pitch, P.yaw, 0);
    for (const it of world.items) {
      const m = itemMeshes.get(it.id); if (!m) continue;
      if (it.state === 'packed') continue;
      m.position.set(...it.pos); m.scale.setScalar(it.s); m.visible = true;
    }
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; a.t += 1 / 60;
      const k = Math.min(1, a.t / 0.5);
      a.m.position.y = a.y0 - k * 0.25; a.m.scale.setScalar(a.s0 * (1 - k * k)); if (k >= 1) { a.m.visible = false; anims.splice(i, 1); }
    }
    for (const d of dusts) {
      const moved = d.it.state !== 'rest' || Math.hypot(d.it.pos[0] - d.it.home.pos[0], d.it.pos[2] - d.it.home.pos[2]) > 0.05 || Math.abs(d.it.s - d.it.home.s) > 0.02;
      d.dm.material.opacity += ((moved ? 0.28 : 0) - d.dm.material.opacity) * 0.08;
    }
    for (const dv of doorViews) {
      const target = dv.s.on ? 0 : 1; dv.t += (target - dv.t) * 0.06;
      for (const v of dv.views) v.pivot.rotation.y = v.dir * dv.t * 1.65;
    }
    if (skyDome) skyDome.position.copy(camera.position);
    // crosshair
    if (mode === 'play') {
      if (world.held) {
        ui.cross.className = 'held';
        ui.aim.innerHTML = `${world.held.name} <b>×${world.held.s < 0.1 ? world.held.s.toFixed(2) : world.held.s.toFixed(1)}</b><small>${TOUCH ? 'Grab' : 'click'} to let go</small>`;
      } else {
        const a = world.aim();
        if (a.item) { ui.cross.className = 'can'; ui.aim.innerHTML = `${a.item.name}${a.item.sticker ? ' <b>TO VAN</b>' : ''}`; }
        else { ui.cross.className = ''; ui.aim.textContent = ''; }
      }
    } else if (mode !== 'end') { ui.aim.textContent = ''; }
  }
  renderer.render(scene, camera);
}

let hold = Q.has('hold');
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, Math.max(0, (now - lastT) / 1000)); lastT = now;
  try { if (!hold) update(dt); render(); } catch (err) { console.error(err); }
}

// ------------------------------------------------------------------ boot
async function boot() {
  try {
    await Promise.race([Promise.all([document.fonts.load('60px "Sedgwick Ave"'), document.fonts.load('40px "Nanum Pen Script"'), document.fonts.load('bold 20px "Courier Prime"')]), new Promise((r) => setTimeout(r, 2500))]);
  } catch { /* fallback fonts */ }
  M = makeMaterials();
  const lv = Q.has('level') ? Math.max(0, Math.min(5, +Q.get('level') - 1)) : 0;
  buildLevel(DEMO ? 4 : lv);
  if (DEMO) setupDemo();
  else if (Q.has('level')) { $('title').hidden = true; start(lv, { wipe: false }); }
  else { showHUD(false); world.player.pitch = -0.08; world.player.yaw = 0.5; }
  requestAnimationFrame(frame);
  window.toyboxReady?.();
}
function setupDemo() {
  $('title').hidden = true; mode = 'play'; showHUD(true);
  const van = world.items.find((x) => x.kind === 'van');
  world.player.p = [4.6, 0.14, 10.2];
  world.player.yaw = 0.42; world.player.pitch = 0.02;
  van.state = 'held'; world.held = van; world.holdK = 1 / 1.4;
  world.updateHold();
  note(world.level.note);
  if (DEMO) hold = false;
}
boot();

if (DEBUG) {
  window.md = {
    get w() { return world; }, get mode() { return mode; }, start, sound, stats, setHold: (v) => { hold = v; },
    ff(sec) { for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); render(); },
    look(x, y, z) { const e = world.eye(); const v = [x - e[0], y - e[1], z - e[2]]; world.player.yaw = Math.atan2(-v[0], -v[2]); world.player.pitch = Math.atan2(v[1], Math.hypot(v[0], v[2])); },
    get tut() { return tutStep; }, grab: doGrab, keys, stick,
  };
}
