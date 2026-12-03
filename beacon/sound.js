// Beacon: sound, all synthesised. The sea, a harbour bell, a foghorn,
// a crunch of timber, and the wooden clappers that warn of trouble.

export class Sound {
  constructor() { this.ctx = null; this.on = localStorage.getItem('beacon-sound') !== 'off'; this.sea = null; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.ctx.createGain(); this.out.gain.value = this.on ? .9 : 0; this.out.connect(this.ctx.destination);
    // the sea: brown noise, low-passed, swelling slowly
    const len = this.ctx.sampleRate * 4, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    this.noise = buf;
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = .0;
    const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain(); lfo.frequency.value = .11; lg.gain.value = .1;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    src.connect(lp); lp.connect(g); g.connect(this.out); src.start();
    this.seaGain = g;
    this.setSea(.18);
  }
  setSea(v) { if (this.seaGain) this.seaGain.gain.setTargetAtTime(v, this.ctx.currentTime, .8); }
  toggle() {
    this.on = !this.on; localStorage.setItem('beacon-sound', this.on ? 'on' : 'off');
    if (this.out) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .05);
    return this.on;
  }
  env(node, t, a, peak, dec) {
    node.gain.setValueAtTime(0, t); node.gain.linearRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(.0001, t + a + dec);
  }
  bell(pitch = 1, vol = .22) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [m, v, d] of [[1, 1, 2.2], [2.76, .5, 1.2], [5.4, .25, .6], [.5, .3, 2.6]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = 520 * pitch * m; o.type = 'sine';
      this.env(g, t, .004, vol * v, d);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + .1);
    }
  }
  clack(n = 2) {   // hyoshigi: two hardwood blocks struck together
    if (!this.ctx) return;
    for (let k = 0; k < n; k++) {
      const t = this.ctx.currentTime + k * .13;
      const src = this.ctx.createBufferSource(); src.buffer = this.noise;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900 + k * 200; bp.Q.value = 7;
      const g = this.ctx.createGain(); this.env(g, t, .001, .9, .07);
      src.connect(bp); bp.connect(g); g.connect(this.out); src.start(t, Math.random() * 3, .12);
      const o = this.ctx.createOscillator(), og = this.ctx.createGain(); o.frequency.value = 1180 + k * 90;
      this.env(og, t, .001, .08, .05); o.connect(og); og.connect(this.out); o.start(t); o.stop(t + .1);
    }
  }
  catch_() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + .08);
    this.env(g, t, .005, .05, .18); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + .3);
  }
  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .15); g.gain.setValueAtTime(.32, t + 1.3); g.gain.linearRampToValueAtTime(.18, t + 1.45);
    g.gain.setValueAtTime(.18, t + 1.5); g.gain.linearRampToValueAtTime(.3, t + 1.6); g.gain.setValueAtTime(.3, t + 2.3); g.gain.exponentialRampToValueAtTime(.0001, t + 2.9);
    lp.connect(g); g.connect(this.out);
    for (const [f, f2] of [[98, 82], [147, 123], [99.2, 82.6]]) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t); o.frequency.setValueAtTime(f2, t + 1.5);
      o.connect(lp); o.start(t); o.stop(t + 3);
    }
  }
  wreck() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(200, t + .6); bp.Q.value = 1.2;
    const g = this.ctx.createGain(); this.env(g, t, .005, 1.4, .7);
    src.connect(bp); bp.connect(g); g.connect(this.out); src.start(t, Math.random() * 2, 1);
    const o = this.ctx.createOscillator(), og = this.ctx.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + .4);
    this.env(og, t, .005, .4, .5); o.connect(og); og.connect(this.out); o.start(t); o.stop(t + .6);
    // timber creak
    const c = this.ctx.createOscillator(), cg = this.ctx.createGain(); c.type = 'sawtooth';
    c.frequency.setValueAtTime(140, t + .15); c.frequency.linearRampToValueAtTime(95, t + .7);
    const cl = this.ctx.createBiquadFilter(); cl.type = 'bandpass'; cl.frequency.value = 700; cl.Q.value = 4;
    cg.gain.setValueAtTime(0, t + .15); cg.gain.linearRampToValueAtTime(.08, t + .25); cg.gain.exponentialRampToValueAtTime(.0001, t + .8);
    c.connect(cl); cl.connect(cg); cg.connect(this.out); c.start(t + .15); c.stop(t + .9);
  }
  dawn() {
    if (!this.ctx) return;
    [1, 1.25, 1.5, 2].forEach((p, k) => setTimeout(() => this.bell(p * .75, .14), k * 260));
  }
}
