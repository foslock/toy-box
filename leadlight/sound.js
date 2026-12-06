// Leadlight: sound. Glass bells and one slow organ note, all synthesised.
export class Sound {
  constructor() { this.ctx = null; this.on = localStorage.getItem('leadlight-sound') !== 'off'; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.out = this.ctx.createGain(); this.out.gain.value = this.on ? .9 : 0;
    // a little room: two short echoes
    const dl = this.ctx.createDelay(); dl.delayTime.value = .17; const fb = this.ctx.createGain(); fb.gain.value = .32;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.out.connect(this.ctx.destination); this.out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.ctx.destination);
    // the organ: a fifth, very quiet
    this.drone = this.ctx.createGain(); this.drone.gain.value = 0;
    for (const [f, v] of [[65.4, .5], [98, .35], [131, .18]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = v;
      o.connect(g); g.connect(this.drone); o.start();
    }
    const f2 = this.ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 300;
    this.drone.connect(f2); f2.connect(this.out);
    this.drone.gain.setTargetAtTime(.06, this.ctx.currentTime, 2);
  }
  toggle() {
    this.on = !this.on; localStorage.setItem('leadlight-sound', this.on ? 'on' : 'off');
    if (this.out) this.out.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .05);
    return this.on;
  }
  tone(f, dur = .8, vol = .2, type = 'sine', delay = 0, glide = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + .05);
  }
  bell(f, vol = .16, delay = 0) {   // a struck glass: inharmonic partials
    for (const [m, v, d] of [[1, 1, 1.6], [2.4, .45, .8], [4.1, .2, .4]]) this.tone(f * m, d, vol * v, 'sine', delay);
  }
  flip() { this.tone(1500, .09, .12, 'triangle', 0, .6); this.tone(2300, .05, .06, 'sine', .01); }
  lift() { this.tone(660, .12, .1, 'triangle', 0, 1.4); }
  drop() { this.tone(300, .12, .16, 'triangle', 0, .6); this.bell(880, .05); }
  nope() { this.tone(180, .16, .14, 'square', 0, .8); }
  // each colour has its own pitch: pentatonic
  lit(c) { const f = { 1: 392, 2: 523, 4: 659, 3: 440, 6: 587, 5: 494, 7: 784 }[c] || 520; this.bell(f, .14); }
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.bell(f, .15, i * .11)); this.tone(130.8, 2.4, .12, 'sine', 0); this.tone(196, 2.4, .08, 'sine', .1); }
}
