// Marco: everything you see. Built fresh for each chapter from game.js's place.
import * as THREE from 'three';
import { vnoise, riverZ, RIVER_HALF, FORD_X } from './game.js';

const C = (h) => new THREE.Color(h);

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);
    this.camera.rotation.order = 'YXZ';
    this.scene = null;
    this.time = 0;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 78 : 68;
    this.camera.updateProjectionMatrix();
  }

  build(g) {
    if (this.scene) this.dispose();
    const ch = g.ch, P = g.place;
    this.g = g;
    const scene = this.scene = new THREE.Scene();
    this.fogBase = C(ch.fog);
    scene.fog = new THREE.FogExp2(ch.fog, ch.density);
    scene.background = C(ch.sky);
    const dusk = !!ch.ridge;
    this.hemi = new THREE.HemisphereLight(dusk ? 0xf0d2c0 : 0xf2f1ea, dusk ? 0x4a3d40 : 0x4f5a48, dusk ? 1.6 : 1.9);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(dusk ? 0xffc9a0 : 0xfff6e6, dusk ? 0.9 : 0.7);
    sun.position.set(-30, 50, 20);
    scene.add(sun);

    this.buildGround(P);
    this.buildThings(P);
    this.buildTufts(P);
    this.buildFen();
    this.buildFx();
    if (ch.river) this.buildRiver(P);
    this.lastTuft = null;
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose(); m.dispose(); });
    });
    this.scene = null;
  }

  // ------------------------------------------------------------- ground
  buildGround(P) {
    const ch = P.ch, R = ch.radius + 70, seg = 150;
    const geo = new THREE.PlaneGeometry(R * 2, R * 2, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const heather = C(ch.ridge ? 0x5b4652 : 0x5f4a5a), moss = C(0x6d7a4c), straw = C(0x9c9168), peat = C(0x4a3f33), mud = C(0x5b5346), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, P.height(x, z));
      const a = vnoise(x / 9, z / 9, ch.seed + 3), b = vnoise(x / 23, z / 23, ch.seed + 5), c = vnoise(x / 3, z / 3, ch.seed + 9);
      tmp.copy(moss).lerp(heather, smooth01((b - 0.4) * 3)).lerp(straw, smooth01((a - 0.62) * 4) * 0.7).lerp(peat, c * 0.25);
      if (ch.farm) { const d = Math.hypot(x - ch.farm.x, z - ch.farm.z); if (d < 24) tmp.lerp(mud, (1 - d / 24) * 0.6); }
      if (ch.river) { const dz = Math.abs(z - riverZ(x)); if (dz < RIVER_HALF + 2.5) tmp.lerp(mud, 0.6); }
      if (ch.ring) { const d = Math.hypot(x - ch.ring.x, z - ch.ring.z); if (d < 26) tmp.lerp(straw, 0.25 * (1 - d / 26)); }
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.scene.add(m);
  }

  // ------------------------------------------------------------- rocks, stones, walls, trees
  buildThings(P) {
    const rockGeos = [0, 1, 2, 3, 4].map((k) => lumpy(new THREE.IcosahedronGeometry(1, 2), 0.28, 31 + k * 17));
    const rockMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const stoneGeo = lumpy(new THREE.BoxGeometry(1, 1, 1, 3, 6, 2), 0.12, 77, true);
    const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x3b342e });
    for (const c of P.circles) {
      let m;
      if (c.kind === 'rock' || c.kind === 'step') {
        m = new THREE.Mesh(rockGeos[c.seed % 5], rockMat);
        const s = c.kind === 'step' ? 0.75 : c.r * 1.05;
        m.scale.set(s, c.kind === 'step' ? 0.3 : c.h * 0.8, s * (0.8 + (c.seed % 7) / 20));
        m.position.set(c.x, (c.kind === 'step' ? P.waterY(c.x) - 0.05 : c.y + c.h * 0.15), c.z);
        m.rotation.y = c.seed;
      } else if (c.kind === 'stone' || c.kind === 'fallen') {
        m = new THREE.Mesh(stoneGeo, rockMat);
        if (c.kind === 'fallen') { m.scale.set(1.1, 3.2, 0.7); m.rotation.set(Math.PI / 2 - 0.08, c.rot, 0); m.position.set(c.x, c.y + 0.35, c.z); }
        else { m.scale.set(1.3, c.h, 0.7); m.rotation.set((c.seed % 5 - 2) * 0.03, c.rot + Math.PI / 2, (c.seed % 3 - 1) * 0.05); m.position.set(c.x, c.y + c.h / 2 - 0.2, c.z); }
      } else if (c.kind === 'tree') {
        m = thornTree(c, barkMat);
        m.position.set(c.x, c.y - 0.1, c.z);
      } else if (c.kind === 'post') {
        m = new THREE.Mesh(new THREE.BoxGeometry(0.16, c.h, 0.16), barkMat);
        m.position.set(c.x, c.y + c.h / 2, c.z);
        if (P.ch.river && c === P.circles.find((k) => k.kind === 'post')) {
          // the ferry bell
          const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0x8a6a3a }));
          bell.position.set(0.15, c.h / 2 - 0.15, 0); m.add(bell);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.05), barkMat); arm.position.set(0.12, c.h / 2 - 0.02, 0); m.add(arm);
        }
      } else if (c.kind === 'cairn') {
        m = new THREE.Group();
        for (let i = 0; i < 9; i++) {
          const r = new THREE.Mesh(rockGeos[i % 5], rockMat);
          const s = 1.2 - i * 0.11;
          r.scale.set(s, s * 0.55, s);
          r.position.set(Math.sin(i * 2.3) * 0.2, i * 0.32, Math.cos(i * 1.7) * 0.2);
          m.add(r);
        }
        m.position.set(c.x, c.y, c.z);
      }
      if (m) this.scene.add(m);
    }
    if (P.walls.length) { wallMat.map = wallTex(); wallMat.needsUpdate = true; }
    for (const w of P.walls) {
      const L = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
      const geo = lumpy(new THREE.BoxGeometry(L + 0.5, w.h, 0.6, Math.ceil(L), 3, 1), 0.07, (w.x1 * 13 + w.z1 * 7) | 0, true, true);
      const uv = geo.attributes.uv, ps = geo.attributes.position;
      for (let i = 0; i < uv.count; i++) {
        // planar mapping along the wall so the courses keep their size
        const x = ps.getX(i), y = ps.getY(i), z = ps.getZ(i);
        uv.setXY(i, (x + z * 0.8) / 2.2, y / 1.4);
      }
      const m = new THREE.Mesh(geo, wallMat);
      const mx = (w.x1 + w.x2) / 2, mz = (w.z1 + w.z2) / 2;
      m.position.set(mx, P.height(mx, mz) + w.h / 2 - 0.15, mz);
      m.rotation.y = -Math.atan2(w.z2 - w.z1, w.x2 - w.x1);
      this.scene.add(m);
    }
  }

  // ------------------------------------------------------------- tufts of heather and grass (instanced)
  buildTufts(P) {
    const geo = tuftGeo();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.swayU = { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.swayU;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sw = sin(uT * 1.7 + ip.x * 0.31 + ip.z * 0.23) + 0.5 * sin(uT * 3.1 + ip.x * 0.7);
        transformed.x += sw * 0.07 * position.y;
        transformed.z += sw * 0.04 * position.y;`);
      // both faces of a blade catch the sky the same way (no flipped, black backs)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
    };
    const MAX = 9000;
    this.tufts = new THREE.InstancedMesh(geo, mat, MAX);
    this.tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tufts.frustumCulled = false;
    this.tufts.count = 0;
    this.scene.add(this.tufts);
  }

  placeTufts(px, pz) {
    const P = this.g.place, ch = P.ch, step = 0.78, R = 27;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), e = new THREE.Euler();
    const heath = C(ch.ridge ? 0x7a5470 : 0x7d5a78), grass = C(0xb3a774), green = C(0x7f8f56), rush = C(0x6c7a4a);
    let n = 0;
    const i0 = Math.floor((px - R) / step), i1 = Math.ceil((px + R) / step), j0 = Math.floor((pz - R) / step), j1 = Math.ceil((pz + R) / step);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const h1 = hash(i, j, ch.seed), h2 = hash(i, j, ch.seed + 1), h3 = hash(i, j, ch.seed + 2);
      const x = (i + h1) * step, z = (j + h2) * step;
      const dd = (x - px) ** 2 + (z - pz) ** 2;
      if (dd > R * R) continue;
      if (ch.river && Math.abs(z - riverZ(x)) < RIVER_HALF + 0.3) continue;
      if (ch.farm && Math.abs(x - ch.farm.x) < 21 && Math.abs(z - ch.farm.z) < 19 && h3 < 0.7) continue;
      if (Math.hypot(x, z) > ch.radius + 30) continue;
      const kind = vnoise(x / 11, z / 11, ch.seed + 5);
      const big = 0.6 + h3 * 0.9;
      p.set(x, P.height(x, z) - 0.05, z);
      e.set(0, h1 * 6.28, 0); q.setFromEuler(e);
      s.set(big, big * (kind > 0.55 ? 0.8 : 1.15), big);
      m.compose(p, q, s);
      this.tufts.setMatrixAt(n, m);
      col.copy(kind > 0.55 ? heath : kind < 0.35 ? grass : green);
      if (ch.river && Math.abs(z - riverZ(x)) < RIVER_HALF + 5) col.copy(rush);
      col.offsetHSL(0, 0, (h2 - 0.5) * 0.08);
      this.tufts.setColorAt(n, col);
      if (++n >= this.tufts.instanceMatrix.count) break;
    }
    this.tufts.count = n;
    this.tufts.instanceMatrix.needsUpdate = true;
    if (this.tufts.instanceColor) this.tufts.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------- river
  buildRiver(P) {
    const R = P.ch.radius + 70, n = 220;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = -R + (2 * R * i) / n, zc = riverZ(x);
      for (const s of [-1, 1]) { pos.push(x, 0, zc + s * (RIVER_HALF + 0.6)); uv.push(x / 8, s < 0 ? 0 : 1); }
      if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const x = geo.attributes.position.getX(i);
      geo.attributes.position.setY(i, P.waterY(x));
    }
    geo.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#5b6a6b'; cx.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 90; i++) {
      cx.strokeStyle = `rgba(220,228,222,${0.08 + Math.random() * 0.22})`; cx.lineWidth = 1 + Math.random() * 1.5;
      const y = Math.random() * 64, x = Math.random() * 256, L = 10 + Math.random() * 40;
      cx.beginPath(); cx.moveTo(x, y); cx.bezierCurveTo(x + L / 3, y - 2, x + L * 2 / 3, y + 2, x + L, y); cx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
    this.riverTex = tex;
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex }));
    this.scene.add(m);
  }

  // ------------------------------------------------------------- Fen
  buildFen() {
    const f = this.fen = new THREE.Group();
    const coat = new THREE.MeshLambertMaterial({ color: 0xc99a2e }), trou = new THREE.MeshLambertMaterial({ color: 0x3a3c45 }),
      skin = new THREE.MeshLambertMaterial({ color: 0xd8a888 }), hat = new THREE.MeshLambertMaterial({ color: 0xb23a2c }), pack = new THREE.MeshLambertMaterial({ color: 0x4b5a3e });
    const hip = new THREE.Group(); hip.position.y = 0.9; f.add(hip);
    this.fenLegs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(s * 0.12, 0, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.72, 3, 8), trou); m.position.y = -0.44; leg.add(m);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.26), trou); boot.position.set(0, -0.86, -0.05); leg.add(boot);
      hip.add(leg); this.fenLegs.push(leg);
    }
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.46, 4, 10), coat); body.position.y = 0.38; body.scale.z = 0.8; hip.add(body);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), pack); bag.position.set(0, 0.42, 0.22); hip.add(bag);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), skin); head.position.y = 0.88; hip.add(head);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hat); cap.position.y = 0.9; hip.add(cap);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), hat); bob.position.y = 1.05; hip.add(bob);
    this.fenArms = [];
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 0.27, 0.6, 0);
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.46, 3, 8), coat); m.position.y = -0.27; arm.add(m);
      hip.add(arm); this.fenArms.push(arm);
    }
    this.fenHip = hip;
    // the torch, a glow that the fog can't quite swallow
    const glow = this.fenGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff0c0, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    glow.scale.set(4, 4, 1); glow.position.set(0.25, 1.25, -0.3); f.add(glow);
    this.scene.add(f);
  }

  buildFx() {
    const fl = this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff5a8a, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    fl.scale.set(30, 30, 1);
    this.scene.add(fl);
  }

  // ------------------------------------------------------------- per frame
  frame(g, dt, view) {
    this.time += dt;
    this.swayU.value = this.time;
    const P = g.place, cam = this.camera;
    const tk = `${Math.round(g.x / 4)},${Math.round(g.z / 4)}`;
    if (tk !== this.lastTuft) { this.lastTuft = tk; this.placeTufts(g.x, g.z); }
    const bob = view.bob || 0;
    cam.position.set(g.x, P.height(g.x, g.z) + 1.62 + Math.sin(bob * 2) * 0.035, g.z);
    cam.rotation.set(g.pitch, g.yaw, Math.sin(bob) * 0.004);

    // Fen
    const f = g.fen;
    this.fen.position.set(f.x, P.height(f.x, f.z), f.z);
    this.fen.rotation.y = f.yaw;
    const walking = f.moving && !g.found;
    const ph = f.walk * 3.2;
    const sw = walking ? Math.sin(ph) * 0.5 : 0;
    this.fenLegs[0].rotation.x = sw; this.fenLegs[1].rotation.x = -sw;
    this.fenArms[0].rotation.x = -sw * 0.7; this.fenArms[1].rotation.x = sw * 0.7;
    const sitting = f.sit && !g.found;
    this.fenHip.position.y = sitting ? 0.48 : 0.9 + (walking ? Math.abs(Math.cos(ph)) * 0.04 : Math.sin(this.time * 1.4) * 0.008);
    if (sitting) { this.fenLegs[0].rotation.x = this.fenLegs[1].rotation.x = -1.35; }
    if (view.wave) { this.fenArms[1].rotation.x = Math.PI * 0.9; this.fenArms[1].rotation.z = Math.sin(this.time * 9) * 0.35 - 0.2; }
    else this.fenArms[1].rotation.z = 0;
    // torch glow
    const tg = this.fenGlow.material;
    const torchOn = g.ch.farm && (view.torch > 0);
    const dist = Math.hypot(f.x - g.x, f.z - g.z);
    const target = torchOn ? Math.min(0.95, 0.35 + 22 / Math.max(10, dist)) * Math.max(0, Math.min(1, 1.25 - dist / 55)) : 0;
    tg.opacity += (target - tg.opacity) * Math.min(1, dt * 6);
    const sc = 3 + dist * 0.12; this.fenGlow.scale.set(sc, sc, 1);

    // flare: hangs in the sky and tints the fog pink
    const fm = this.flare.material;
    const age = g.t - g.flareT;
    const fk = age >= 0 && age < 26 ? Math.min(1, age / 1.5) * Math.min(1, (26 - age) / 6) : 0;
    if (g.flareAt) this.flare.position.set(g.flareAt.x, P.height(g.flareAt.x, g.flareAt.z) + 26 + Math.min(age, 4) * 2 - Math.max(0, age - 6) * 0.5, g.flareAt.z);
    fm.opacity = fk * (0.85 + Math.sin(this.time * 23) * 0.08);
    const fogC = this.scene.fog.color;
    fogC.copy(this.fogBase).lerp(C(0xe89aac), fk * 0.26);
    this.scene.background.copy(fogC);
    if (this.riverTex) this.riverTex.offset.x -= dt * 0.25;
    this.renderer.render(this.scene, cam);
  }
}

// ---------------------------------------------------------------- helpers
function smooth01(v) { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); }
function hash(i, j, s) { let h = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(s, 83492791)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

/** Push vertices around with noise and paint them lichen-grey. */
function lumpy(geo, amt, seed, box = false, wall = false) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const base = C(wall ? 0xd2cec2 : 0x8a8a80), lichen = C(0xa3a37a), dark = C(0x56544e), t = new THREE.Color();
  // keep shared vertices together: displace by position, not by index
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = vnoise(x * 2.1 + 9, y * 2.1 + z * 1.7, seed) - 0.5;
    const n2 = vnoise(x * 5 + 3, z * 5 + y * 3, seed + 1) - 0.5;
    if (box) { pos.setXYZ(i, x + n * amt * 2, y + n2 * amt * 0.6, z + n2 * amt * 2); }
    else { const k = 1 + n * amt * 2 + n2 * amt * 0.6; pos.setXYZ(i, x * k, y * k, z * k); }
    t.copy(base).lerp(lichen, Math.max(0, n2 * 2.4)).lerp(dark, Math.max(0, -n * 1.2 + (y < 0 ? 0.25 : 0)));
    col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

function tuftGeo() {
  // a little fan of thin tapered blades, darker at the root
  const pos = [], col = [];
  const blades = 16;
  for (let b = 0; b < blades; b++) {
    const a = b * 2.399 + (b % 3) * 0.3, lean = 0.06 + ((b * 7) % 5) * 0.035, h = 0.2 + ((b * 5) % 6) * 0.045, w = 0.022;
    const dx = Math.cos(a), dz = Math.sin(a), px = -dz * w, pz = dx * w;
    const tx = dx * lean * 2.2, tz = dz * lean * 2.2;
    const r0 = 0.03 + (b % 4) * 0.035, x0 = dx * r0, z0 = dz * r0;
    pos.push(x0 - px, 0, z0 - pz, x0 + px, 0, z0 + pz, x0 + tx, h, z0 + tz);
    col.push(0.72, 0.72, 0.68, 0.72, 0.72, 0.68, 1.06, 1.06, 1.03);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  // normals pointing up read better in fog than the blade's own
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

function thornTree(c, mat) {
  const grp = new THREE.Group();
  const r = (k) => hash(c.seed, k, 3);
  const lean = (r(1) - 0.3) * 0.5;
  const limb = (from, len, rad, rx, rz, depth) => {
    const geo = new THREE.CylinderGeometry(rad * 0.6, rad, len, 5); geo.translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, mat); m.position.copy(from); m.rotation.set(rx, 0, rz); grp.add(m);
    if (depth <= 0) return;
    const tip = new THREE.Vector3(0, len, 0).applyEuler(m.rotation).add(from);
    for (let k = 0; k < 2; k++) limb(tip, len * (0.55 + r(depth * 7 + k) * 0.2), rad * 0.6, rx + (r(depth * 3 + k) - 0.5) * 1.4, rz + (k ? 0.6 : -0.6) + lean, depth - 1);
  };
  limb(new THREE.Vector3(), c.h * 0.45, 0.16, 0, lean, 3);
  return grp;
}

function wallTex() {
  // dry-stone courses: irregular grey blocks with dark gaps
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const x = cv.getContext('2d');
  x.fillStyle = '#3d3a35'; x.fillRect(0, 0, 256, 256);
  let y = 0, k = 1;
  while (y < 256) {
    const h = 18 + ((k * 37) % 17); let px = -((k * 53) % 40);
    while (px < 256) {
      const m = (a, b) => ((a % b) + b) % b;
      const w = 26 + m(px * 7 + k * 31, 34), sh = 150 + m(px * 13 + k * 17, 60);
      x.fillStyle = `rgb(${sh},${sh - 4},${sh - 14})`;
      x.beginPath(); x.roundRect(px + 2, y + 2, w - 3, h - 3, 5); x.fill();
      x.fillStyle = 'rgba(160,165,110,.25)'; if ((px + k) % 3 === 0) { x.beginPath(); x.arc(px + w * 0.4, y + h * 0.4, 5, 0, 7); x.fill(); }
      px += w;
    }
    y += h; k++;
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let _glow = null;
function glowTex() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const x = cv.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,.6)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  _glow = new THREE.CanvasTexture(cv);
  return _glow;
}
