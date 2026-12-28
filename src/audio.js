// All sound is made here, in code. Thumb piano, talking drum, paper.
let ac, lp, echo, voice, out, noise, rustleGain, rustleF, droneG, muted = false;
export function start() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
  const comp = ac.createDynamicsCompressor(); lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; out.connect(lp).connect(comp).connect(ac.destination);
  echo = ac.createDelay(2); echo.delayTime.value = .62; const fb = ac.createGain(), ef = ac.createBiquadFilter(); fb.gain.value = .56; ef.type = 'lowpass'; ef.frequency.value = 900; echo.connect(ef).connect(fb).connect(echo); ef.connect(out);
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

// Underwater, everything loses its top end.
export function under(on, t = .8) { if (ac) lp.frequency.setTargetAtTime(on ? 1500 : 18000, ac.currentTime, t); }
// The whale's voice follows your finger: up the screen is up the scale, always sliding, always in key.
const SCALE = [73.4, 87.3, 98, 110, 130.8, 146.8, 174.6, 196, 220, 261.6, 293.7, 349.2];
const hz = (y, low) => { const p = Math.max(0, Math.min(.999, y)) * (SCALE.length - 1), i = Math.floor(p), k = p - i, s = k * k * k * (k * (k * 6 - 15) + 10); return SCALE[i] * Math.pow(SCALE[i + 1] / SCALE[i], s) * (low ? .5 : 1); };
function makeVoice(t, f, vol) {
  const g = ac.createGain(), vib = ac.createOscillator(), vg = ac.createGain(), os = [[1, 'sine', .55], [2, 'sine', .20], [3, 'triangle', .07], [1.004, 'triangle', .22]].map(([m, type, a]) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * m, t); og.gain.value = a; vg.connect(o.detune); o.connect(og).connect(g); o.start(t); return { o, m }; });
  vib.frequency.value = 4.6; vg.gain.value = 16; vib.connect(vg); vib.start(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .18); g.connect(out); g.connect(echo);
  return { g, stop(at) { for (const x of os) x.o.stop(at); vib.stop(at); }, os };
}
export function songOn(y, low) { if (!ac) return; songOff(); voice = makeVoice(ac.currentTime, hz(y, low), .42); voice.low = low; }
export function songMove(y) { if (voice) for (const { o, m } of voice.os) o.frequency.setTargetAtTime(hz(y, voice.low) * m, ac.currentTime, .07); }
export function songOff() { if (!voice) return; const v = voice, t = ac.currentTime; voice = null; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, .22); v.stop(t + 1.6); }
// Sing a remembered song again. pts are {y, t} with t from 0 to 1.
export function replay(pts, dur, when = 0, up = 1, vol = .24) {
  if (!ac || pts.length < 2) return; const t = ac.currentTime + when, v = makeVoice(t, hz(pts[0].y) * up, vol);
  for (const p of pts) for (const { o, m } of v.os) o.frequency.setTargetAtTime(hz(p.y) * up * m, t + p.t * dur, .07);
  v.g.gain.setTargetAtTime(0, t + dur, .4); v.stop(t + dur + 2.5);
}
export function splash() { whoosh(1.6, 1); drum(70, 38, .9); drum(120, 60, .5, .05); }
export function tear() { if (!ac) return; for (let i = 0; i < 7; i++) setTimeout(crease, i * 45); }
// One missed call: a single soft ring from very far away.
export function flash() { if (!ac) return; const t = ac.currentTime; for (const f of [1174.7, 1568]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; env(g, t, .05, .11, 1.9); o.connect(g); g.connect(out); g.connect(echo); o.start(t); o.stop(t + 2.2); } }
