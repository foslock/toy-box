// Small synthesized machine noises. Everything is made on the fly from noise and oscillators.
let ctx = null, master = null, noiseBuf = null;
export let muted = false;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.55; }

function noise(t, dur, freq, q, gain, type = 'bandpass') {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.3); src.stop(t + dur + 0.02);
}
function tone(t, dur, freq, gain, type = 'sine', to = null) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
const ok = () => ctx && !muted;

export const sfx = {
  toggle() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.03, 3200, 2, 0.9); noise(t + 0.012, 0.05, 1400, 3, 0.5); tone(t, 0.04, 180, 0.2, 'square'); },
  tick() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.02, 4200, 4, 0.5); },
  press() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.05, 900, 1.5, 0.8); tone(t, 0.06, 120, 0.25, 'triangle'); },
  card() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.12, 2500, 0.8, 0.25, 'highpass'); },
  feed() { if (!ok()) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) noise(t + i * 0.035, 0.03, 1800 + i * 90, 2, 0.5); },
  type(n = 6) { if (!ok()) return; const t = ctx.currentTime; for (let i = 0; i < n; i++) { noise(t + i * 0.055 + Math.random() * 0.02, 0.025, 2600 + Math.random() * 900, 3, 0.45); } noise(t + n * 0.06, 0.08, 700, 2, 0.4); },
  relay() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.06, 600, 2, 1); tone(t, 0.09, 90, 0.4, 'square'); tone(t + 0.07, 0.3, 880, 0.12, 'sine'); tone(t + 0.07, 0.3, 1320, 0.06, 'sine'); },
  buzz() { if (!ok()) return; const t = ctx.currentTime; tone(t, 0.55, 98, 0.35, 'sawtooth'); tone(t, 0.55, 103, 0.3, 'square'); noise(t, 0.2, 400, 1, 0.4); },
  win() { if (!ok()) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.12, 0.5, f, 0.16, 'triangle')); },
  alarm() { if (!ok()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) { tone(t + i * 0.36, 0.3, 660, 0.18, 'square', 440); } },
  ring() { if (!ok()) return; const t = ctx.currentTime; for (let i = 0; i < 2; i++) for (let k = 0; k < 14; k++) tone(t + i * 0.5 + k * 0.025, 0.02, 1100 + (k % 2) * 300, 0.06, 'square'); },
  page() { if (!ok()) return; const t = ctx.currentTime; noise(t, 0.16, 5000, 0.6, 0.18, 'highpass'); },
  hum(on) {
    if (!ctx) return;
    if (on && !this._hum) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      const g = ctx.createGain(); g.gain.value = 0.035;
      o.connect(f); f.connect(g); g.connect(master); o.start();
      this._hum = { o, g };
    } else if (!on && this._hum) { this._hum.o.stop(); this._hum = null; }
  },
};
