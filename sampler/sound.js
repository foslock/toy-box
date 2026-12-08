// Small synthesized sounds: the pull of thread, a pluck when a patch is stitched in, scissors, a music box.
let ac = null, master = null, muted = false;
try { muted = localStorage.getItem('sampler-mute') === '1'; } catch {}

export function unlock() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = muted ? 0 : .55; master.connect(ac.destination);
}
export function isMuted() { return muted; }
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('sampler-mute', m ? '1' : '0'); } catch {}
  if (master) master.gain.value = m ? 0 : .55;
}

let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function burst(t, dur, freq, q, gain, type = 'bandpass') {
  const s = ac.createBufferSource(); s.buffer = noise();
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .3); s.stop(t + dur + .02);
}
function tone(t, freq, dur, gain, type = 'triangle') {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}

let lastStep = 0;
export function step() {           // thread drawn through the cloth
  if (!ac || muted) return;
  const t = ac.currentTime;
  if (t - lastStep < .05) return; lastStep = t;
  burst(t, .07, 2400 + Math.random() * 900, 1.4, .09);
}
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
export function capture(n) {       // a run of plucks, longer for a bigger patch
  if (!ac || muted) return;
  const t = ac.currentTime, k = Math.min(SCALE.length, 2 + Math.floor(Math.log2(1 + n)));
  for (let i = 0; i < k; i++) tone(t + i * .055, 392 * 2 ** (SCALE[i] / 12), .5, .11);
  burst(t, .25, 1200, .7, .05);
}
export function snip() {           // two blade clicks and a slack twang
  if (!ac || muted) return;
  const t = ac.currentTime;
  burst(t, .03, 5200, 3, .3, 'highpass'); burst(t + .07, .03, 4600, 3, .28, 'highpass');
  const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(330, t + .05); o.frequency.exponentialRampToValueAtTime(110, t + .5);
  const g = ac.createGain(); g.gain.setValueAtTime(.12, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .55);
  o.connect(g); g.connect(master); o.start(t + .05); o.stop(t + .6);
}
export function bump() {           // a moth bumping the stitching
  if (!ac || muted) return;
  burst(ac.currentTime, .04, 700, 2, .025);
}
export function tune(notes = [0, 4, 7, 12, 7, 9, 12, 16]) {   // a music-box run for a finished hoop
  if (!ac || muted) return;
  const t = ac.currentTime;
  notes.forEach((n, i) => { tone(t + i * .14, 523 * 2 ** (n / 12), .9, .09, 'sine'); tone(t + i * .14, 1046 * 2 ** (n / 12), .4, .03, 'sine'); });
}
export function sad() {
  if (!ac || muted) return;
  const t = ac.currentTime;
  [7, 5, 3, 0].forEach((n, i) => tone(t + i * .22, 330 * 2 ** (n / 12), .7, .08, 'sine'));
}
