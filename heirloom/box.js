// Heirloom — the box: geometry, moving parts and the puzzle chain through five layers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;
export const CODE = '407';
export const PIN = '5863';
export const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0];
export const TUNE = [2, 3, 4, 3, 0];
export const BAR_NAMES = ['red', 'orange', 'yellow', 'green', 'blue'];
const PHS = -55 * D2R; // finger stop angle on the dial

export function freshState() {
  return { panel: 0, keyTaken: false, keyIn: false, wind: 0, lid: false, loupe: false, lensUsed: false, rang: false,
    played: false, tuned: false, drawer: 0, phone: 0, pinOk: false, bezel: false, hour: 8, minute: 9, heart: false };
}

export function stageOf(S) {
  if (S.panel < 0.15 && !S.keyTaken) return 'panel';
  if (!S.keyTaken) return 'key';
  if (!S.keyIn) return 'keyhole';
  if (!S.lid) return 'wind';
  if (!S.loupe) return 'loupe';
  if (!S.rang) return S.lensUsed ? 'dial' : 'lens';
  if (!S.played) return 'play';
  if (!S.tuned) return 'tune';
  if (S.drawer < 0.2) return 'drawer';
  if (S.phone < 2) return 'flip';
  if (!S.pinOk) return 'pin';
  if (!S.bezel) return 'bezel';
  if (!S.heart) return 'clock';
  return 'done';
}

// planar UVs from the box's own coordinates so grain lines up across pieces
function planarUV(geo, ox, oy, oz, tile) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + ox, y = p.getY(i) + oy, z = p.getZ(i) + oz, nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    let u, v;
    if (nx >= ny && nx >= nz) { u = z; v = y; } else if (ny >= nz) { u = x; v = z * 0.6; } else { u = x; v = y; }
    uv.setXY(i, u / tile + 0.37, v / tile + 0.11);
  }
  uv.needsUpdate = true;
}

