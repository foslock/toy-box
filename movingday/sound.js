// Moving Day — synthesised sounds: footsteps, cardboard, thuds, tape, doors, a quiet room tone
export class Sound {
  constructor() { this.ctx = null; this.on = true; this.noise = null; this.amb = null; }
  init(ctx) {
    if (this.ctx) return;
    try { this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.8 : 0; this.master.connect(c.destination);
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // brown noise room tone
    const bb = c.createBuffer(1, len, c.sampleRate), bd = bb.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
    const src = c.createBufferSource(); src.buffer = bb; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    this.amb = c.createGain(); this.amb.gain.value = 0.05;
    src.connect(lp).connect(this.amb).connect(this.master); src.start();
  }
  resume() { this.ctx?.state === 'suspended' && this.ctx.resume(); }
  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 0.8 : 0, this.ctx.currentTime, 0.05); }
  setOutdoor(v) { if (this.amb) this.amb.gain.setTargetAtTime(v ? 0.11 : 0.05, this.ctx.currentTime, 0.5); this.outdoor = v; }

  burst({ t = 0, dur = 0.1, f = 1000, q = 1, type = 'bandpass', g = 0.3, f2, a = 0.004 }) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + t;
    const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + a); gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(fl).connect(gn).connect(this.master); s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  }
  tone({ t = 0, f = 440, f2, dur = 0.2, g = 0.15, type = 'sine', a = 0.005 }) {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + t;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const gn = c.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(g, t0 + a); gn.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(gn).connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }

  step(surface) {
    const hard = surface === 'tile' || surface === 'checker' || surface === 'stone' || surface === 'asphalt' || surface === 'pave';
    this.burst({ dur: hard ? 0.06 : 0.09, f: hard ? 2200 : 700, q: hard ? 1.2 : 0.8, g: hard ? 0.09 : 0.12 });
    if (!hard) this.tone({ f: 110 + Math.random() * 20, f2: 70, dur: 0.07, g: 0.05 });
  }
  grab(size) {
    const s = Math.min(1, size / 2);
    this.burst({ dur: 0.18, f: 1400 - s * 800, f2: 2600 - s * 1200, q: 1.4, g: 0.12 });
    this.tone({ f: 330 - s * 120, f2: 520 - s * 180, dur: 0.14, g: 0.05, type: 'triangle' });
  }
  release(size) {
    const s = Math.min(1, size / 2);
    this.burst({ dur: 0.14, f: 2400 - s * 1000, f2: 1200 - s * 500, q: 1.2, g: 0.08 });
  }
  land(size, v) {
    // bigger things are lower and louder
    const z = Math.max(0.05, Math.min(1, Math.log10(1 + size * 4) / 1.4));
    const g = Math.min(0.55, 0.08 + z * 0.4) * Math.min(1, 0.35 + v / 6);
    this.burst({ dur: 0.08 + z * 0.4, f: 2600 - z * 2350, q: 0.7, type: 'lowpass', g });
    this.tone({ f: 190 - z * 150, f2: 40, dur: 0.1 + z * 0.5, g: g * 0.9 });
    if (z > 0.6) this.burst({ t: 0.02, dur: 0.6, f: 300, q: 0.5, type: 'lowpass', g: g * 0.4 });
  }
  pack() {
    // tape gun: a rising rip, a clunk, and a tick
    this.burst({ dur: 0.38, f: 900, f2: 3200, q: 3, g: 0.16, a: 0.02 });
    this.burst({ t: 0.36, dur: 0.07, f: 600, q: 1, g: 0.2 });
    this.tone({ t: 0.48, f: 880, dur: 0.25, g: 0.07, type: 'triangle' });
    this.tone({ t: 0.6, f: 1320, dur: 0.35, g: 0.06, type: 'triangle' });
  }
  reject() { this.tone({ f: 220, f2: 160, dur: 0.22, g: 0.08, type: 'triangle' }); this.burst({ dur: 0.12, f: 900, g: 0.08 }); }
  open() {
    this.burst({ dur: 0.9, f: 500, f2: 900, q: 9, g: 0.08, a: 0.1 });
    this.tone({ f: 160, f2: 240, dur: 0.8, g: 0.05, type: 'sawtooth', a: 0.15 });
    this.tone({ t: 0.05, f: 660, dur: 0.6, g: 0.05 }); this.tone({ t: 0.2, f: 990, dur: 0.8, g: 0.05 });
  }
  shut() { this.burst({ dur: 0.25, f: 300, type: 'lowpass', g: 0.3 }); this.tone({ f: 90, f2: 50, dur: 0.3, g: 0.2 }); }
  jump() { this.burst({ dur: 0.07, f: 600, g: 0.05 }); }
  thump() { this.tone({ f: 90, f2: 45, dur: 0.2, g: 0.2 }); this.burst({ dur: 0.12, f: 500, type: 'lowpass', g: 0.15 }); }
  fell() { this.tone({ f: 600, f2: 120, dur: 0.7, g: 0.07, type: 'triangle' }); }
  click() { this.burst({ dur: 0.03, f: 3000, q: 2, g: 0.06 }); }
  scale(kg) { this.tone({ f: 200 + Math.min(600, kg), dur: 0.05, g: 0.02, type: 'square' }); }
  chirp() {
    if (!this.ctx) return;
    const f = 2600 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone({ t: i * 0.11, f, f2: f * (0.75 + Math.random() * 0.2), dur: 0.08, g: 0.025 });
  }
  slam() { this.burst({ dur: 0.35, f: 250, type: 'lowpass', g: 0.5 }); this.tone({ f: 70, f2: 40, dur: 0.4, g: 0.35 }); this.burst({ t: 0.05, dur: 0.2, f: 2500, g: 0.06 }); }
  engine() {
    const c = this.ctx; if (!c) return;
    const t0 = c.currentTime + 0.6;
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(38, t0); o.frequency.linearRampToValueAtTime(70, t0 + 2.5);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const gn = c.createGain(); gn.gain.setValueAtTime(0, t0); gn.gain.linearRampToValueAtTime(0.12, t0 + 0.4); gn.gain.linearRampToValueAtTime(0, t0 + 3.2);
    o.connect(lp).connect(gn).connect(this.master); o.start(t0); o.stop(t0 + 3.4);
  }
}
