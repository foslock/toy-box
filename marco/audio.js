// Marco: every sound is synthesised. Voices are a buzz pushed through vowel formants,
// placed in 3D with HRTF panners so headphones tell you where Fen is.
import { riverZ, FORD_X } from './game.js';

const VOWELS = { a: [760, 1250, 2500], o: [470, 860, 2450], u: [340, 800, 2300], e: [520, 1800, 2550] };

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.on = false; }

  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.master.connect(comp); comp.connect(ctx.destination);
    // a shared noise buffer
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = w * 0.5 + b * 3; }
    this.noise = buf;
    // wind bed
    this.wind = this.loop(1, 420, 0.7); this.windHi = this.loop(1, 1600, 1.2, 'bandpass');
    this.wind.gain.gain.value = 0.1; this.windHi.gain.gain.value = 0.015;
    // river (panned to the nearest bit of bank)
    this.river = this.loop(1, 1400, 0.6, 'bandpass', true);
    this.river.gain.gain.value = 0;
    this.on = true;
  }

  loop(rate, freq, q, type = 'lowpass', panned = false) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(f); f.connect(gain);
    let pan = null;
    if (panned) { pan = this.panner(); gain.connect(pan); pan.connect(this.master); } else gain.connect(this.master);
    src.start();
    return { src, f, gain, pan };
  }

  panner(ref = 7, roll = 1.1) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = roll; p.maxDistance = 1000;
    return p;
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }

  setPlace(ch) {
    this.ch = ch;
    if (!this.on) return;
    const t = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(ch.ridge ? 0.2 : 0.1, t, 1);
    this.windHi.gain.gain.setTargetAtTime(ch.ridge ? 0.04 : 0.015, t, 1);
    this.river.gain.gain.setTargetAtTime(ch.river ? 0.7 : 0, t, 0.5);
    this.nextBird = t + 4; this.nextBell = t + 3;
  }

  /** Each frame: move the ears, the river, and now and then a curlew or the ferry bell. */
  update(g, dt) {
    if (!this.on) return;
    const ctx = this.ctx, L = ctx.listener, t = ctx.currentTime;
    const fx = -Math.sin(g.yaw), fz = -Math.cos(g.yaw);
    if (L.positionX) {
      L.positionX.setTargetAtTime(g.x, t, 0.02); L.positionY.setTargetAtTime(1.6, t, 0.02); L.positionZ.setTargetAtTime(g.z, t, 0.02);
      L.forwardX.setTargetAtTime(fx, t, 0.02); L.forwardY.setTargetAtTime(0, t, 0.02); L.forwardZ.setTargetAtTime(fz, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(g.x, 1.6, g.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    // gusts
    const gust = 0.5 + 0.5 * Math.sin(g.t * 0.37) * Math.sin(g.t * 0.13 + 1);
    this.wind.f.frequency.setTargetAtTime(300 + gust * 400, t, 0.3);
    if (g.ch.river) {
      // nearest point on the river, searched along x
      let bx = g.x, bd = 1e9;
      for (let x = g.x - 30; x <= g.x + 30; x += 2) { const d = Math.hypot(x - g.x, riverZ(x) - g.z); if (d < bd) { bd = d; bx = x; } }
      setPos(this.river.pan, bx, 0.3, riverZ(bx), t);
      if (t > this.nextBell) { this.nextBell = t + 4.5 + Math.random() * 3; const bx = FORD_X + 1.6, bz = riverZ(FORD_X) - 4.4; this.bell(bx, bz); this.onBell?.(bx, bz); }
    }
    if (t > this.nextBird) {
      this.nextBird = t + 9 + Math.random() * 14;
      const a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 40;
      this.curlew(g.x + Math.cos(a) * d, g.z + Math.sin(a) * d);
    }
  }

  // ----------------------------------------------------------- voices
  /**
   * A two-syllable call. who: 'you' | 'fen'. at: {x,z} or null for your own mouth.
   * opts: gain, muffle (0..1 lowpass), mask (0..1 river), echo (true = thin and late)
   */
  voice(who, at, opts = {}) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.02;
    const out = ctx.createGain(); out.gain.value = (opts.gain ?? 1) * (who === 'fen' ? 1.8 : 1);
    let tail = out;
    if (opts.muffle || opts.echo) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = opts.muffle ? 520 : 1300; lp.Q.value = 0.5;
      out.connect(lp); tail = lp;
    }
    if (at) { const p = this.panner(8, 0.6); setPos(p, at.x, 1.5, at.z, t, true); tail.connect(p); p.connect(this.master); }
    else tail.connect(this.master);
    const fen = who === 'fen';
    // Marco: "MAR-co" falling; Fen: "po-LO" — the hoot you agreed on, low then high
    const syl = fen ? [['o', 233, 0.24, 0.9], ['o', 311, 0.42, 1]] : [['a', 196, 0.26, 1], ['o', 165, 0.36, 0.8]];
    let at0 = t;
    for (const [v, f0, dur, amp] of syl) {
      this.syllable(out, at0, v, f0 * (opts.pitch || 1), dur, amp, fen);
      at0 += dur + 0.05;
    }
    if (opts.mask) out.gain.value *= 1 - 0.65 * opts.mask;
  }

  syllable(dest, t, vowel, f0, dur, amp, plosive) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * 0.92, t); osc.frequency.linearRampToValueAtTime(f0, t + 0.06);
    osc.frequency.linearRampToValueAtTime(f0 * 0.97, t + dur);
    const vib = ctx.createOscillator(); vib.frequency.value = 5.5; const vg = ctx.createGain(); vg.gain.value = f0 * 0.012; vib.connect(vg); vg.connect(osc.frequency);
    const env = ctx.createGain(); env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(amp * 0.5, t + 0.03); env.gain.setValueAtTime(amp * 0.5, t + dur * 0.7); env.gain.linearRampToValueAtTime(0, t + dur);
    const F = VOWELS[vowel];
    const pre = ctx.createGain(); pre.gain.value = 1; osc.connect(pre);
    F.forEach((fr, i) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 7 + i * 3;
      const g = ctx.createGain(); g.gain.value = [1, 0.55, 0.25][i] * 2.2;
      pre.connect(bp); bp.connect(g); g.connect(env);
    });
    env.connect(dest);
    osc.start(t); vib.start(t); osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
    if (plosive) this.burst(dest, t - 0.015, 0.03, 2400, 0.25);
  }

  burst(dest, t, dur, freq, amp) {
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  whistle(at, opts = {}) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.02;
    const out = ctx.createGain(); out.gain.value = (opts.gain ?? 1) * 0.22;
    let tail = out;
    if (opts.echo) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; out.connect(lp); tail = lp; }
    if (at) { const p = this.panner(8, 0.6); setPos(p, at.x, 1.5, at.z, t, true); tail.connect(p); p.connect(this.master); } else tail.connect(this.master);
    [[2350, 0.22], [1760, 0.38]].forEach(([fr, dur], i) => {
      const t0 = t + i * 0.3;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(fr * 1.04, t0); o.frequency.exponentialRampToValueAtTime(fr, t0 + 0.05);
      const v = ctx.createOscillator(); v.frequency.value = 22; const vg = ctx.createGain(); vg.gain.value = 30; v.connect(vg); vg.connect(o.frequency);
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(1, t0 + 0.02); e.gain.setValueAtTime(1, t0 + dur - 0.05); e.gain.linearRampToValueAtTime(0, t0 + dur);
      o.connect(e); e.connect(out); o.start(t0); v.start(t0); o.stop(t0 + dur + 0.02); v.stop(t0 + dur + 0.02);
      this.burst(out, t0, dur, fr, 0.06);
    });
  }

  curlew(x, z) {
    const ctx = this.ctx, t = ctx.currentTime + 0.05;
    const p = this.panner(10); setPos(p, x, 4, z, t, true); p.connect(this.master);
    const out = ctx.createGain(); out.gain.value = 0.1; out.connect(p);
    for (let i = 0; i < 4; i++) {
      const t0 = t + i * 0.32;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(1500, t0); o.frequency.exponentialRampToValueAtTime(2500 + i * 60, t0 + 0.24);
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(1, t0 + 0.06); e.gain.linearRampToValueAtTime(0, t0 + 0.28);
      o.connect(e); e.connect(out); o.start(t0); o.stop(t0 + 0.3);
    }
  }

  bell(x, z) {
    const ctx = this.ctx, t = ctx.currentTime + 0.02;
    const p = this.panner(7); setPos(p, x, 1.2, z, t, true); p.connect(this.master);
    const out = ctx.createGain(); out.gain.value = 0.16; out.connect(p);
    for (const [r, a, d] of [[1, 1, 1.6], [2.76, 0.5, 0.9], [5.4, 0.25, 0.5], [0.5, 0.3, 2]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 880 * r;
      const e = ctx.createGain(); e.gain.setValueAtTime(a, t); e.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(e); e.connect(out); o.start(t); o.stop(t + d);
    }
  }

  step(wet) {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const g = ctx.createGain(); g.gain.value = 4; g.connect(this.master);
    this.burst(g, t, 0.09, wet ? 500 : 900 + Math.random() * 300, wet ? 0.35 : 0.18);
    this.burst(g, t + 0.02, 0.14, 3200, 0.04);
  }

  flare() {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3000, t + 1.2);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.01, t + 1.4);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 1.5);
    this.burst(this.master, t + 1.3, 0.3, 700, 0.5);
  }

  chime(kind = 'found') {
    if (!this.on) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.05;
    const notes = kind === 'found' ? [392, 494, 587, 784] : kind === 'tick' ? [1175] : [587, 494];
    notes.forEach((n, i) => {
      const t0 = t + i * (kind === 'found' ? 0.14 : 0.08);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = n;
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(kind === 'tick' ? 0.04 : 0.12, t0 + 0.01); e.gain.exponentialRampToValueAtTime(0.001, t0 + (kind === 'found' ? 1.6 : 0.25));
      o.connect(e); e.connect(this.master); o.start(t0); o.stop(t0 + 1.7);
    });
  }
}

function setPos(p, x, y, z, t, now) {
  if (p.positionX) {
    if (now) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
    else { p.positionX.setTargetAtTime(x, t, 0.1); p.positionY.setTargetAtTime(y, t, 0.1); p.positionZ.setTargetAtTime(z, t, 0.1); }
  } else p.setPosition(x, y, z);
}
