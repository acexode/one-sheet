// All sound is made here, in code. Thumb piano, talking drum, paper.
let ac, out, noise, rustleGain, rustleF, droneG, muted = false;
export function start() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
  const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .06 ? 1 : .22); // crackly, like paper
  const n = ac.createBufferSource(); n.buffer = noise; n.loop = true;
  rustleF = ac.createBiquadFilter(); rustleF.type = 'bandpass'; rustleF.frequency.value = 3200; rustleF.Q.value = .7;
  rustleGain = ac.createGain(); rustleGain.gain.value = 0; n.connect(rustleF).connect(rustleGain).connect(out); n.start();
  droneG = ac.createGain(); droneG.gain.value = 0; droneG.connect(out);
  for (const f of [73.4, 110, 146.8, 147.5]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = .05; o.connect(g).connect(droneG); o.start(); }
}
export function mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .05); }
export function rustle(v) { if (ac) { rustleGain.gain.setTargetAtTime(Math.min(.5, v), ac.currentTime, .04); rustleF.frequency.setTargetAtTime(2400 + v * 4000, ac.currentTime, .05); } }
export function drone(v) { if (ac) droneG.gain.setTargetAtTime(v, ac.currentTime, 1.2); }
export function pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
export function crease() {
  if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = 1800; env(g, t, .004, .55, .16); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + .25);
}
const NOTES = [293.7, 349.2, 392, 440, 523.3, 587.3, 698.5, 784, 880];
export function pluck(i, when = 0, vol = .22) {
  if (!ac) return; const t = ac.currentTime + when, f = NOTES[i];
  for (const [m, v, d] of [[1, vol, 1.6], [2.76, vol * .28, .35], [5.4, vol * .12, .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; env(g, t, .003, v, d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .1); }
}
export function phrase(notes, gap = .17) { notes.forEach((n, i) => n !== null && pluck(n, i * gap)); }
export function drum(f0, f1, vol = .5, when = 0) { // pitch bends like a gangan squeezed under the arm
  if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + .16); env(g, t, .004, vol, .32); o.connect(g).connect(out); o.start(t); o.stop(t + .45);
  const s = ac.createBufferSource(), sg = ac.createGain(); s.buffer = noise; env(sg, t, .001, vol * .25, .03); s.connect(sg).connect(out); s.start(t, 0, .05);
}
export function whoosh(d = 2.5, vol = .5) {
  if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = .5; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(3800, t + d * .5); f.frequency.linearRampToValueAtTime(700, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d);
}
