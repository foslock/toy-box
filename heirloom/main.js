// Heirloom — renderer, camera, touch and mouse, the paper interface, tutorial, hints and saving.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Sound } from './sound.js';
import { makeMaterials, buildBox, freshState, stageOf } from './box.js';
import { LETTERS, ORDER, HINTS, TUT } from './story.js';
import { glintTex } from './tex.js';

const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo'), DEBUG = Q.has('debug');
const $ = (id) => document.getElementById(id);
const canvas = $('cv');
const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
document.body.classList.toggle('touch', TOUCH);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------ save
const SAVE_KEY = 'heirloom.v1';
let save = { S: null, tut: 0, tutDone: false, t: 0, yours: '', ended: false, stage: '', stageT: 0, hintSeen: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch { /* fresh */ }
if (DEMO) save = { S: null, tut: 0, tutDone: true, t: 0, yours: '', ended: false, stage: '', stageT: 0, hintSeen: 0 };
const S = Object.assign(freshState(), save.S || {});
const store = () => { if (DEMO) return; save.S = S; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };
let muted = localStorage.getItem('heirloom.mute') === '1';

// ------------------------------------------------------------------ fonts first: textures print text
await Promise.race([
  Promise.all(['24px "IM Fell English"', 'italic 24px "IM Fell English"', '24px "IM Fell English SC"', '24px "Courier Prime"', 'bold 24px "Courier Prime"', '24px "Gochi Hand"', '24px "Silkscreen"', '24px "Tiny5"'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 3500)),
]).catch(() => {});

// ------------------------------------------------------------------ three
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: DEMO });
let DPR = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(DPR);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0705);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
const fog = new THREE.Fog(0x0b0705, 3, 8); scene.fog = fog;
const camera = new THREE.PerspectiveCamera(32, 1, 0.02, 40);

const lamp = new THREE.SpotLight(0xffd29c, 22, 0, 0.62, 0.65, 2);
lamp.castShadow = true; lamp.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
lamp.shadow.bias = -0.0002; lamp.shadow.normalBias = 0.01; lamp.shadow.camera.near = 0.8; lamp.shadow.camera.far = 6; lamp.shadow.radius = 4;
scene.add(lamp, lamp.target); lamp.target.position.set(0, 0.25, 0);
const fill = new THREE.HemisphereLight(0xffe2bf, 0x1c120b, 0.32); scene.add(fill);
const rim = new THREE.DirectionalLight(0x9fb0d8, 0.35); scene.add(rim);

const maxAniso = renderer.capabilities.getMaxAnisotropy();
const M = makeMaterials(Math.min(8, maxAniso));
const table = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), M.oak); table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bokeh = new BokehPass(scene, camera, { focus: 2.5, aperture: 0.0025, maxblur: 0.009 });
composer.addPass(bokeh);
composer.addPass(new OutputPass());
let useBokeh = !Q.has('nodof');

// ------------------------------------------------------------------ camera rig
const HOME = V(0, 0.29, 0);
const cam = { yaw: 0.62, pitch: 0.5, dist: 3, target: HOME.clone() };
const want = { yaw: 0.62, pitch: 0.5, dist: 3, target: HOME.clone() };
let vYaw = 0, fit = 3, minDist = 0.26, maxDist = 3.5, baseFov = 32, shakeA = 0, yawTravel = 0, lensOn = false;
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h, false); composer.setSize(w, h); composer.setPixelRatio(DPR);
  baseFov = a < 1 ? clamp(2 * Math.atan(Math.tan(13.5 * Math.PI / 180) / a) * 180 / Math.PI, 32, 58) : 32;
  camera.aspect = a; camera.fov = baseFov * (lensOn ? 0.72 : 1); camera.updateProjectionMatrix();
  const vf = baseFov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * a);
  fit = 0.7 / Math.sin(Math.min(vf, hf) / 2);
  maxDist = fit * 1.12;
  want.dist = clamp(want.dist, minDist, maxDist);
}
addEventListener('resize', resize); resize();
cam.dist = want.dist = fit * (TOUCH ? 0.95 : 0.92);