export function makeMaterials(maxAniso) {
  const walnut = T.woodTextures({ seed: 3, dark: 0x26160c, mid: 0x3c2414, light: 0x5a3820, freq: 58, warp: 0.3, figure: 0.12 });
  const holly = T.woodCanvases({ size: 256, seed: 9, dark: 0xc2a678, mid: 0xd8c194, light: 0xe6d3a8, freq: 30, warp: 0.25, pores: 0.05, figure: 0.1 });
  const oak = T.woodTextures({ seed: 17, dark: 0x24170d, mid: 0x332214, light: 0x46301c, freq: 34, warp: 0.35, pores: 0.25, figure: 0.15 });
  const teak = T.woodTextures({ size: 256, seed: 23, dark: 0x5a3214, mid: 0x6f4120, light: 0x85552c, freq: 30, warp: 0.3, figure: 0.1 });
  const brass = T.brassTextures(7), brushed = T.brushedTexture(11);
  for (const t of [walnut.map, walnut.bump, oak.map, oak.bump, teak.map, brass.map, brass.rough, brushed]) t.anisotropy = maxAniso;
  oak.map.repeat.set(5, 5); oak.bump.repeat.set(5, 5);
  const M = {
    walnut: new THREE.MeshPhysicalMaterial({ map: walnut.map, bumpMap: walnut.bump, bumpScale: 0.6, roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.32 }),
    walnutDark: new THREE.MeshPhysicalMaterial({ map: walnut.map, color: 0x9a8070, bumpMap: walnut.bump, bumpScale: 0.6, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    walnutRaw: new THREE.MeshStandardMaterial({ map: walnut.map, color: 0xb59a86, roughness: 0.8 }),
    oak: new THREE.MeshStandardMaterial({ map: oak.map, bumpMap: oak.bump, bumpScale: 0.8, roughness: 0.62 }),
    teak: new THREE.MeshStandardMaterial({ map: teak.map, roughness: 0.55 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd8b067, map: brass.map, metalness: 1, roughness: 0.32, roughnessMap: brass.rough }),
    brassDark: new THREE.MeshStandardMaterial({ color: 0x8a6a34, metalness: 1, roughness: 0.45 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6d6a66, metalness: 1, roughness: 0.4 }),
    black: new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.9 }),
    velvet: new THREE.MeshPhysicalMaterial({ color: 0x3a080c, roughness: 1, sheen: 0.7, sheenColor: 0x9a3a44, sheenRoughness: 0.6, side: THREE.BackSide }),
    velvetF: new THREE.MeshPhysicalMaterial({ color: 0x4a0b10, roughness: 1, sheen: 1, sheenColor: 0xc0505a, sheenRoughness: 0.5 }),
    felt: new THREE.MeshPhysicalMaterial({ color: 0x1f3326, roughness: 1, sheen: 0.6, sheenColor: 0x4f7a5c }),
    cream: new THREE.MeshPhysicalMaterial({ color: 0xe4d3ab, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    oxblood: new THREE.MeshPhysicalMaterial({ color: 0x5a1410, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    orange: new THREE.MeshPhysicalMaterial({ color: 0xd2561a, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xd0d0d0, metalness: 1, roughness: 0.38, roughnessMap: brushed }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe8e8e8, metalness: 1, roughness: 0.14 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xb7bcc3, metalness: 0.75, roughness: 0.32 }),
    darkPlastic: new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false }),
    bars: [0xb3302a, 0xd06a1c, 0xd4a72a, 0x4c8436, 0x2c5a99].map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.65, roughness: 0.28, emissive: c, emissiveIntensity: 0 })),
  };
  M.lidTop = new THREE.MeshPhysicalMaterial({ map: T.lidMarquetry(walnut.col, holly.col), roughness: 0.48, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  M.lidTop.map.anisotropy = maxAniso;
  return M;
}

export function buildBox(G) {
  const { M, sound } = G;
  const S = G.S;
  const root = new THREE.Group();
  const parts = [];
  const hidden = []; // lens-only meshes
  const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  function box(parent, x0, x1, y0, y1, z0, z1, mat, { r = 0, tile = 0.9 } = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    planarUV(geo, cx, cy, cz, tile);
    const m = shadow(new THREE.Mesh(geo, mat)); m.position.set(cx, cy, cz); parent.add(m); return m;
  }
  function plane(parent, w, h, mat, pos, rot) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(pos); if (rot) m.rotation.set(...rot); m.receiveShadow = true; parent.add(m); return m;
  }
  function cyl(parent, r, h, mat, pos, axis = 'y', seg = 32) {
    const g = new THREE.CylinderGeometry(r, r, h, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
    const m = shadow(new THREE.Mesh(g, mat)); m.position.copy(pos); parent.add(m); return m;
  }
  const part = (p) => { parts.push(p); for (const m of p.meshes) m.traverse((o) => { (o.userData.parts ||= []).push(p); }); return p; };

  // ---------------------------------------------------------------- body (Edith, 1889)
  const body = new THREE.Group(); root.add(body);
  box(body, -0.515, 0.515, 0.028, 0.075, -0.365, 0.365, M.walnutDark, { r: 0.012 });
  for (const x of [-0.46, 0.46]) for (const z of [-0.31, 0.31]) {
    const f = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.024, 20, 14), M.brass)); f.position.set(x, 0.024, z); body.add(f);
  }
  const Y0 = 0.075, Y1 = 0.45;
  // front wall around the drawer opening
  box(body, -0.5, 0.5, 0.165, Y1, 0.31, 0.35, M.walnut);
  box(body, -0.5, -0.28, Y0, 0.165, 0.31, 0.35, M.walnut);
  box(body, 0.28, 0.5, Y0, 0.165, 0.31, 0.35, M.walnut);
  box(body, -0.5, 0.5, Y0, Y1, -0.35, -0.31, M.walnut); // back
  // left wall around the clock
  box(body, -0.5, -0.46, Y0, 0.135, -0.31, 0.31, M.walnut); box(body, -0.5, -0.46, 0.37, Y1, -0.31, 0.31, M.walnut);
  box(body, -0.5, -0.46, 0.135, 0.37, 0.125, 0.31, M.walnut); box(body, -0.5, -0.46, 0.135, 0.37, -0.31, -0.125, M.walnut);
  // right wall around the sliding panel
  box(body, 0.46, 0.5, Y0, 0.13, -0.31, 0.31, M.walnut); box(body, 0.46, 0.5, 0.33, Y1, -0.31, 0.31, M.walnut);
  box(body, 0.46, 0.5, 0.13, 0.33, 0.12, 0.31, M.walnut); box(body, 0.46, 0.5, 0.13, 0.33, -0.31, -0.12, M.walnut);
  // brass corner straps
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    box(body, x > 0 ? 0.486 : -0.504, x > 0 ? 0.504 : -0.486, Y0, Y1, z > 0 ? 0.336 : -0.354, z > 0 ? 0.354 : -0.336, M.brass, { tile: 0.3 });
  }
  // inside: floors and partitions
  box(body, -0.33, 0.38, 0.165, 0.18, -0.31, 0.31, M.walnutRaw);
  box(body, 0.38, 0.46, 0.165, 0.18, -0.31, -0.13, M.walnutRaw); box(body, 0.38, 0.46, 0.165, 0.18, 0.13, 0.31, M.walnutRaw);
  plane(body, 0.69, 0.62, M.felt, V(0.035, 0.1805, 0), [-Math.PI / 2, 0, 0]);
  box(body, -0.33, -0.31, 0.18, 0.37, -0.31, 0.31, M.walnutRaw);
  box(body, -0.46, -0.33, 0.135, 0.37, -0.31, -0.13, M.walnutRaw); box(body, -0.46, -0.33, 0.135, 0.37, 0.13, 0.31, M.walnutRaw);
  // ledge the tray sits on
  box(body, -0.46, 0.46, 0.355, 0.37, 0.29, 0.31, M.walnutRaw); box(body, -0.46, 0.46, 0.355, 0.37, -0.31, -0.29, M.walnutRaw);
  // heart cavity, velvet lined
  const heartBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.235, 0.25), M.velvet); heartBox.position.set(-0.395, 0.2525, 0); heartBox.receiveShadow = true; body.add(heartBox);
  const plateM = new THREE.MeshStandardMaterial({ map: T.makerPlate(), metalness: 1, roughness: 0.35, color: 0xffe2a8 });
  plane(body, 0.15, 0.075, plateM, V(-0.3345, 0.255, 0), [0, -Math.PI / 2, 0]);
  const heartNote = box(body, -0.44, -0.36, 0.135, 0.139, -0.07, 0.05, new THREE.MeshStandardMaterial({ map: T.toTex(T.paperCanvas(64, 64, '#efe3c6')), roughness: 0.9 }));
  heartNote.rotation.y = 0.2;
  // caps so neither hollow can be seen into from above
  box(body, -0.46, -0.33, 0.37, 0.375, -0.13, 0.13, M.walnutRaw); box(body, 0.38, 0.46, 0.33, 0.345, -0.13, 0.13, M.walnutRaw);
  // niche behind the right panel
  const niche = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.24), M.velvet); niche.position.set(0.425, 0.23, 0); niche.receiveShadow = true; body.add(niche);
  box(body, 0.38, 0.39, 0.13, 0.33, -0.12, 0.12, M.walnutRaw);

  // ---------------------------------------------------------------- right panel (slides back)
  const panel = new THREE.Group(); body.add(panel);
  const panelMesh = box(panel, 0.5, 0.511, 0.125, 0.335, -0.13, 0.13, M.walnut, { r: 0.003 });
  const grip = cyl(panel, 0.018, 0.005, M.brass, V(0.512, 0.23, 0.085), 'x'); grip.scale.set(1, 1, 1.4);
  const setPanel = (v) => { S.panel = v; panel.position.z = -v; };
  let lastPanelClick = 0;
  part({ id: 'panel', meshes: [panelMesh, grip], kind: 'drag', cursor: 'grab',
    enabled: () => true,
    grab: () => ({}),
    value: () => S.panel, min: 0, max: 0.22,
    probe: (v) => panel.localToWorld(V(0.512, 0.23, 0.085 - (v - S.panel))),
    set: (v) => {
      const dv = Math.abs(v - S.panel); setPanel(v);
      sound.setGrind(dv * 60, 500);
      if ((v === 0 || v === 0.22) && performance.now() - lastPanelClick > 250 && dv > 0) { sound.click('wood', 0.8); lastPanelClick = performance.now(); }
      if (v >= 0.15 && !S.panelSeen) { S.panelSeen = true; G.changed(); }
    },
    release: () => { sound.setGrind(0); G.changed(); },
  });

  // ---------------------------------------------------------------- the key
  const key = new THREE.Group();
  {
    // the bow faces you, trefoil-style, so it reads as a key from the front
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 12, 40), M.brass); bow.position.set(0, 0, 0.03); bow.castShadow = true;
    const bow2 = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0035, 10, 24), M.brass); bow2.position.set(0, 0, 0.03);
    for (let i = 0; i < 3; i++) { const lobe = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.004, 10, 24), M.brass); const a = Math.PI / 2 + i * Math.PI * 2 / 3; lobe.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0.03); lobe.castShadow = true; key.add(lobe); }
    const collar = cyl(key, 0.0075, 0.008, M.brass, V(0, 0, 0.008), 'z');
    const shaft = cyl(key, 0.0045, 0.08, M.brass, V(0, 0, -0.03), 'z', 16);
    const bit = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.016, 0.014), M.brass); bit.position.set(0, -0.009, -0.062);
    // a wide invisible grab disc so it's easy to wind on a phone
    const grabDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.004, 24), new THREE.MeshBasicMaterial({ visible: false }));
    grabDisc.geometry.rotateX(Math.PI / 2); grabDisc.position.z = 0.03;
    key.add(bow, bow2, bit, grabDisc); key.userData.grab = grabDisc; void collar; void shaft;
  }
  const keyInNiche = () => { key.position.set(0.447, 0.2, 0.02); key.rotation.set(0, Math.PI / 2, 0); body.add(key); };
  const keyInHole = () => { key.position.set(0, 0.30, 0.358); key.rotation.set(0, 0, -S.wind); key.scale.setScalar(1); body.add(key); };
  keyInNiche();

  part({ id: 'key', meshes: [key], kind: 'tap', cursor: 'pointer',
    enabled: () => !S.keyTaken && S.panel >= 0.12,
    tap: () => {
      S.keyTaken = true; sound.click('brass', 0.8); sound.chime(1568, 0.12);
      G.flyAway(key, () => { key.removeFromParent(); }); G.changed();
    },
  });
  // ---------------------------------------------------------------- escutcheon and keyhole
  const esc = new THREE.Group(); body.add(esc); esc.position.set(0, 0.30, 0.35);
  {
    const sh = new THREE.Shape(); sh.absarc(0, 0, 0.042, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0.008, 0.0085, 0, Math.PI * 2, true); sh.holes.push(hole);
    const slot = new THREE.Path(); slot.moveTo(-0.004, 0.004); slot.lineTo(-0.007, -0.02); slot.lineTo(0.007, -0.02); slot.lineTo(0.004, 0.004); sh.holes.push(slot);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 40 });
    const m = shadow(new THREE.Mesh(g, M.brass)); esc.add(m);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), M.black); deep.position.z = 0.0005; esc.add(deep);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.0035, 10, 48), M.brass); ring.position.z = 0.002; ring.castShadow = true; esc.add(ring);
  }
  part({ id: 'keyhole', meshes: [esc], kind: 'tap', cursor: 'pointer',
    enabled: () => !S.keyIn,
    tap: () => { sound.click('brass', 0.5); G.tip(S.keyTaken ? 'A keyhole. Hold the key first: tap it in your tray.' : 'A keyhole, and no key.'); },
    use: (item) => {
      if (item !== 'key') return false;
      S.keyIn = true; keyInHole(); key.position.z = 0.42;
      G.anim(0.35, (t) => { key.position.z = 0.42 - 0.062 * t; }, () => { sound.click('brass', 1); sound.thunk(0.3, 160); });
      G.changed(); return true;
    },
  });
  // winding
  let windClick = 0;
  part({ id: 'wind', meshes: [key], kind: 'drag', cursor: 'grab',
    enabled: () => S.keyIn && !S.lid && !S.lidOpening,
    grab: (hit) => {
      const l = body.worldToLocal(hit.clone()).sub(key.position); l.z = 0.03; const r = Math.hypot(l.x, l.y);
      if (r < 0.03) { const a = Math.atan2(l.y, l.x) || 0.6; l.x = Math.cos(a) * 0.03; l.y = Math.sin(a) * 0.03; }
      return { local: l, w0: S.wind };
    },
    value: () => S.wind, min: 0, max: Math.PI * 4 + 0.01, center: () => body.localToWorld(key.position.clone()),
    probe: (v, g) => {
      return body.localToWorld(g.local.clone().applyAxisAngle(V(0, 0, 1), -(v - g.w0)).add(key.position));
    },
    set: (v) => {
      // ratchet: can slip back only to the last click
      const step = Math.PI / 6, floor = Math.floor(S.wind / step) * step;
      v = Math.max(v, floor);
      const c0 = Math.floor(S.wind / step), c1 = Math.floor(v / step);
      if (c1 > c0) { sound.click('brass', 0.9); windClick++; G.pulse(0.003); }
      S.wind = v; key.rotation.z = -v;
      if (v >= Math.PI * 4 && !S.lidOpening) openLid();
    },
    release: () => G.changed(),
  });

  // ---------------------------------------------------------------- lid
  const lid = new THREE.Group(); lid.position.set(0, 0.45, -0.35); body.add(lid);
  const lidMeshes = [];
  lidMeshes.push(box(lid, -0.508, 0.508, 0.08, 0.122, -0.008, 0.708, M.walnut, { r: 0.01 }));
  lidMeshes.push(box(lid, -0.5, 0.5, 0, 0.08, 0.66, 0.7, M.walnut), box(lid, -0.5, 0.5, 0, 0.08, 0, 0.04, M.walnut));
  lidMeshes.push(box(lid, -0.5, -0.46, 0, 0.08, 0.04, 0.66, M.walnut), box(lid, 0.46, 0.5, 0, 0.08, 0.04, 0.66, M.walnut));
  lidMeshes.push(box(lid, -0.47, 0.47, 0.072, 0.08, 0.03, 0.67, M.walnutRaw));
  const lidTop = plane(lid, 0.96, 0.672, M.lidTop, V(0, 0.1222, 0.35), [-Math.PI / 2, 0, 0]); lidMeshes.push(lidTop);
  const edithNote = plane(lid, 0.3, 0.21, new THREE.MeshStandardMaterial({ map: T.edithNote(), roughness: 0.9, side: THREE.DoubleSide }), V(0.02, 0.0715, 0.36), [Math.PI / 2, 0, 0.04]);
  for (const x of [-0.3, 0.3]) cyl(lid, 0.011, 0.09, M.brass, V(x, 0, -0.004), 'x', 20);
  for (const x of [-1, 1]) for (const z of [0, 1]) box(lid, x > 0 ? 0.486 : -0.512, x > 0 ? 0.512 : -0.486, 0.0, 0.126, z ? 0.686 : -0.012, z ? 0.712 : 0.014, M.brass, { tile: 0.3 });
  // lock plate on the lid's front lip
  box(lid, -0.035, 0.035, 0.012, 0.06, 0.70, 0.704, M.brass, { tile: 0.3 });
  const setLid = (a) => { lid.rotation.x = -a; };
  part({ id: 'lid', meshes: lidMeshes, kind: 'tap', cursor: 'default',
    enabled: () => !S.lid && !S.lidOpening,
    tap: () => { sound.rattle('wood'); G.shake(0.004); G.tip(S.keyIn ? 'Locked. The key still wants winding.' : 'The lid is locked tight.'); },
  });
  function openLid() {
    S.lidOpening = true; sound.spring();
    G.anim(0.25, (t) => setLid(0.04 * Math.sin(t * Math.PI)), () => {
      sound.thunk(0.4, 70); sound.setGrind(0.06, 300);
      G.anim(1.6, (t) => { const e = 1 - Math.pow(1 - t, 3); setLid(1.88 * e + Math.sin(t * Math.PI) * 0.06); }, () => {
        sound.setGrind(0); sound.thunk(0.5, 90); S.lid = true; S.lidOpening = false;
        G.focus({ target: [0, 0.38, 0.0], dist: 1.6, pitch: 1.05, yaw: 0.0 });
        G.solved('edith'); G.changed();
      });
    });
  }

  // ---------------------------------------------------------------- Ruth's tray (1944)
  const tray = new THREE.Group(); body.add(tray);
  const trayMeshes = [];
  trayMeshes.push(box(tray, -0.455, 0.455, 0.37, 0.4, -0.305, 0.305, M.cream, { r: 0.006 }));
  for (const [x0, x1, z0, z1] of [[-0.44, 0.44, -0.29, -0.28], [-0.44, 0.44, 0.28, 0.29], [-0.44, -0.43, -0.28, 0.28], [0.43, 0.44, -0.28, 0.28]]) trayMeshes.push(box(tray, x0, x1, 0.4, 0.403, z0, z1, M.oxblood));
  // little pull tabs
  for (const x of [-0.38, 0.38]) trayMeshes.push(box(tray, x - 0.03, x + 0.03, 0.4, 0.412, 0.25, 0.27, M.oxblood, { r: 0.004 }));
  // dial
  const dial = new THREE.Group(); dial.position.set(-0.2, 0.4, 0.0); tray.add(dial);
  {
    const plateG = new THREE.CylinderGeometry(0.135, 0.138, 0.008, 64);
    const pm = shadow(new THREE.Mesh(plateG, [M.cream, new THREE.MeshPhysicalMaterial({ map: T.dialPlate(), roughness: 0.3, clearcoat: 0.6 }), M.cream]));
    pm.position.y = 0.004; pm.rotation.y = Math.PI / 2; dial.add(pm);
    const cap = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.016, 48), [M.cream, new THREE.MeshPhysicalMaterial({ map: T.dialCap(), roughness: 0.3, clearcoat: 0.6 }), M.cream]));
    cap.position.y = 0.02; cap.rotation.y = Math.PI / 2; dial.add(cap);
    const stop = new THREE.Group(); stop.rotation.y = PHS; dial.add(stop);
    box(stop, 0.1, 0.146, 0.023, 0.03, -0.004, 0.004, M.brass, { tile: 0.3 }); box(stop, 0.139, 0.146, 0.004, 0.03, -0.004, 0.004, M.brass, { tile: 0.3 });
  }
  const wheel = new THREE.Group(); wheel.position.y = 0.009; dial.add(wheel);
  {
    const sh = new THREE.Shape(); sh.absarc(0, 0, 0.124, 0, Math.PI * 2, false);
    const inner = new THREE.Path(); inner.absarc(0, 0, 0.05, 0, Math.PI * 2, true); sh.holes.push(inner);
    for (let k = 1; k <= 10; k++) { const a = PHS + k * 30 * D2R; const h = new THREE.Path(); h.absarc(Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0.0185, 0, Math.PI * 2, true); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 48 });
    g.rotateX(-Math.PI / 2);
    const m = shadow(new THREE.Mesh(g, M.oxblood)); wheel.add(m);
    // fingers go *in* the holes: an invisible lid over the wheel catches them
    const catcher = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.128, 0.002, 40), new THREE.MeshBasicMaterial({ visible: false })); catcher.position.y = 0.013; wheel.add(catcher);
  }
  let dialD = 0, dialReturning = false, dialBuf = '', dialN = 0, dialLast = 0;
  const setDial = (d) => { dialD = d; wheel.rotation.y = -d; };
  part({ id: 'dial', meshes: [wheel], kind: 'drag', cursor: 'grab',
    enabled: () => S.lid && !S.rang && !dialReturning && !S.trayGone,
    grab: (hit) => {
      const l = dial.worldToLocal(hit.clone()); const r = Math.hypot(l.x, l.z);
      if (r < 0.055 || r > 0.13) return null;
      const phi = Math.atan2(-l.z, l.x) + dialD;
      let best = 0, bd = 1e9;
      for (let k = 1; k <= 10; k++) { let dd = Math.abs(((phi - (PHS + k * 30 * D2R)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); if (dd < bd) { bd = dd; best = k; } }
      if (bd > 17 * D2R) return null;
      sound.click('bakelite', 0.4);
      return { k: best };
    },
    value: () => dialD, min: 0, max: (g) => g.k * 30 * D2R, center: () => dial.localToWorld(V(0, 0.012, 0)),
    probe: (v, g) => { const a = PHS + g.k * 30 * D2R - v; return dial.localToWorld(V(Math.cos(a) * 0.092, 0.02, -Math.sin(a) * 0.092)); },
    set: (v, g) => {
      const max = g.k * 30 * D2R;
      if (v >= max - 0.001 && dialD < max - 0.001) sound.click('brass', 0.6);
      sound.setGrind(Math.abs(v - dialD) * 3, 1800); setDial(v);
    },
    release: (g) => {
      sound.setGrind(0);
      const reached = dialD >= g.k * 30 * D2R - 7 * D2R;
      const n = Math.round(dialD / (30 * D2R)); dialReturning = true;
      if (n > 0) sound.rotaryReturn(n);
      const d0 = dialD;
      G.anim(Math.max(0.12, n * 0.062), (t) => setDial(d0 * (1 - t)), () => {
        dialReturning = false;
        if (!reached) return;
        const digit = String(g.k % 10), now = performance.now();
        if (now - dialLast > 6000) { dialBuf = ''; dialN = 0; }
        dialLast = now; dialBuf += digit; dialN++;
        G.dialed?.(dialBuf);
        if (dialBuf.endsWith(CODE)) { dialBuf = ''; dialN = 0; sound.ringing(); setTimeout(() => solveTray(), 1400); return; }
        // a stray digit shouldn't knock the next try out of step: keep whatever tail could still start the number
        while (dialBuf && !CODE.startsWith(dialBuf)) dialBuf = dialBuf.slice(1);
        if (dialBuf) dialN = dialBuf.length;
        else if (dialN >= CODE.length) { dialN = 0; sound.engaged(); G.tip('Engaged. Wrong number.'); }
      });
    },
  });
  // telegram + hidden pencil
  const telegram = plane(tray, 0.31, 0.194, new THREE.MeshStandardMaterial({ map: T.telegram(), roughness: 0.92 }), V(0.205, 0.4035, -0.085), [-Math.PI / 2, 0, 0.05]);
  const ink = plane(tray, 0.31, 0.194, new THREE.MeshBasicMaterial({ map: T.pencil('pos. 4 0 7', 640, 400, 170, 382, 44, -0.04), transparent: true, depthWrite: false }), V(0.205, 0.4045, -0.085), [-Math.PI / 2, 0, 0.05]);
  ink.visible = false; hidden.push(ink);
  trayMeshes.push(telegram);
  // loupe in its velvet hollow
  const hollow = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.004, 32), M.velvetF)); hollow.position.set(0.25, 0.4015, 0.18); hollow.scale.z = 0.8; tray.add(hollow);
  const loupe = new THREE.Group(); loupe.position.set(0.25, 0.404, 0.18); tray.add(loupe);
  {
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.03, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.5, side: THREE.DoubleSide }));
    shell.position.y = 0.015; shell.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.004, 10, 40), M.brass); rim.rotation.x = Math.PI / 2; rim.position.y = 0.03;
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.003, 10, 40), M.brass); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.001;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 32), M.glass); lens.rotation.x = -Math.PI / 2; lens.position.y = 0.029;
    loupe.add(shell, rim, rim2, lens);
  }
  part({ id: 'loupe', meshes: [loupe], kind: 'tap', cursor: 'pointer',
    enabled: () => S.lid && !S.loupe,
    tap: () => { S.loupe = true; sound.click('brass', 0.7); sound.chime(1760, 0.1); G.flyAway(loupe, () => loupe.removeFromParent()); G.changed(); },
  });
  part({ id: 'tray', meshes: trayMeshes, kind: 'tap', cursor: 'default',
    enabled: () => S.lid && !S.rang,
    tap: () => { sound.rattle('bakelite'); G.tip('The tray won’t lift. It’s latched from underneath.'); },
  });
  function trayAway(instant) {
    S.trayGone = true;
    const p0 = tray.position.clone(), r0 = tray.rotation.y;
    const to = (t) => {
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      tray.position.set(p0.x + 1.0 * e, p0.y + Math.sin(t * Math.PI) * 0.3 - 0.37 * e, p0.z - 0.55 * e);
      tray.rotation.y = r0 + 0.5 * e;
    };
    if (instant) { to(1); return; }
    sound.latch();
    G.anim(1.5, to, () => { sound.thunk(0.5, 80); sound.click('bakelite', 1); });
  }
  function solveTray() {
    S.rang = true; G.setLens(false);
    trayAway(false);
    G.focus({ target: [0.03, 0.22, 0], dist: 1.35, pitch: 1.15, yaw: 0 });
    setTimeout(() => { G.solved('ruth'); G.changed(); }, 1700);
  }

  // ---------------------------------------------------------------- June's layer (1977)
  const june = new THREE.Group(); body.add(june);
  box(june, -0.3, 0.11, 0.18, 0.186, -0.22, 0.22, M.teak);
  box(june, -0.29, 0.1, 0.186, 0.2, 0.085, 0.115, M.teak); box(june, -0.29, 0.1, 0.186, 0.2, -0.115, -0.085, M.teak);
  plane(june, 0.36, 0.022, M.felt, V(-0.095, 0.2003, 0.1), [-Math.PI / 2, 0, 0]); plane(june, 0.36, 0.022, M.felt, V(-0.095, 0.2003, -0.1), [-Math.PI / 2, 0, 0]);
  const bars = [];
  for (let i = 0; i < 5; i++) {
    const L = 0.4 - i * 0.04, x = -0.25 + i * 0.08;
    const g = new THREE.Group(); g.position.set(x, 0.207, 0); june.add(g);
    const m = shadow(new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.012, L, 2, 0.003), M.bars[i])); g.add(m);
    for (const z of [-0.1, 0.1]) { const p = cyl(g, 0.004, 0.006, M.chrome, V(0, 0.007, z), 'y', 12); void p; }
    bars.push({ g, m, wob: 0, glow: 0 });
    part({ id: 'bar' + i, meshes: [g], kind: 'tap', cursor: 'pointer', enabled: () => S.trayGone, tap: () => hitBar(i) });
  }
  let seq = [], seqT = 0;
  function hitBar(i, quiet) {
    if (!quiet) sound.chime(NOTES[i], 0.6);
    bars[i].wob = 1; bars[i].glow = Math.max(bars[i].glow, 0.5);
    if (quiet || S.tuned) return;
    const now = performance.now(); if (now - seqT > 7000) seq = []; seqT = now;
    seq.push(i);
    const ok = TUNE.slice(0, seq.length).every((n, k) => n === seq[k]);
    if (!ok) { seq = TUNE[0] === i ? [i] : []; setTimeout(() => sound.dud(110), 120); bars.forEach((b) => { b.held = false; }); return; }
    bars[i].held = true;
    if (seq.length === TUNE.length) { seq = []; setTimeout(solveTune, 700); }
  }
  function solveTune() {
    S.tuned = true; bars.forEach((b) => { b.held = false; });
    sound.musicBox([1046.5, 1318.5, 1568, 2093], 0.12);
    setTimeout(() => { sound.spring(); drawerPop(); G.shake(0.003); }, 900);
    setTimeout(() => { G.solved('june', 'Something clicked low on the front of the box.'); G.changed(); }, 1600);
  }
  // the cassette player
  const deck = new THREE.Group(); june.add(deck);
  box(deck, 0.14, 0.36, 0.18, 0.25, -0.22, 0.24, M.orange, { r: 0.012 });
  box(deck, 0.148, 0.352, 0.248, 0.252, -0.21, 0.232, M.alu, { tile: 0.2 });
  plane(deck, 0.17, 0.106, new THREE.MeshStandardMaterial({ map: T.cassetteLabel(), roughness: 0.5 }), V(0.25, 0.2525, -0.04), [-Math.PI / 2, 0, 0]);
  const hubs = [];
  for (const x of [0.2303, 0.2705]) {
    const h = new THREE.Group(); h.position.set(x, 0.2535, -0.04 + (268 / 320 - 0.5) * 0.106); deck.add(h);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.002, 16), new THREE.MeshStandardMaterial({ color: 0xf0ece2, roughness: 0.6 }));
    h.add(c);
    for (let s = 0; s < 3; s++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0025, 0.0025), M.darkPlastic); sp.rotation.y = s * Math.PI / 3; h.add(sp); }
    hubs.push(h);
  }
  {
    const gc = T.canvas(256, 64), g = gc.getContext('2d'); g.fillStyle = '#2a2420'; g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#0f0c0a'; for (let y = 8; y < 60; y += 9) for (let x = 8; x < 250; x += 9) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    plane(deck, 0.12, 0.032, new THREE.MeshStandardMaterial({ map: T.toTex(gc), roughness: 0.8 }), V(0.205, 0.215, 0.2405), null);
  }
  const playKey = new THREE.Group(); playKey.position.set(0.305, 0.252, 0.185); deck.add(playKey);
  {
    const kc = T.canvas(128, 96), g = kc.getContext('2d'); g.fillStyle = '#d9d9d6'; g.fillRect(0, 0, 128, 96);
    g.fillStyle = '#222'; g.beginPath(); g.moveTo(46, 26); g.lineTo(46, 70); g.lineTo(84, 48); g.closePath(); g.fill();
    const km = shadow(new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.014, 0.05, 2, 0.003), [M.chrome, M.chrome, new THREE.MeshStandardMaterial({ map: T.toTex(kc), metalness: 0.6, roughness: 0.3 }), M.chrome, M.chrome, M.chrome]));
    km.position.y = 0.006; playKey.add(km);
  }
  let playing = false;
  part({ id: 'play', meshes: [playKey], kind: 'tap', cursor: 'pointer',
    enabled: () => S.trayGone,
    tap: () => {
      if (playing) return;
      playing = true; playKey.position.y = 0.246; S.played = true; G.changed();
      const total = sound.tape(TUNE.map((i) => NOTES[i]), 0.62, (k) => { hitBar(TUNE[k], true); });
      setTimeout(() => { playing = false; playKey.position.y = 0.252; sound.click('plastic', 0.8); }, (total || 5) * 1000);
    },
  });

  // ---------------------------------------------------------------- Danny's drawer (2004)
  const drawer = new THREE.Group(); body.add(drawer);
  const drawerMeshes = [];
  drawerMeshes.push(box(drawer, -0.277, 0.277, 0.078, 0.162, 0.31, 0.352, M.walnut));
  box(drawer, -0.27, 0.27, 0.078, 0.088, -0.28, 0.31, M.walnutRaw);
  box(drawer, -0.27, -0.258, 0.088, 0.14, -0.28, 0.31, M.walnutRaw); box(drawer, 0.258, 0.27, 0.088, 0.14, -0.28, 0.31, M.walnutRaw);
  box(drawer, -0.27, 0.27, 0.088, 0.14, -0.28, -0.27, M.walnutRaw);
  const knob = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.016, 24, 16), M.brass)); knob.position.set(0, 0.12, 0.372); drawer.add(knob);
  cyl(drawer, 0.005, 0.02, M.brass, V(0, 0.12, 0.36), 'z', 12);
  drawerMeshes.push(knob);
  plane(drawer, 0.21, 0.123, new THREE.MeshBasicMaterial({ map: T.scrawl(), transparent: true, depthWrite: false, color: 0xc8b8a8 }), V(0.12, 0.0885, 0.17), [-Math.PI / 2, 0, 0]);
  const setDrawer = (v) => { S.drawer = v; drawer.position.z = v; };
  let rattled = false;
  part({ id: 'drawer', meshes: drawerMeshes, kind: 'drag', cursor: 'grab',
    enabled: () => true,
    grab: () => { rattled = false; return {}; },
    value: () => S.drawer, min: 0, max: () => (S.tuned ? 0.34 : 0.005),
    probe: (v) => drawer.localToWorld(V(0, 0.12, 0.372 + (v - S.drawer))),
    set: (v) => {
      const dv = Math.abs(v - S.drawer);
      if (!S.tuned) { if (!rattled && v >= 0.004) { rattled = true; sound.rattle('wood'); G.tip('A drawer, but it won’t open. Something inside holds it.'); } }
      else sound.setGrind(dv * 50, 420);
      setDrawer(v);
    },
    release: () => {
      sound.setGrind(0);
      if (!S.tuned) { G.anim(0.15, (t) => setDrawer(S.drawer * (1 - t))); return; }
      if (S.drawer > 0.12 && S.drawer < 0.34) { const d0 = S.drawer; G.anim(0.3, (t) => setDrawer(d0 + (0.34 - d0) * t), () => { sound.click('wood', 0.9); G.changed(); }); }
      if (S.drawer >= 0.12) G.focus({ target: [-0.06, 0.12, 0.47], size: [0.62, 0.5], pitch: 0.95, yaw: 0.08 });
      G.changed();
    },
  });
  function drawerPop() { G.anim(0.2, (t) => setDrawer(0.022 * t)); }

  // the phone
  const phone = new THREE.Group(); phone.position.set(-0.08, 0.088, 0.13); drawer.add(phone);
  const PW = 0.082, PL = 0.13, PT = 0.014;
  const phoneBase = shadow(new THREE.Mesh(new RoundedBoxGeometry(PW, PT, PL, 2, 0.006), M.silver)); phoneBase.position.set(0, PT / 2, PL / 2); phone.add(phoneBase);
  const keyMeshes = [];
  T.PHONE_KEYS.forEach((k, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.023, 0.004, 0.0165, 1, 0.0015), [M.darkPlastic, M.darkPlastic, new THREE.MeshStandardMaterial({ map: T.phoneKeyTex(k), roughness: 0.4 }), M.darkPlastic, M.darkPlastic, M.darkPlastic]);
    m.position.set((c - 1) * 0.0255, PT + 0.001, 0.046 + r * 0.0195); phone.add(m); keyMeshes.push(m);
    part({ id: 'pk' + k[0], meshes: [m], kind: 'tap', cursor: 'pointer', enabled: () => S.phone >= 2 && !S.pinOk, tap: () => phoneKey(k[0], m) });
  });
  // nav pad
  const nav = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 24), M.chrome)); nav.position.set(0, PT + 0.001, 0.024); phone.add(nav);
  const lidG = new THREE.Group(); lidG.position.set(0, PT, 0.002); phone.add(lidG);
  const phoneLid = shadow(new THREE.Mesh(new RoundedBoxGeometry(PW, PT, PL, 2, 0.006), M.silver)); phoneLid.position.set(0, PT / 2, PL / 2); lidG.add(phoneLid);
  const logo = plane(lidG, 0.05, 0.019, new THREE.MeshStandardMaterial({ map: T.phoneLogo(), metalness: 0.6, roughness: 0.35 }), V(0, PT + 0.0005, PL * 0.7), [-Math.PI / 2, 0, 0]);
  void logo;
  const scrCanvas = T.canvas(256, 320), scrTex = T.toTex(scrCanvas), scrCtx = scrCanvas.getContext('2d');
  const drawScreen = (mode, data) => { scrCtx.drawImage(T.phoneScreen(mode, data), 0, 0); scrTex.needsUpdate = true; };
  drawScreen('off');
  const screen = plane(lidG, 0.064, 0.08, new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false, color: 0xd8d8d8 }), V(0, -0.0006, PL * 0.55), [Math.PI / 2, 0, 0]);
  void screen;
  let pinBuf = '';
  const setPhone = (v) => { S.phone = v; lidG.rotation.x = -v * 1.4; };
  part({ id: 'phone', meshes: [phoneLid, phoneBase], kind: 'drag', cursor: 'grab',
    enabled: () => S.drawer >= 0.2 && S.phone < 2,
    grab: () => ({}),
    value: () => S.phone, min: 0, max: 2,
    probe: (v) => lidG.parent.localToWorld(V(0, PT + 0.007, 0.002).add(V(0, 0.007, 0.12).applyAxisAngle(V(1, 0, 0), -v * 1.4))),
    set: (v) => setPhone(v),
    release: () => {
      if (S.phone > 1.0) {
        const p0 = S.phone; G.anim(0.25, (t) => setPhone(p0 + (2 - p0) * t), () => {
          sound.click('plastic', 1); sound.click('plastic', 0.6, 0.05); drawScreen('pin', '');
          sound.phoneBeeps(true);
          G.focus({ target: [-0.08, 0.1, 0.495], size: [0.14, 0.27], pitch: 1.1, yaw: 0 });
          G.changed();
        });
      } else { const p0 = S.phone; G.anim(0.2, (t) => setPhone(p0 * (1 - t)), () => sound.click('plastic', 0.6)); }
    },
  });
  function phoneKey(k, m) {
    sound.dtmf(k); m.position.y = PT; setTimeout(() => { m.position.y = PT + 0.001; }, 120);
    if (!/[0-9]/.test(k)) return;
    pinBuf += k; drawScreen('pin', pinBuf);
    if (pinBuf.length === 4) {
      const ok = pinBuf === PIN; pinBuf = '';
      setTimeout(() => {
        if (ok) {
          S.pinOk = true; drawScreen('ok'); sound.phoneBeeps(true);
          setTimeout(() => { sound.latch(); }, 900);
          setTimeout(() => { G.solved('danny', 'Something clicked on the left side of the box.'); G.changed(); }, 1300);
        } else { drawScreen('wrong'); sound.phoneBeeps(false); setTimeout(() => { if (!S.pinOk) drawScreen('pin', pinBuf); }, 1100); }
      }, 250);
    }
  }

  // ---------------------------------------------------------------- the clock, the heart (Edith again)
  const door = new THREE.Group(); door.position.set(-0.5, 0.26, -0.125); body.add(door);
  box(door, -0.008, 0, -0.125, 0.125, 0, 0.25, M.brass, { tile: 0.4 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.1, 64), new THREE.MeshPhysicalMaterial({ map: T.clockFace(), roughness: 0.25, clearcoat: 0.8 }));
  face.geometry.rotateY(-Math.PI / 2); face.position.set(-0.0085, 0, 0.125); face.receiveShadow = true; door.add(face);
  const faceRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.004, 10, 64), M.brassDark); faceRing.geometry.rotateY(Math.PI / 2); faceRing.position.set(-0.009, 0, 0.125); door.add(faceRing);
  for (const [y, z] of [[-0.11, 0.015], [0.11, 0.015], [-0.11, 0.235], [0.11, 0.235]]) { const s = cyl(door, 0.005, 0.004, M.brassDark, V(-0.009, y, z), 'x', 12); void s; }
  const pivot = new THREE.Group(); pivot.position.set(-0.012, 0, 0.125); door.add(pivot);
  const handMat = new THREE.MeshStandardMaterial({ color: 0x1b1a22, metalness: 0.8, roughness: 0.35 });
  function makeHand(len, w, x) {
    const g = new THREE.Group(); g.position.x = x; pivot.add(g);
    const sh = new THREE.Shape(); sh.moveTo(-w * 0.5, -0.012); sh.lineTo(-w * 0.35, len * 0.7); sh.lineTo(-w * 1.3, len * 0.78); sh.lineTo(0, len); sh.lineTo(w * 1.3, len * 0.78); sh.lineTo(w * 0.35, len * 0.7); sh.lineTo(w * 0.5, -0.012); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.0015, bevelEnabled: false }); geo.rotateY(-Math.PI / 2);
    const m = shadow(new THREE.Mesh(geo, handMat)); g.add(m);
    const grab = new THREE.Mesh(new THREE.BoxGeometry(0.006, len * 0.75, 0.03), new THREE.MeshBasicMaterial({ visible: false })); grab.position.y = len * 0.55; g.add(grab);
    return g;
  }
  const hourH = makeHand(0.055, 0.006, 0), minH = makeHand(0.083, 0.004, -0.003);
  const pin = cyl(pivot, 0.005, 0.004, M.brass, V(-0.003, 0, 0), 'x', 16); void pin;
  const setHands = () => { hourH.rotation.x = S.hour * 30 * D2R + (S._hDrag || 0); minH.rotation.x = S.minute * 30 * D2R + (S._mDrag || 0); };
  setHands();
  // bezel
  const bezel = new THREE.Group(); bezel.position.set(-0.019, 0, 0.233); door.add(bezel);
  {
    const ring = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.007, 12, 64), M.brass)); ring.geometry.rotateY(Math.PI / 2); ring.position.z = -0.108; bezel.add(ring);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.102, 48), M.glass); glass.geometry.rotateY(-Math.PI / 2); glass.position.z = -0.108; bezel.add(glass);
    const tab = box(bezel, -0.006, 0.0, -0.012, 0.012, -0.004, 0.012, M.brass, { tile: 0.3 }); void tab;
  }
  part({ id: 'bezel', meshes: [bezel], kind: 'tap', cursor: 'pointer',
    enabled: () => !S.bezel,
    tap: () => {
      if (!S.pinOk) { sound.rattle('brass'); G.tip('The glass won’t open. Something inside the box is holding it shut.'); return; }
      S.bezel = true; sound.click('brass', 1);
      G.anim(0.7, (t) => { bezel.rotation.y = 1.9 * (1 - Math.pow(1 - t, 3)); }, () => sound.click('brass', 0.5));
      G.focus({ target: [-0.5, 0.26, 0], size: [0.34, 0.34], pitch: 0.12, yaw: -Math.PI / 2 });
      G.changed();
    },
  });
  for (const [h, key2] of [[hourH, 'hour'], [minH, 'minute']]) {
    const dk = key2 === 'hour' ? '_hDrag' : '_mDrag';
    let last = 0;
    part({ id: key2, meshes: [h], kind: 'drag', cursor: 'grab',
      enabled: () => S.bezel && !S.heart,
      grab: () => { S[dk] = 0; last = 0; return { base: S[key2] * 30 * D2R, len: key2 === 'hour' ? 0.05 : 0.075 }; },
      value: () => S[dk] || 0, min: -1e9, max: 1e9, center: () => pivot.localToWorld(V(0, 0, 0)),
      probe: (v, g) => pivot.localToWorld(V(0, Math.cos(g.base + v) * g.len, Math.sin(g.base + v) * g.len)),
      set: (v) => {
        S[dk] = v; setHands();
        const c = Math.round(v / (30 * D2R)); if (c !== last) { last = c; sound.click('brass', 0.45); }
      },
      release: () => {
        const total = S[key2] + Math.round(S[dk] / (30 * D2R));
        S[key2] = ((total % 12) + 12) % 12; S[dk] = 0; setHands(); sound.click('brass', 0.8);
        G.changed();
        if (S.hour === 4 && S.minute === 2 && S.pinOk) setTimeout(openHeart, 500);
      },
    });
  }
  function openHeart() {
    if (S.heart) return;
    S.heart = true; sound.latch(); sound.musicBox([523.25, 659.25, 783.99, 1046.5, 1318.5, 1568], 0.15, 0.4);
    G.anim(1.4, (t) => { door.rotation.y = -1.75 * (1 - Math.pow(1 - t, 3)); }, () => sound.thunk(0.3, 110));
    G.focus({ target: [-0.42, 0.26, 0.02], size: [0.42, 0.4], pitch: 0.25, yaw: -1.15 });
    setTimeout(() => { G.solved('heart'); G.changed(); }, 2400);
  }

  // ---------------------------------------------------------------- per-frame bits
  let hubA = 0;
  function update(dt) {
    for (const b of bars) {
      b.wob = Math.max(0, b.wob - dt * 2.2);
      b.g.rotation.z = Math.sin(performance.now() * 0.06) * 0.03 * b.wob;
      b.g.position.y = 0.207 + Math.sin(performance.now() * 0.08) * 0.0012 * b.wob;
      const target = b.held ? 0.18 : 0; b.glow = Math.max(target, b.glow - dt * 1.2);
      b.m.material.emissiveIntensity = b.glow;
    }
    if (playing) { hubA += dt * 5; hubs[0].rotation.y = hubA; hubs[1].rotation.y = hubA * 1.4; }
  }

  // ---------------------------------------------------------------- restore a saved state instantly
  function restore() {
    setPanel(S.panel);
    if (S.keyTaken && !S.keyIn) key.removeFromParent();
    if (S.keyIn) keyInHole();
    S.lidOpening = false; S._hDrag = 0; S._mDrag = 0;
    if (S.wind >= Math.PI * 4) S.lid = true;
    if (S.lid) setLid(1.88);
    if (S.loupe) loupe.removeFromParent();
    if (S.rang) trayAway(true);
    if (S.drawer || S.tuned) setDrawer(S.tuned ? Math.max(S.drawer, 0.022) : 0);
    if (S.phone >= 2) { setPhone(2); drawScreen(S.pinOk ? 'ok' : 'pin', ''); } else setPhone(0);
    if (S.bezel) bezel.rotation.y = 1.9;
    setHands();
    if (S.heart) door.rotation.y = -1.75;
  }

  // where a hint's glint should sit, per stage
  const glints = {
    panel: () => panel.localToWorld(V(0.515, 0.23, 0.085)), key: () => body.localToWorld(V(0.49, 0.2, 0.02)),
    keyhole: () => V(0, 0.3, 0.37), wind: () => V(0, 0.3, 0.39), loupe: () => loupe.getWorldPosition(V()).add(V(0, 0.04, 0)),
    lens: () => telegram.getWorldPosition(V()).add(V(0, 0.02, 0)), dial: () => dial.localToWorld(V(0, 0.04, 0)),
    play: () => playKey.getWorldPosition(V()).add(V(0, 0.02, 0.02)), tune: () => V(-0.09, 0.24, 0.0),
    drawer: () => knob.getWorldPosition(V()).add(V(0, 0, 0.02)), flip: () => phone.localToWorld(V(0, 0.04, 0.1)),
    pin: () => phone.localToWorld(V(0, 0.03, 0.07)), bezel: () => door.localToWorld(V(-0.03, 0, 0.125)), clock: () => door.localToWorld(V(-0.03, 0, 0.125)),
  };
  const setLens = (on) => { for (const h of hidden) h.visible = on; };
  const dialPath = (k) => { const pts = []; for (let i = 0; i <= 24; i++) { const d = (k * 30 + 4) * D2R * i / 24, a = PHS + k * 30 * D2R - d; pts.push(dial.localToWorld(V(Math.cos(a) * 0.092, 0.012, -Math.sin(a) * 0.092))); } return pts; };
  return { root, parts, update, restore, glints, setLens, hitBar, solveTray, openHeart, dialPath };
}
