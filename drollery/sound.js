// Small synthesized sounds: quill scratches, a lute-ish pluck, a bell for the Hare, a dull thunk for the Knight.
let ac = null, master = null, muted = false;
try { muted = localStorage.getItem('drollery-mute') === '1'; } catch {}
export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : .6; master.connect(ac.destination);
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; try { localStorage.setItem('drollery-mute', m ? '1' : '0'); } catch {} if (master) master.gain.value = m ? 0 : .6; }
let nb = null;
function noise() { if (nb) return nb; nb = ac.createBuffer(1, ac.sampleRate * .6, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; }
function burst(t, dur, freq, q, gain, type = 'bandpass', f2) {
  const s = ac.createBufferSource(); s.buffer = noise(); const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur); f.Q.value = q;
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .3); s.stop(t + dur + .02);
}
function tone(t, freq, dur, gain, type = 'triangle', f2) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
const ok = () => ac && !muted;
const last = {};
const gate = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
export function place() { if (!ok()) return; const t = ac.currentTime; burst(t, .12, 500, 1, .25, 'lowpass'); tone(t, 220, .15, .15, 'sine', 140); }
export function collect() { if (!ok() || !gate('c', 40)) return; const t = ac.currentTime; tone(t, 523 * (1 + Math.random() * .3), .35, .12); tone(t + .05, 784, .4, .08); }
export function shoot() { if (!ok() || !gate('s', 60)) return; const t = ac.currentTime; tone(t, 180, .12, .14, 'sawtooth', 70); burst(t, .08, 3000, 2, .1, 'highpass'); }
export function hit() { if (!ok() || !gate('h', 50)) return; const t = ac.currentTime; burst(t, .06, 900, 2, .18); }
export function swing() { if (!ok() || !gate('w', 80)) return; const t = ac.currentTime; burst(t, .1, 2400, 1.5, .1, 'bandpass', 700); tone(t + .08, 120, .12, .2, 'square', 70); }
export function die() { if (!ok() || !gate('d', 50)) return; const t = ac.currentTime; tone(t, 700, .22, .1, 'sine', 300); tone(t + .04, 940, .25, .06, 'sine', 400); }
export function boom() { if (!ok()) return; const t = ac.currentTime; burst(t, .6, 500, .5, .5, 'lowpass', 90); tone(t, 110, .5, .3, 'sine', 40); for (let i = 0; i < 4; i++) tone(t + .05 + i * .06, 880 * 2 ** (i / 4), .5, .08); }
export function bite() { if (!ok() || !gate('b', 220)) return; const t = ac.currentTime; burst(t, .07, 1200, 3, .12); }
export function mower() { if (!ok()) return; const t = ac.currentTime; burst(t, .9, 300, .6, .35, 'lowpass', 120); }
export function nope() { if (!ok() || !gate('n', 150)) return; const t = ac.currentTime; tone(t, 150, .14, .12, 'square', 110); }
export function pick() { if (!ok()) return; const t = ac.currentTime; tone(t, 660, .1, .1); }
export function step() { if (!ok()) return; const t = ac.currentTime; tone(t, 587, .3, .1); tone(t + .08, 880, .35, .08); }
export function win() { if (!ok()) return; const t = ac.currentTime; [0, 4, 7, 12, 16, 19].forEach((n, i) => tone(t + i * .12, 392 * 2 ** (n / 12), .9, .13)); }
export function lose() { if (!ok()) return; const t = ac.currentTime; [0, -3, -7, -12].forEach((n, i) => tone(t + i * .22, 330 * 2 ** (n / 12), .9, .13, 'triangle')); }