function focus(f) {
  if (f.target) want.target.set(...f.target);
  if (f.size) {
    const vf = baseFov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    want.dist = clamp(Math.max(f.size[0] / 2 / Math.tan(hf / 2), f.size[1] / 2 / Math.tan(vf / 2)), minDist, maxDist);
  } else if (f.dist != null) want.dist = clamp(f.dist * (fit / 2.6) ** 0.35, minDist, maxDist);
  if (f.pitch != null) want.pitch = f.pitch;
  if (f.yaw != null) { let y = f.yaw; while (y - want.yaw > Math.PI) y -= Math.PI * 2; while (want.yaw - y > Math.PI) y += Math.PI * 2; want.yaw = y; }
  vYaw = 0;
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function project(p) { const v = p.clone().project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }
function rayAt(x, y) { ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); }
function zoomBy(factor, x, y) {
  const old = want.dist, nd = clamp(old * factor, minDist, maxDist);
  if (nd === old) return;
  if (nd < old && x != null) {
    rayAt(x, y); const hit = ray.intersectObject(box.root, true)[0];
    if (hit) want.target.lerp(hit.point, 1 - nd / old);
  } else if (nd > old) {
    const f = maxDist - old > 1e-4 ? (nd - old) / (maxDist - old) : 1; want.target.lerp(HOME, clamp(f, 0, 1));
  }
  want.target.set(clamp(want.target.x, -0.62, 0.62), clamp(want.target.y, 0.06, 0.8), clamp(want.target.z, -0.75, 0.75));
  want.dist = nd;
}

// ------------------------------------------------------------------ game glue
const sound = new Sound(); sound.setMuted(muted);
const anims = [];
const anim = (dur, fn, done) => { anims.push({ t: 0, dur, fn, done }); };
let tipQueue = [], tipTimer = 0;
const G = {
  M, sound, S, anim, focus,
  tip: (text) => { if (coverOpen()) tipQueue.push(text); else showTip(text); },
  changed: () => { refreshInv(); store(); },
  solved: (id, after) => { store(); setTimeout(() => openLetter(id, after), 350); },
  shake: (a) => { shakeA = Math.max(shakeA, a); },
  pulse: (a) => { shakeA = Math.max(shakeA, a); },
  setLens: (on) => setLensView(on),
  flyAway: (obj, done) => {
    scene.attach(obj);
    const p0 = obj.position.clone(), s0 = obj.scale.clone();
    anim(0.55, (t) => {
      const e = t * t;
      const to = camera.position.clone().add(new THREE.Vector3(0, -0.35, -1).applyQuaternion(camera.quaternion).multiplyScalar(Math.min(0.6, cam.dist * 0.4)));
      obj.position.lerpVectors(p0, to, e); obj.scale.copy(s0).multiplyScalar(1 - 0.7 * e);
      obj.rotation.y += 0.1;
    }, () => { done?.(); refreshInv(true); });
  },
};
const box = buildBox(G);
scene.add(box.root);
box.restore();

// glint for the tutorial and plain hints
const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
glint.renderOrder = 10; glint.visible = false; scene.add(glint);
let glintStage = null, glintUntil = 0;

