// Heirloom — every sound is synthesised: clicks, ratchets, grinds, chimes, a tape, a phone.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.grindG = null; }

  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    // a small wooden room
    this.verb = c.createConvolver();
    const len = Math.floor(c.sampleRate * 0.7), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.verb.buffer = ir;
    const vg = c.createGain(); vg.gain.value = 0.22; this.verb.connect(vg); vg.connect(this.master);
    this.bus = c.createGain(); this.bus.connect(this.master); this.bus.connect(this.verb);
    // noise
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // brown noise room tone
    const bb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), bd = bb.getChannelData(0);
    let last = 0; for (let i = 0; i < bd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.2; }
    const room = c.createBufferSource(); room.buffer = bb; room.loop = true;
    const rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 260;
    const rg = c.createGain(); rg.gain.value = 0.05; room.connect(rf); rf.connect(rg); rg.connect(this.master); room.start();
    // grind channel (wood on wood, brass on brass)
    const gs = c.createBufferSource(); gs.buffer = nb; gs.loop = true;
    this.grindF = c.createBiquadFilter(); this.grindF.type = 'bandpass'; this.grindF.frequency.value = 700; this.grindF.Q.value = 1.4;
    this.grindG = c.createGain(); this.grindG.gain.value = 0;
    gs.connect(this.grindF); this.grindF.connect(this.grindG); this.grindG.connect(this.bus); gs.start();
  }

  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05); }
  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  _noise(t, dur, f, q, vol, type = 'bandpass') {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
  }
  _tone(t, f, dur, vol, type = 'sine', dest = this.bus, glide = 0) {
    const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }

  // kind: 'brass' | 'wood' | 'bakelite' | 'plastic'
  click(kind = 'brass', vol = 1, delay = 0) {
    if (!this.ctx) return; const t = this.t + delay, j = 0.9 + Math.random() * 0.2;
    if (kind === 'brass') { this._noise(t, 0.02, 3800 * j, 4, 0.5 * vol); this._tone(t, 3100 * j, 0.06, 0.08 * vol); this._tone(t, 5300 * j, 0.03, 0.04 * vol); }
    else if (kind === 'wood') { this._noise(t, 0.035, 1100 * j, 2.5, 0.7 * vol); this._tone(t, 240 * j, 0.05, 0.12 * vol); }
    else if (kind === 'bakelite') { this._noise(t, 0.025, 2300 * j, 3, 0.6 * vol); this._tone(t, 900 * j, 0.03, 0.05 * vol); }
    else { this._noise(t, 0.018, 4200 * j, 2, 0.45 * vol); this._tone(t, 1800 * j, 0.02, 0.05 * vol); }
  }
  thunk(vol = 1, f = 95, delay = 0) {
    if (!this.ctx) return; const t = this.t + delay;
    this._tone(t, f, 0.22, 0.5 * vol, 'sine', this.bus, 0.6); this._noise(t, 0.09, 400, 1, 0.5 * vol, 'lowpass');
  }
  rattle(kind = 'wood') { for (let i = 0; i < 3; i++) this.click(kind, 0.7, i * 0.055 + Math.random() * 0.02); this.thunk(0.25, 140); }
  latch() { this.click('brass', 1); this.click('brass', 0.8, 0.07); this.thunk(0.6, 80, 0.06); }
  spring() { if (!this.ctx) return; this.latch(); this._tone(this.t + 0.05, 420, 0.5, 0.06, 'triangle', this.bus, 0.5); }
  setGrind(level, f = 700) {
    if (!this.grindG) return;
    this.grindG.gain.setTargetAtTime(Math.min(0.5, level), this.t, 0.04);
    this.grindF.frequency.setTargetAtTime(f, this.t, 0.05);
  }
  // glockenspiel bar or music-box tine
  chime(f, vol = 0.5, delay = 0, dest = null, dur = 1.6) {
    if (!this.ctx) return; const t = this.t + delay, d = dest || this.bus;
    this._tone(t, f, dur, vol * 0.5, 'sine', d); this._tone(t, f * 2.756, dur * 0.35, vol * 0.18, 'sine', d); this._tone(t, f * 5.404, dur * 0.12, vol * 0.08, 'sine', d);
    this._noise(t, 0.012, 6000, 1, vol * 0.25);
  }
  dud(f) { if (!this.ctx) return; this._tone(this.t, f, 0.18, 0.25, 'triangle'); this._noise(this.t, 0.05, 600, 1, 0.3); }
  musicBox(notes, gap = 0.16, delay = 0) { notes.forEach((f, i) => this.chime(f, 0.22, delay + i * gap, null, 1.1)); }
  dtmf(k) {
    if (!this.ctx) return; const L = { 1: 697, 2: 697, 3: 697, 4: 770, 5: 770, 6: 770, 7: 852, 8: 852, 9: 852, '*': 941, 0: 941, '#': 941 };
    const H = { 1: 1209, 4: 1209, 7: 1209, '*': 1209, 2: 1336, 5: 1336, 8: 1336, 0: 1336, 3: 1477, 6: 1477, 9: 1477, '#': 1477 };
    const t = this.t; this._tone(t, L[k], 0.14, 0.09); this._tone(t, H[k], 0.14, 0.09); this.click('plastic', 0.5);
  }
  phoneBeeps(ok) {
    if (!this.ctx) return; const t = this.t;
    if (ok) [988, 1319, 1760].forEach((f, i) => this._tone(t + i * 0.09, f, 0.12, 0.08, 'square'));
    else [330, 330].forEach((f, i) => this._tone(t + i * 0.16, f, 0.12, 0.08, 'square'));
  }
  rotaryReturn(n) {
    if (!this.ctx) return;
    for (let i = 0; i < n; i++) this.click('bakelite', 0.6, 0.02 + i * 0.062);
    this._noise(this.t, n * 0.062 + 0.05, 900, 0.7, 0.07);
  }
  engaged() { if (!this.ctx) return; for (let i = 0; i < 3; i++) this._tone(this.t + 0.25 + i * 0.5, 425, 0.3, 0.07, 'sine'); }
  ringing() {
    if (!this.ctx) return; const t = this.t + 0.3;
    for (const off of [0, 0.6]) for (const f of [400, 450]) this._tone(t + off, f, 0.4, 0.05, 'sine');
  }
  // the tape: hiss bed + notes through a wobbly lowpass
  tape(notes, gap, onNote) {
    if (!this.ctx) { notes.forEach((n, i) => setTimeout(() => onNote(i), 900 + i * gap * 1000)); return; }
    const c = this.ctx, t = this.t, total = 0.9 + notes.length * gap + 1.4;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0.8;
    const tg = c.createGain(); tg.gain.value = 1; lp.connect(tg); tg.connect(this.bus);
    const hs = c.createBufferSource(); hs.buffer = this.noise; hs.loop = true;
    const hf = c.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 3000;
    const hg = c.createGain(); hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(0.035, t + 0.3); hg.gain.setValueAtTime(0.035, t + total - 0.3); hg.gain.linearRampToValueAtTime(0, t + total);
    hs.connect(hf); hf.connect(hg); hg.connect(this.bus); hs.start(t); hs.stop(t + total + 0.1);
    // motor hum
    this._tone(t, 50, total, 0.03, 'sine');
    notes.forEach((f, i) => {
      const nt = 0.9 + i * gap, w = 1 + (Math.random() - 0.5) * 0.012;
      this.chime(f * w, 0.55, nt, lp, 1.4);
      setTimeout(() => onNote(i), nt * 1000);
    });
    this.click('plastic', 0.8); this.thunk(0.25, 120);
    return total;
  }
}
