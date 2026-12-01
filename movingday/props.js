// Moving Day — the things you carry, built from simple shapes at their real size, centred on their box
import * as THREE from 'three';
import { KINDS } from './levels.js';
import { labelTex, boxTex, cerealTex, vanTex } from './tex.js';

const mats = {};
function mat(col, extra = {}) {
  const k = col + JSON.stringify(extra);
  return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.8, ...extra }));
}
let STICKER;
function sticker() {
  return STICKER || (STICKER = new THREE.MeshStandardMaterial({ map: labelTex('TO VAN', { w: 256, h: 128, font: '62px "Sedgwick Ave", sans-serif', rot: -0.05 }), roughness: 0.6, transparent: true, alphaTest: 0.3 }));
}
const boxTexCache = {};
function kraftBox(word) { return boxTexCache[word] || (boxTexCache[word] = new THREE.MeshStandardMaterial({ map: boxTex(word), roughness: 0.9 })); }

function box(g, w, h, d, x, y, z, m, shadow = true) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); me.castShadow = shadow; me.receiveShadow = true; g.add(me); return me;
}
function cyl(g, r0, r1, h, x, y, z, m, seg = 16) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
  me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; g.add(me); return me;
}

const B = {
  shoebox(g, [w, h, d]) {
    box(g, w * 0.97, h * 0.8, d * 0.97, 0, -h * 0.1, 0, mat(0xd2642f));
    box(g, w, h * 0.3, d, 0, h * 0.35, 0, mat(0xe9e0cc));
    box(g, w * 0.5, h * 0.05, d * 0.5, 0, h * 0.51, 0, mat(0xd2642f));
  },
  wardrobe(g, [w, h, d]) {
    const wood = mat(0x7a5236), dark = mat(0x5a3a26);
    box(g, w, h * 0.94, d, 0, h * 0.03, 0, wood);
    box(g, w * 1.03, h * 0.04, d * 1.04, 0, h * 0.48, 0, dark);
    box(g, w * 0.46, h * 0.82, 0.02, -w * 0.245, h * 0.04, d / 2 + 0.005, mat(0x86603f));
    box(g, w * 0.46, h * 0.82, 0.02, w * 0.245, h * 0.04, d / 2 + 0.005, mat(0x86603f));
    box(g, 0.02, 0.16, 0.03, -0.04, h * 0.05, d / 2 + 0.03, mat(0xc9a64a, { metalness: 0.6, roughness: 0.35 }));
    box(g, 0.02, 0.16, 0.03, 0.04, h * 0.05, d / 2 + 0.03, mat(0xc9a64a, { metalness: 0.6, roughness: 0.35 }));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, h * 0.06, 0.06, sx * (w / 2 - 0.06), -h * 0.47, sz * (d / 2 - 0.06), dark);
  },
  lamp(g, [w, h, d]) {
    const brass = mat(0xb08d4c, { metalness: 0.5, roughness: 0.4 });
    cyl(g, w * 0.4, w * 0.45, 0.04, 0, -h / 2 + 0.02, 0, brass);
    cyl(g, 0.014, 0.014, h * 0.75, 0, -h / 2 + h * 0.375, 0, brass);
    const sh = cyl(g, w * 0.3, w * 0.5, h * 0.24, 0, h / 2 - h * 0.12, 0, mat(0xf1d9a4, { emissive: 0x6b4a18, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
    sh.castShadow = true;
  },
  fridge(g, [w, h, d]) {
    const body = mat(0xb7d6c4, { roughness: 0.45 });
    box(g, w, h * 0.96, d, 0, h * 0.02, 0, body);
    box(g, w * 0.98, 0.012, 0.01, 0, h * 0.18, d / 2 + 0.002, mat(0x7a948a));
    box(g, 0.035, h * 0.2, 0.05, w * 0.36, h * 0.3, d / 2 + 0.02, mat(0xd8d2c4, { metalness: 0.6, roughness: 0.3 }));
    box(g, 0.035, h * 0.12, 0.05, w * 0.36, h * 0.02, d / 2 + 0.02, mat(0xd8d2c4, { metalness: 0.6, roughness: 0.3 }));
    box(g, w * 0.9, h * 0.04, d * 0.9, 0, -h * 0.48, 0, mat(0x333333));
  },
  kettle(g, [w, h, d]) {
    const c = mat(0xc84b3a, { roughness: 0.35 });
    cyl(g, w * 0.34, w * 0.45, h * 0.68, -w * 0.05, -h * 0.13, 0, c, 20);
    cyl(g, w * 0.12, w * 0.3, h * 0.08, -w * 0.05, h * 0.25, 0, c, 16);
    box(g, w * 0.06, h * 0.06, w * 0.06, -w * 0.05, h * 0.32, 0, mat(0x222222));
    const sp = box(g, w * 0.32, w * 0.08, w * 0.08, w * 0.32, -h * 0.05, 0, c); sp.rotation.z = 0.6;
    box(g, w * 0.06, h * 0.42, w * 0.08, -w * 0.46, h * 0.0, 0, mat(0x222222));
  },
  toaster(g, [w, h, d]) {
    const ch = mat(0xd9dcdf, { metalness: 0.75, roughness: 0.25 });
    box(g, w, h * 0.92, d, 0, -h * 0.04, 0, ch);
    for (const x of [-w * 0.2, w * 0.2]) box(g, w * 0.3, h * 0.04, d * 0.4, x, h * 0.43, 0, mat(0x151515));
    box(g, w * 0.08, h * 0.08, 0.03, w * 0.5, h * 0.1, 0, mat(0x222222));
    box(g, w * 0.9, h * 0.06, d * 0.9, 0, -h * 0.47, 0, mat(0x222222));
  },
  cereal(g, [w, h, d]) {
    const front = new THREE.MeshStandardMaterial({ map: cerealTex(), roughness: 0.7 });
    const side = mat(0xe58a2e);
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, front, front]);
    me.castShadow = me.receiveShadow = true; g.add(me);
  },
  stool(g, [w, h, d]) {
    const wd = mat(0xb07a45);
    cyl(g, w / 2, w / 2, 0.05, 0, h / 2 - 0.025, 0, wd, 20);
    for (const a of [0.8, 2.37, 3.93, 5.5]) {
      const l = cyl(g, 0.02, 0.022, h - 0.05, Math.cos(a) * w * 0.34, -0.025, Math.sin(a) * w * 0.34, wd, 8);
      l.rotation.set(Math.sin(a) * -0.08, 0, Math.cos(a) * 0.08);
    }
    box(g, w * 0.6, 0.02, 0.02, 0, -h * 0.15, 0, wd);
  },
  door(g, [w, h, d]) {
    const p = mat(0xf2ede2);
    box(g, w, h, d, 0, 0, 0, p);
    for (const z of [-d * 0.22, d * 0.22]) box(g, w * 0.7, 0.01, d * 0.38, 0, h / 2 + 0.004, z, mat(0xe6e0d2));
    cyl(g, 0.03, 0.03, 0.05, w * 0.4, h / 2 + 0.03, 0, mat(0xc9a64a, { metalness: 0.7, roughness: 0.3 }), 12);
  },
  piano(g, [w, h, d]) {
    const wd = mat(0x3a2418, { roughness: 0.4 });
    box(g, w, h * 0.72, d * 0.55, 0, h * 0.14, -d * 0.22, wd);
    box(g, w, h * 0.08, d * 0.75, 0, -h * 0.06, -d * 0.12, wd);
    box(g, w * 0.92, h * 0.03, d * 0.25, 0, h * -0.005, d * 0.13, mat(0xf4efe2));
    for (let i = 0; i < 22; i++) if (i % 7 !== 2 && i % 7 !== 6) box(g, w * 0.012, h * 0.025, d * 0.14, -w * 0.44 + i * w * 0.04 + w * 0.02, h * 0.02, d * 0.09, mat(0x111111), false);
    for (const x of [-w * 0.45, w * 0.45]) box(g, 0.06, h * 0.45, 0.06, x, -h * 0.28, d * 0.2, wd);
    box(g, w, h * 0.1, d * 0.55, 0, -h * 0.45, -d * 0.22, wd);
    box(g, w * 0.5, h * 0.12, 0.01, 0, h * 0.18, d * 0.06, mat(0x2a1a10));
  },
  records(g, [w, h, d]) {
    const wd = mat(0xa8865a);
    box(g, w, h * 0.08, d, 0, -h * 0.46, 0, wd);
    for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) box(g, 0.02, h, d, x, 0, 0, wd);
    for (const z of [-d / 2 + 0.01, d / 2 - 0.01]) box(g, w, h * 0.5, 0.02, 0, -h * 0.2, z, wd);
    const cols = [0xc23b22, 0x2f5d8a, 0xe2b13c, 0x1d1d1d, 0x6a8f5d, 0xd9cbb0, 0x8b3a62];
    for (let i = 0; i < 9; i++) box(g, w * 0.88, h * 0.9, 0.012, 0, 0.02 + (i % 2) * 0.01, -d / 2 + 0.05 + i * (d - 0.1) / 8, mat(cols[i % cols.length]));
  },
  carrier(g, [w, h, d]) {
    const sh = mat(0x5b8fa8, { roughness: 0.5 });
    box(g, w, h * 0.55, d, 0, h * 0.2, 0, sh);
    box(g, w, h * 0.42, d, 0, -h * 0.28, 0, mat(0xe6dfcf, { roughness: 0.5 }));
    const gr = mat(0x9aa0a4, { metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < 6; i++) box(g, 0.008, h * 0.7, 0.012, -w * 0.4 + i * w * 0.16, 0, d / 2 + 0.006, gr, false);
    box(g, w * 0.86, 0.01, 0.012, 0, h * 0.3, d / 2 + 0.006, gr, false);
    box(g, w * 0.86, 0.01, 0.012, 0, -h * 0.3, d / 2 + 0.006, gr, false);
    box(g, w * 0.5, h * 0.08, 0.04, 0, h * 0.53, 0, sh);
    for (const x of [-0.035, 0.035]) box(g, 0.022, 0.014, 0.005, x, 0.01, d / 2 - 0.03, new THREE.MeshBasicMaterial({ color: 0xd8f070 }), false);
  },
  fig(g, [w, h, d]) {
    cyl(g, w * 0.36, w * 0.28, h * 0.26, 0, -h / 2 + h * 0.13, 0, mat(0xb4593a), 16);
    cyl(g, 0.02, 0.03, h * 0.5, 0, -h * 0.1, 0, mat(0x6b4b33), 6);
    const lf = mat(0x4f7a3d, { roughness: 0.7 }), lf2 = mat(0x5f8d48, { roughness: 0.7 });
    const pts = [[0, 0.28, 0, 0.2], [-0.12, 0.18, 0.05, 0.15], [0.12, 0.12, -0.04, 0.16], [0.04, 0.38, 0.06, 0.13], [-0.06, 0.05, -0.08, 0.13], [0.1, 0.3, 0.1, 0.11]];
    pts.forEach(([x, y, z, r], i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * h * 0.85, 0), i % 2 ? lf : lf2); m.position.set(x * h, y * h, z * h); m.castShadow = true; g.add(m); });
  },
  brick(g, [w, h, d]) { box(g, w, h, d, 0, 0, 0, mat(0xa0482e, { roughness: 0.95 })); box(g, w * 0.5, 0.004, d * 0.4, 0, h / 2, 0, mat(0x7a321f)); },
  parcel(g, [w, h, d]) {
    box(g, w, h, d, 0, 0, 0, kraftBox(''));
    box(g, w * 1.002, h * 1.002, 0.05, 0, 0, 0, mat(0xd9c38e, { roughness: 0.5 }));
    box(g, 0.14, 0.004, 0.09, w * 0.2, h / 2 + 0.002, d * 0.2, mat(0xf4f0e6));
  },
  couch(g, [w, h, d]) {
    const v = mat(0x2f6b6a, { roughness: 0.95 }), v2 = mat(0x37797a, { roughness: 0.95 });
    box(g, w, h * 0.36, d, 0, -h * 0.22, 0, v);
    box(g, w, h * 0.62, d * 0.24, 0, h * 0.19, -d * 0.38, v);
    for (const x of [-w / 2 + 0.09, w / 2 - 0.09]) box(g, 0.18, h * 0.6, d, x, -h * 0.1, 0, v);
    for (const x of [-w * 0.21, w * 0.21]) box(g, w * 0.4, h * 0.14, d * 0.7, x, h * 0.03, d * 0.1, v2);
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) cyl(g, 0.03, 0.025, h * 0.12, x, -h / 2 + h * 0.06, z, mat(0x3a2418), 8);
  },
  books(g, [w, h, d]) {
    const k = kraftBox('BOOKS');
    const plain = new THREE.MeshStandardMaterial({ map: boxTex(''), roughness: 0.9 });
    const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [plain, plain, plain, plain, k, plain]);
    me.castShadow = me.receiveShadow = true; g.add(me);
    box(g, w * 1.004, 0.004, 0.06, 0, h / 2, 0, mat(0xd9c38e, { roughness: 0.4 }));
  },
  van(g) {
    const P = KINDS.van.parts;
    const white = mat(0xf1ece1, { roughness: 0.55 }), inner = mat(0x8f8778, { roughness: 0.9 });
    const side = new THREE.MeshStandardMaterial({ map: vanTex(), roughness: 0.55 });
    const add = (p, m) => { const s = p.max.map((v, i) => v - p.min[i]), c = p.max.map((v, i) => (v + p.min[i]) / 2); return box(g, s[0], s[1], s[2], c[0], c[1], c[2], m); };
    add(P[0], mat(0x444444)); add(P[4], white);
    // cargo sides with the livery outside
    for (const [p, out] of [[P[2], 1], [P[3], 0]]) { const s = p.max.map((v, i) => v - p.min[i]), c = p.max.map((v, i) => (v + p.min[i]) / 2);
      const faces = out ? [inner, side, white, white, white, white] : [side, inner, white, white, white, white];
      const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), faces); m.position.set(...c); m.castShadow = m.receiveShadow = true; g.add(m); }
    // cab: lower body plus windscreen
    box(g, 0.3, 0.13, 0.18, 0, -0.045, -0.21, white);
    const ws = box(g, 0.29, 0.1, 0.15, 0, 0.065, -0.195, mat(0x2d3b45, { roughness: 0.15, metalness: 0.3 })); ws.scale.z = 1;
    box(g, 0.3, 0.015, 0.16, 0, 0.12, -0.2, white);
    box(g, 0.27, 0.01, 0.41, 0, -0.105, 0.09, inner);       // load floor
    box(g, 0.27, 0.25, 0.008, 0, 0.015, -0.116, inner);     // bulkhead
    for (const z of [-0.2, 0.2]) for (const x of [-0.15, 0.15]) { const wh = cyl(g, 0.045, 0.045, 0.035, x, -0.155, z, mat(0x1e1e1e), 16); wh.rotation.z = Math.PI / 2; }
    for (const x of [-0.11, 0.11]) box(g, 0.04, 0.02, 0.005, x, -0.07, -0.302, mat(0xfff2c0, { emissive: 0xffe9a0, emissiveIntensity: 0.4 }));
    box(g, 0.32, 0.025, 0.02, 0, -0.13, 0.3, mat(0x333333));
  },
};

export function buildItem(it) {
  const g = new THREE.Group();
  const size = it.half.map((v) => v * 2);
  (B[it.kind] || ((gg, s) => box(gg, s[0], s[1], s[2], 0, 0, 0, mat(0xaaaaaa))))(g, size);
  if (it.sticker) {
    const sw = Math.min(size[0] * 0.6, 0.22, size[1] * 1.6), sh = sw / 2;
    const st = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sticker());
    st.position.set(it.kind === 'fig' ? 0 : size[0] * 0.12, it.kind === 'fig' ? -size[1] * 0.4 : Math.min(size[1] * 0.2, size[1] / 2 - sh / 2 - 0.005), size[2] / 2 + (it.kind === 'fig' ? size[0] * 0.1 : 0.008));
    if (it.kind === 'lamp') { st.position.set(0, size[1] * 0.38, size[0] * 0.42); }
    st.rotation.z = -0.06;
    g.add(st);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), sticker());
    top.rotation.x = -Math.PI / 2; top.position.set(-size[0] * 0.1, size[1] / 2 + 0.006, 0);
    if (it.kind === 'fig' || it.kind === 'lamp' || it.kind === 'kettle') top.visible = false;
    g.add(top);
    g.userData.stickers = [st, top];
  }
  return g;
}