// ------------------------------------------------------------------ picking and dragging
function pick(x, y) {
  rayAt(x, y);
  const hits = ray.intersectObject(box.root, true);
  if (DEBUG) window.__lastHits = hits.slice(0, 4).map((h) => [h.object.type, h.object.geometry?.type, h.distance.toFixed(3), (h.object.userData.parts || []).map((p) => p.id).join('|'), h.object.material?.visible]);
  // a coplanar sliver of trim shouldn't steal a tap from the part right on top of it
  const near = hits.length ? hits[0].distance + 0.003 : 0;
  for (const h of hits) {
    if (h.distance > near) break;
    const q = (h.object.userData.parts || []).find((p) => p.enabled());
    if (q) return { point: h.point, part: q };
  }
  for (const h of hits) {
    if (h.object.isSprite) continue;
    const ps = h.object.userData.parts;
    if (!ps) return { point: h.point, part: null };
    const p = ps.find((q) => q.enabled());
    if (p) return { point: h.point, part: p };
    // an inert part (e.g. an already-open lid) behaves like plain wood
    return { point: h.point, part: null };
  }
  return null;
}
const lim = (p, k, g) => (typeof p[k] === 'function' ? p[k](g) : p[k]);
// rotating parts follow the finger's angle round their centre on screen, whatever the zoom
function turnPart(p, g, x, y, dx, dy) {
  const c = project(p.center(g)), px = x - dx, py = y - dy;
  if (Math.hypot(x - c[0], y - c[1]) < 6 || Math.hypot(px - c[0], py - c[1]) < 6) return;
  let da = Math.atan2(y - c[1], x - c[0]) - Math.atan2(py - c[1], px - c[0]);
  da = ((da + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const v = p.value(g), eps = 0.02, a = project(p.probe(v, g)), b = project(p.probe(v + eps, g));
  let s = Math.atan2(b[1] - c[1], b[0] - c[0]) - Math.atan2(a[1] - c[1], a[0] - c[0]);
  s = ((s + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (Math.abs(s) < 1e-5) return;
  const nv = clamp(v + da * Math.sign(s), lim(p, 'min', g), lim(p, 'max', g));
  if (nv !== v) p.set(nv, g);
}
function dragPart(p, g, dx, dy, x, y) {
  if (p.center) { turnPart(p, g, x, y, dx, dy); return; }
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
  for (let i = 0; i < steps; i++) {
    const v = p.value(g), eps = 0.004;
    const a = project(p.probe(v, g)), b = project(p.probe(v + eps, g));
    const jx = (b[0] - a[0]) / eps, jy = (b[1] - a[1]) / eps, j2 = jx * jx + jy * jy;
    if (j2 < 400) continue;
    const dv = ((dx / steps) * jx + (dy / steps) * jy) / j2;
    const nv = clamp(v + dv, lim(p, 'min', g), lim(p, 'max', g));
    if (nv !== v) p.set(nv, g);
  }
}

const ptrs = new Map();
let mode = null, active = null, downAt = null, pinch0 = null, lastMoveT = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (!playing()) return;
  sound.start(); canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) {
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; vYaw = 0;
    const h = pick(e.clientX, e.clientY);
    active = null; mode = 'orbit';
    if (h && h.part) {
      const p = h.part;
      if (p.kind === 'drag' && !held) {
        const g = p.grab(h.point);
        if (g) { active = { p, g, point: h.point }; mode = 'part'; }
      } else { active = { p, g: null, point: h.point }; mode = 'tapcand'; }
    } else if (h) { active = { p: null, point: h.point }; }
  } else if (ptrs.size === 2) {
    if (mode === 'part') active.p.release(active.g);
    mode = 'pinch'; active = null;
    const [a, b] = [...ptrs.values()];
    pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) { if (!TOUCH && playing()) hover(e.clientX, e.clientY); return; }
  const prev = ptrs.get(e.pointerId), dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (mode === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    zoomBy(pinch0.d / Math.max(20, d), mx, my);
    orbit((mx - pinch0.mx), (my - pinch0.my));
    pinch0 = { d, mx, my };
    return;
  }
  if (mode === 'tapcand' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 10) mode = 'orbit';
  if (mode === 'part') dragPart(active.p, active.g, dx, dy, e.clientX, e.clientY);
  else if (mode === 'orbit') { orbit(dx, dy); const now = performance.now(), dt = Math.max(8, now - lastMoveT); lastMoveT = now; vYaw = clamp(-dx * 0.0075 / (dt / 1000), -6, 6) * 0.9; }
});
function orbit(dx, dy) {
  const k = 0.0075 * (TOUCH ? 1.1 : 1);
  want.yaw -= dx * k; want.pitch = clamp(want.pitch + dy * k * 0.8, 0.04, 1.42);
  yawTravel += Math.abs(dx * k);
}
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size > 0) { if (mode === 'pinch') { mode = 'none'; } return; }
  const quick = downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 10 && performance.now() - downAt.t < 650;
  if (mode === 'part') {
    active.p.release(active.g);
    if (quick && active.p.tap) active.p.tap();
  } else if (mode === 'tapcand' && quick) tapPart(active.p);
  else if (mode === 'orbit' && quick) { if (held) { setHeld(null); } }
  if (mode === 'orbit' && performance.now() - lastMoveT > 80) vYaw = 0;
  mode = null; active = null;
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!playing()) return; zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), e.clientX, e.clientY); }, { passive: false });
function hover(x, y) { const h = pick(x, y); canvas.style.cursor = h && h.part ? (held && h.part.use ? 'copy' : h.part.cursor || 'pointer') : 'grab'; }
function tapPart(p) {
  if (held) {
    const item = held;
    if (p.use && p.use(item)) { setHeld(null); refreshInv(); return; }
    setHeld(null); sound.click('wood', 0.3); showTip('That doesn’t go there.'); return;
  }
  p.tap?.();
}

