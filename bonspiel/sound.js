// Bonspiel: the sound. Granite rumbling on ice, broom scrub, the clack of stones.
export class Sound {
  constructor() { this.ac = null; this.on = true; this.rumble = null; this.scrub = null; }

  wake() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ac = new AC();
    this.out = this.ac.createGain(); this.out.gain.value = this.on ? 0.8 : 0; this.out.connect(this.ac.destination);
    const len = this.ac.sampleRate * 2, buf = this.ac.createBuffer(1, len, this.ac.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
    this.brown = buf;
    const wb = this.ac.createBuffer(1, len, this.ac.sampleRate), wd = wb.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wb;
    this.rumble = this.loop(this.brown, 'lowpass', 220);
    this.scrub = this.loop(this.white, 'bandpass', 2400);
  }

  loop(buf, type, f) {
    const src = this.ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const fl = this.ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = 0.8;
    const g = this.ac.createGain(); g.gain.value = 0;
    src.connect(fl); fl.connect(g); g.connect(this.out); src.start();
    return { g, fl };
  }

  setOn(v) { this.on = v; if (this.out) this.out.gain.value = v ? 0.8 : 0; }

  // every frame: how fast the fastest stone runs, and how hard the brooms work
  frame(speed, sweep, t) {
    if (!this.ac) return;
    const now = this.ac.currentTime;
    this.rumble.g.gain.setTargetAtTime(Math.min(0.5, speed * 0.09), now, 0.08);
    this.rumble.fl.frequency.setTargetAtTime(120 + speed * 40, now, 0.1);
    const s = sweep ? 0.11 * (0.6 + 0.4 * Math.abs(Math.sin(t * 13))) : 0;
    this.scrub.g.gain.setTargetAtTime(s, now, 0.03);
  }

  clack(v) {
    if (!this.ac) return;
    const t = this.ac.currentTime, a = Math.min(1, v / 3);
    for (const [f, d] of [[1650, 0.09], [2900, 0.05], [740, 0.14]]) {
      const o = this.ac.createOscillator(), g = this.ac.createGain();
      o.type = 'triangle'; o.frequency.value = f * (0.96 + Math.random() * 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35 * a + 0.03, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.02);
    }
  }

  tone(f, d = 0.5, vol = 0.12, type = 'sine', when = 0) {
    if (!this.ac) return;
    const t = this.ac.currentTime + when, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.05);
  }

  tick() { this.tone(1200, 0.04, 0.05, 'triangle'); }
  thrown() { this.tone(180, 0.25, 0.12, 'triangle'); }
  gone() { this.tone(260, 0.3, 0.07, 'sine'); this.tone(196, 0.4, 0.06, 'sine', 0.12); }
  // a little carillon for points
  bells(n, good) {
    const scale = good ? [784, 988, 1175, 1568, 1319, 1568] : [523, 466, 392, 349];
    for (let i = 0; i < Math.max(1, n) + 1; i++) this.tone(scale[i % scale.length], 0.9, 0.08, 'sine', i * 0.16);
  }
}