// ------------------------------------------------------------------ inventory
let held = null;
const ICONS = {
  key: `<svg viewBox="0 0 48 48"><defs><linearGradient id="gk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc95"/><stop offset=".5" stop-color="#c3913f"/><stop offset="1" stop-color="#7d5a22"/></linearGradient></defs><circle cx="13" cy="24" r="8.5" fill="none" stroke="url(#gk)" stroke-width="4.5"/><circle cx="13" cy="24" r="3" fill="none" stroke="url(#gk)" stroke-width="2"/><path d="M21.5 24H43M37 24v8M42 24v6" fill="none" stroke="url(#gk)" stroke-width="4.5" stroke-linecap="round"/></svg>`,
  lens: `<svg viewBox="0 0 48 48"><defs><linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dc95"/><stop offset=".5" stop-color="#c3913f"/><stop offset="1" stop-color="#7d5a22"/></linearGradient><radialGradient id="gg" cx=".35" cy=".3"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".4" stop-color="#bcd7e6" stop-opacity=".5"/><stop offset="1" stop-color="#5d7686" stop-opacity=".55"/></radialGradient></defs><path d="M10 33l-5 9 4 1 6-8z" fill="#1d1613"/><circle cx="25" cy="21" r="15" fill="url(#gg)" stroke="url(#gl)" stroke-width="4.5"/><circle cx="25" cy="21" r="10.5" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="1"/></svg>`,
};
const LABEL = { key: 'Key', lens: 'Loupe' };
function items() { const a = []; if (S.keyTaken && !S.keyIn) a.push('key'); if (S.loupe) a.push('lens'); return a; }
let invSig = '';
function refreshInv(force) {
  const list = items(); const sig = list.join() + (held || '') + (lensOn ? 'L' : '');
  if (held && !list.includes(held)) held = null;
  if (sig === invSig && !force) return; invSig = sig;
  const inv = $('inv'); inv.hidden = !list.length || !playing(); document.body.classList.toggle('noinv', inv.hidden);
  inv.innerHTML = list.map((id) => `<button class="slot${(held === id || (id === 'lens' && lensOn)) ? ' on' : ''}" data-item="${id}" aria-label="${LABEL[id]}">${ICONS[id]}<span class="lbl">${id === 'lens' && lensOn ? 'Put down' : LABEL[id]}</span></button>`).join('');
}
$('inv').addEventListener('click', (e) => {
  const b = e.target.closest('.slot'); if (!b) return;
  sound.start();
  const id = b.dataset.item;
  if (id === 'lens') { setLensView(!lensOn); return; }
  setHeld(held === id ? null : id);
  if (held) showTip(TOUCH ? 'Holding the key. Tap where it should go.' : 'Holding the key. Click where it should go.');
});
function setHeld(id) { held = id; sound.click('brass', 0.35); invSig = ''; refreshInv(); }
function setLensView(on) {
  if (on === lensOn) return;
  lensOn = on; $('lens').hidden = !on; box.setLens(on);
  if (on) { S.lensUsed = true; setHeld(null); sound.click('brass', 0.5); sound.thunk(0.15, 200); }
  else sound.click('brass', 0.3);
  camera.fov = baseFov * (on ? 0.72 : 1); camera.updateProjectionMatrix();
  invSig = ''; refreshInv(); store();
}

// ------------------------------------------------------------------ paper interface
const covers = ['title', 'letter', 'book', 'hint', 'end'];
const coverOpen = () => covers.some((c) => !$(c).hidden);
let started = false;
const playing = () => started && !coverOpen();
function showTip(text) {
  const t = $('tip'); t.textContent = text; t.classList.remove('gone');
  clearTimeout(tipTimer); tipTimer = setTimeout(() => t.classList.add('gone'), 3400);
}
function closeCover(id) {
  $(id).hidden = true;
  if (!coverOpen()) { refreshInv(true); if (tipQueue.length) { const t = tipQueue.shift(); setTimeout(() => showTip(t), 250); } canvas.focus({ preventScroll: true }); }
}
function found() { const f = []; if (S.lid) f.push('edith'); if (S.rang) f.push('ruth'); if (S.tuned) f.push('june'); if (S.pinOk) f.push('danny'); if (S.heart) f.push('heart'); if (save.yours) f.push('you'); return f; }
function letterHTML(id) {
  if (id === 'you') return { era: 'eyou', html: `<div class="head">Added in ${new Date().getFullYear()}</div><p>${esc(save.yours)}</p><div class="sign">— you</div>` };
  const L = LETTERS[id];
  return { era: L.era, html: `<div class="head">${L.head}</div>${L.body}<div class="sign">${L.sign}</div>` };
}
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/\n/g, '<br>');
let afterLetter = null;
function openLetter(id, after, fromBook) {
  const { era, html } = letterHTML(id);
  const el = $('letterBody'); el.className = 'letter ' + era;
  const btn = era === 'e2004' ? 'BACK' : fromBook ? 'Back to the letters' : 'Fold it away';
  el.innerHTML = html + `<div class="fold"><button class="plaque" id="foldBtn">${btn}</button></div>`;
  // one card serves every letter: start each at its head (Edith's carries the clock's time)
  $('letter').hidden = false; $('letter').scrollTop = 0; $('letter').querySelector('.card').scrollTop = 0;
  afterLetter = { id, after, fromBook };
  if (!fromBook) sound.musicBox([783.99, 1046.5, 1318.5, 1568], 0.14, 0.1);
  if (after) tipQueue.push(after);
  updBook();
  setTimeout(() => $('foldBtn')?.focus({ preventScroll: true }), 50);
}
$('letter').addEventListener('click', (e) => {
  if (!e.target.closest('#foldBtn')) return;
  sound.click('wood', 0.4);
  closeCover('letter');
  const a = afterLetter; afterLetter = null;
  if (a?.fromBook) { openBook(); return; }
  if (a?.id === 'heart' && !save.ended) setTimeout(openEnd, 500);
});
function updBook() { const n = found().length; $('bookN').textContent = n ? `${n}` : ''; }
function openBook() {
  const f = found();
  $('tabs').innerHTML = ORDER.filter((id) => id !== 'you' || save.yours).map((id) => {
    const has = f.includes(id), L = LETTERS[id];
    const name = id === 'you' ? 'Your line' : L.tab, cls = id === 'you' ? '' : 't' + L.year;
    return `<button class="tab ${has ? cls : ''}" data-id="${id}" ${has ? '' : 'disabled'}><span>${has ? name : 'Not yet found'}</span><b>${id === 'you' ? 'yours' : has ? 'read' : ''}</b></button>`;
  }).join('');
  $('book').hidden = false; tutBookOpened = true;
  setTimeout(() => $('bookClose').focus({ preventScroll: true }), 30);
}
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b || b.disabled) return; sound.click('wood', 0.3); $('book').hidden = true; openLetter(b.dataset.id, null, true); });
$('bookBtn').addEventListener('click', () => { sound.start(); sound.click('wood', 0.4); openBook(); });
$('bookClose').addEventListener('click', () => { sound.click('wood', 0.3); closeCover('book'); });

// hints: plainer the longer you're stuck on the same step
function hintTier() { const t = save.stageT; return t < 40 ? 1 : t < 100 ? 2 : 3; }
function openHint() {
  const st = stageOf(S), tier = hintTier(), H = HINTS[st] || HINTS.done;
  $('hintSay').textContent = H[tier - 1];
  $('hintLv').innerHTML = [1, 2, 3].map((i) => `<i class="${i <= tier ? 'on' : ''}"></i>`).join('');
  const next = tier === 1 ? 40 - save.stageT : tier === 2 ? 100 - save.stageT : 0;
  $('hintMore').textContent = st === 'done' ? '' : tier < 3 ? `A plainer hint ${next <= 25 ? 'in a few moments' : next <= 45 ? 'in half a minute or so' : 'in a minute or so'}.` : 'That’s as plain as it gets. Look for the glint.';
  $('hint').hidden = false; save.hintSeen = tier;
  if (tier === 3 && st !== 'done') { glintStage = st; glintUntil = performance.now() + 9000; }
  $('hintBtn').classList.remove('ready');
  setTimeout(() => $('hintClose').focus({ preventScroll: true }), 30);
}
$('hintBtn').addEventListener('click', () => { sound.start(); sound.click('wood', 0.4); openHint(); });
$('hintClose').addEventListener('click', () => { sound.click('wood', 0.3); closeCover('hint'); });
$('soundBtn').addEventListener('click', () => { muted = !muted; sound.start(); sound.setMuted(muted); localStorage.setItem('heirloom.mute', muted ? '1' : '0'); $('soundBtn').classList.toggle('off', muted); });
$('soundBtn').classList.toggle('off', muted);

// end
function openEnd() {
  const m = Math.max(1, Math.round(save.t / 60));
  const W = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const mins = m <= 20 ? W[m] : m < 60 ? 'under an hour of' : 'a good few';
  $('endStat').textContent = `You opened it in ${mins} minute${m === 1 ? '' : 's'}. It took them a hundred and fifteen years to fill.`;
  $('yours').value = save.yours || '';
  $('end').hidden = false; save.ended = true; store();
}
$('keepBtn').addEventListener('click', () => {
  const v = $('yours').value.trim(); sound.click('wood', 0.5);
  closeCover('end');
  if (v) { save.yours = v; store(); updBook(); sound.musicBox([1046.5, 1318.5, 1568, 2093, 2637], 0.12); showTip('Your line is in the box, with theirs. It’s in the letters now.'); }
  else showTip('The box is yours. Turn it over as long as you like.');
});
$('againBtn').addEventListener('click', () => { if (!confirm('Start the box over from the beginning?')) return; resetAll(); });
function resetAll() { try { localStorage.removeItem(SAVE_KEY); } catch { /* */ } location.reload(); }

// title
const progress = S.panel > 0 || S.keyTaken || S.lid;
$('startBtn').hidden = progress; $('carryBtn').hidden = !progress; $('overBtn').hidden = !progress;
function start() {
  sound.start(); started = true; closeCover('title'); $('hud').hidden = false;
  want.yaw = 0.55; want.pitch = 0.46; want.dist = fit * 0.9; want.target.copy(HOME);
  refreshInv(true); updBook(); store();
  // left before folding the heart's letter away: the ending is still owed
  if (S.heart && !save.ended) setTimeout(openEnd, 900);
}
$('startBtn').addEventListener('click', start);
$('carryBtn').addEventListener('click', start);
$('overBtn').addEventListener('click', () => { if (confirm('Start the box over from the beginning? Your letters go back inside.')) resetAll(); });

// ------------------------------------------------------------------ tutorial
const STEPS = ['turn', 'zoom', 'panel', 'key', 'keyhole', 'wind', 'book', 'loupe', 'lens', 'free'];
let tutShownAt = 0, tutBookOpened = false, lastTut = -1;
const tutDone = {
  turn: () => yawTravel > 1.3 || S.panel > 0.05,
  zoom: () => cam.dist < fit * 0.7 || S.panel > 0.05,
  panel: () => S.panel >= 0.15 || S.keyTaken,
  key: () => S.keyTaken,
  keyhole: () => S.keyIn,
  wind: () => S.lid,
  book: () => tutBookOpened || performance.now() - tutShownAt > 9000,
  loupe: () => S.loupe,
  lens: () => S.lensUsed,
  free: () => performance.now() - tutShownAt > 7000,
};
const TUT_GLINT = { panel: 'panel', key: 'key', keyhole: 'keyhole', wind: 'wind', loupe: 'loupe' };
function tutTick() {
  if (save.tutDone || !started) { $('coach').hidden = true; return null; }
  while (save.tut < STEPS.length && tutDone[STEPS[save.tut]]()) { save.tut++; tutShownAt = performance.now(); store(); }
  if (save.tut >= STEPS.length) { save.tutDone = true; store(); $('coach').hidden = true; return null; }
  const id = STEPS[save.tut];
  if (lastTut !== save.tut) { lastTut = save.tut; tutShownAt = performance.now(); }
  const hide = coverOpen() || (id === 'free' && false);
  $('coach').hidden = hide;
  $('coachStep').textContent = 'June’s note';
  const text = TOUCH ? TUT[id].t : TUT[id].k;
  if ($('coachText').textContent !== text) $('coachText').textContent = text;
  return TUT_GLINT[id] || null;
}

// ------------------------------------------------------------------ keys
addEventListener('keydown', (e) => {
  const open = covers.find((c) => !$(c).hidden);
  if (open) {
    if (e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Escape') { const b = $(open).querySelector('#foldBtn, #bookClose, #hintClose'); if (b) { e.preventDefault(); b.click(); } return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const f = document.activeElement; const b = f && $(open).contains(f) && f.tagName === 'BUTTON' ? f : $(open).querySelector('.plaque:not([hidden])');
      b?.click();
    }
    return;
  }
  if (!started) return;
  sound.start();
  const k = e.key;
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') { want.yaw += 0.3; yawTravel += 0.3; }
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') { want.yaw -= 0.3; yawTravel += 0.3; }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W') want.pitch = clamp(want.pitch + 0.15, 0.04, 1.42);
  else if (k === 'ArrowDown' || k === 's' || k === 'S') want.pitch = clamp(want.pitch - 0.15, 0.04, 1.42);
  else if (k === '+' || k === '=') zoomBy(0.8, innerWidth / 2, innerHeight / 2);
  else if (k === '-' || k === '_') zoomBy(1.25);
  else if (k === 'h' || k === 'H') openHint();
  else if (k === 'b' || k === 'B') openBook();
  else if ((k === 'l' || k === 'L') && S.loupe) setLensView(!lensOn);
  else if (k === 'Escape') { if (lensOn) setLensView(false); else if (held) setHeld(null); }
  else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ loop
let last = performance.now(), hold = false, slow = 0, slowT = 0, titleSpin = 0;
function tick(dt) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; a.t += dt / a.dur; const t = Math.min(1, a.t); a.fn(t);
    if (t >= 1) { anims.splice(i, 1); a.done?.(); }
  }
  if (!started && !DEMO) { titleSpin += dt; want.yaw = 0.62 + titleSpin * 0.12; want.pitch = 0.42; }
  if (Math.abs(vYaw) > 0.01 && mode !== 'orbit') { want.yaw += vYaw * dt; vYaw *= Math.exp(-dt * 5); }
  const k = 1 - Math.exp(-dt * 9);
  cam.yaw += (want.yaw - cam.yaw) * k; cam.pitch += (want.pitch - cam.pitch) * k;
  cam.dist += (want.dist - cam.dist) * k; cam.target.lerp(want.target, k);
  shakeA *= Math.exp(-dt * 10);
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.target.x + cam.dist * cp * Math.sin(cam.yaw), cam.target.y + cam.dist * Math.sin(cam.pitch), cam.target.z + cam.dist * cp * Math.cos(cam.yaw));
  if (shakeA > 1e-4) camera.position.add(V((Math.random() - 0.5) * shakeA, (Math.random() - 0.5) * shakeA, (Math.random() - 0.5) * shakeA));
  camera.lookAt(cam.target);
  // the lamp stays over your shoulder as you turn the box
  const ly = cam.yaw;
  lamp.position.set(Math.sin(ly) * 1.25 - Math.cos(ly) * 0.85, 2.15, Math.cos(ly) * 1.25 + Math.sin(ly) * 0.85);
  rim.position.set(-Math.sin(ly) * 2 + Math.cos(ly) * 1.2, 1.2, -Math.cos(ly) * 2 - Math.sin(ly) * 1.2);
  fog.near = cam.dist + 0.9; fog.far = cam.dist + 5.5;
  box.update(dt);
  // play clock (time on the current step drives hints)
  if (playing()) {
    save.t += dt;
    const st = stageOf(S);
    if (st !== save.stage) { save.stage = st; save.stageT = 0; save.hintSeen = 0; glintStage = null; store(); }
    save.stageT += dt;
    if (hintTier() === 3 && save.hintSeen < 3 && st !== 'done') $('hintBtn').classList.add('ready');
  }
  // glint
  const tg = tutTick();
  let gs = tg || (glintStage && performance.now() < glintUntil && glintStage === stageOf(S) ? glintStage : null);
  if (gs && box.glints[gs] && playing()) {
    glint.visible = true; glint.position.copy(box.glints[gs]());
    const ph = performance.now() / 1000, s = cam.dist * 0.055 * (0.8 + 0.25 * Math.sin(ph * 4));
    glint.scale.set(s, s, 1); glint.material.opacity = 0.65 + 0.3 * Math.sin(ph * 4);
    glint.material.rotation = ph * 0.6;
  } else glint.visible = false;
  // dof follows whatever you're looking at
  const d = camera.position.distanceTo(cam.target);
  bokeh.uniforms.focus.value = d; bokeh.uniforms.aperture.value = 0.0062 / Math.max(0.35, d); bokeh.uniforms.maxblur.value = 0.0085;
}
let saveT = 0, firstFrame = true;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  if (!hold) tick(dt);
  if (useBokeh) composer.render(); else renderer.render(scene, camera);
  // if the phone struggles, drop the depth of field and some pixels
  if (!DEMO && started) {
    slowT += dt; slow += dt > 1 / 32 ? 1 : 0;
    if (slowT > 4) { if (slow > 60 && useBokeh) { useBokeh = false; } else if (slow > 60 && DPR > 1.25) { DPR = 1.25; renderer.setPixelRatio(DPR); resize(); } slow = 0; slowT = 0; }
  }
  saveT += dt; if (saveT > 5 && started) { saveT = 0; store(); }
  requestAnimationFrame(frame);
  if (firstFrame) { firstFrame = false; window.toyboxReady?.(); }
}
if (DEMO) {
  Object.assign(S, { panel: 0.22, keyTaken: true, keyIn: true, wind: Math.PI * 4, lid: true });
  box.restore(); started = true; $('title').hidden = true;
  cam.yaw = want.yaw = 0.5; cam.pitch = want.pitch = 0.6; cam.dist = want.dist = fit * 0.74; cam.target.copy(V(0.02, 0.36, 0.02)); want.target.copy(cam.target);
}
requestAnimationFrame(frame);
refreshInv(true); updBook();

// ------------------------------------------------------------------ debug hooks for playtesting
if (DEBUG || DEMO) {
  window.hl = {
    S, save, cam, want, box, G, sound, project, pick, camera, start, openHint, setLensView,
    hold: (h) => { hold = h; },
    ff: (sec, step = 1 / 60) => { for (let t = 0; t < sec; t += step) tick(step); composer.render(); },
    screenOf: (id) => {
      const p = box.parts.find((q) => q.id === id); if (!p) return null;
      const b = new THREE.Box3().setFromObject(p.meshes[0]); const c = b.getCenter(V()); return project(c);
    },
    glintOf: (st) => project(box.glints[st]()),
    dialPath: (k) => box.dialPath(k).map(project),
    dragPath: (id, to, n = 30) => {
      const p = box.parts.find((q) => q.id === id); let c = window.hl.screenOf(id); let h = pick(c[0], c[1]);
      if (!h || h.part !== p) {
        const bb = new THREE.Box3().setFromObject(p.meshes[0]);
        for (let i = 0; i <= 6 && (!h || h.part !== p); i++) for (let j = 0; j <= 6 && (!h || h.part !== p); j++) for (let k = 0; k <= 6; k++) {
          const w = V(bb.min.x + (bb.max.x - bb.min.x) * i / 6, bb.min.y + (bb.max.y - bb.min.y) * j / 6, bb.min.z + (bb.max.z - bb.min.z) * k / 6);
          const cc = project(w), hh = pick(cc[0], cc[1]); if (hh && hh.part === p) { c = cc; h = hh; break; }
        }
      }
      if (!h || h.part !== p) return { start: c, pts: [], miss: h && h.part ? h.part.id : 'none' };
      const g = p.grab(h.point); const v0 = p.value(g); const pts = [];
      for (let i = 0; i <= n; i++) pts.push(project(p.probe(v0 + (to - v0) * i / n, g)));
      return { start: c, pts };
    },
    state: () => ({ stage: stageOf(S), tut: STEPS[save.tut], cover: covers.find((c) => !$(c).hidden) || null, held, lensOn, items: items(), dist: cam.dist, fit }),
  };
}
