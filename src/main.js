import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-ext-400.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/patrick-hand/latin-ext-400.css';
import '@fontsource/patrick-hand/vietnamese-400.css';
import './style.css';
import * as THREE from 'three';
import { buildModel, SOLDIER } from './fold.js';
import { letterTexture, creaseTexture, soldierInk } from './textures.js';
import { paperMaterial } from './materials.js';
import { makeGround, makeArmy, LINE_Z } from './world.js';
import { whaleChapter } from './chapter2.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('stage'), cap = $('caption'), answer = $('answer'), hint = $('hint'), guide = $('guide');
const query = new URLSearchParams(location.search), TEST = query.has('test');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;

/* ---------- time: every wait and tween runs on one clock ---------- */
let now = 0; const jobs = new Set();
const E = { io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, lin: t => t };
const run = (dur, fn, e = E.io) => new Promise(res => jobs.add({ t0: now, dur, fn, e, res }));
const sleep = s => run(s, () => {}, E.lin);
function tickJobs() { for (const j of [...jobs]) { const k = Math.min(1, (now - j.t0) / j.dur); j.fn(j.e(k)); if (k >= 1) { jobs.delete(j); j.res(); } } }
const to = (o, target, dur, e) => { const from = {}; for (const k in target) from[k] = o[k]; return run(dur, k => { for (const p in target) o[p] = from[p] + (target[p] - from[p]) * k; }, e); };

/* ---------- words ---------- */
let sayId = 0;
async function say(text, big = false) {
  const id = ++sayId;
  if (cap.classList.contains('on')) { cap.classList.remove('on'); await sleep(.45); }
  if (id !== sayId || !text) return;
  cap.textContent = text; cap.classList.toggle('big', big); cap.classList.add('on');
}
const read = t => Math.max(2.2, 1.1 + t.length * .055);
const tell = async (t, extra = 0) => { say(t); await sleep(read(t) + .45 + extra); };
const ask = (label, low) => new Promise(res => { answer.textContent = label; answer.classList.toggle('low', !!low); answer.hidden = false; answer.onclick = () => { answer.hidden = true; res(); }; });

async function boot() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch { cap.textContent = 'One Sheet is folded in 3D, and this browser can’t show 3D. Please open it in another browser or on another phone.'; cap.classList.add('on'); return; }
  await Promise.all([document.fonts.load('40px "Patrick Hand"', 'Mummy Mọrẹ́nikẹ́ ọmọ ẹ́ ń Ṣ ì'), document.fonts.load('24px Andika', 'Story ọẹ́')]).catch(() => {});

  let ratio = Math.min(devicePixelRatio, small ? 1.75 : 2);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const PAPER = new THREE.Color('#e9e2d2'), NIGHT = new THREE.Color('#0b0f1a'), DEEP = new THREE.Color('#070b15'), veil = $('veil');
  const scene = new THREE.Scene(); scene.background = PAPER.clone(); scene.fog = new THREE.Fog(PAPER.clone(), 34, 105);
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 260);
  const hemi = new THREE.HemisphereLight('#fffaf0', '#d9d0bf', 2.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3e0', 1.7); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1536 : 2048);
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sun, sun.target);

  const letter = letterTexture(), crease = creaseTexture(), ink = soldierInk();
  let model = buildModel(SOLDIER), geo = model.geometry(small ? .125 : .1), fold = model.steps.map(() => 0);
  const mat = paperMaterial({ letter: letter.blurred, crease, ink }), sheet = new THREE.Mesh(geo, mat);
  sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false;
  const lay = new THREE.Group(), hero = new THREE.Group(); lay.add(sheet); hero.add(lay); scene.add(hero);
  const ground = makeGround(small); scene.add(ground); const gu = ground.material.userData.u;

  const done = model.steps.map(() => 1), ag = model.geometry(0); model.update(ag, done);
  const maps = { letter: letter.blurred, ink }, cols = small ? 23 : 31, rows = small ? 17 : 26;
  const ours = makeArmy(ag, maps, 1, cols, rows), theirs = makeArmy(ag, maps, -1, cols, rows);
  scene.add(ours.mesh, theirs.mesh); for (const a of [ours, theirs]) a.mu.uInk.value = 1;

  // sag: how limp the paper is; stand 0 = lying on the desk, 1 = on his feet
  const S = { sag: 0, stand: 0, air: 0, yaw: 0, roll: 0, z: 0, hop: 0, waddle: 0, sunX: -5, sunY: 9, sunZ: 4.5, spread: 3.4, dark: 0, x: 0, y: 0, pitch: 0, veil: 0, lamp: 1, shade: 1, under: false, deep: 0, follow: 0 };
  const cam = { x: 0, y: 7.4, z: 2.6, tx: 0, ty: 0, tz: 0, shake: 0 };
  const look = { x: 0, y: 0 }, frame = [];
  let dirty = true; const api = {};

  /* ---------- the hand ---------- */
  const v3 = new THREE.Vector3();
  const screen = (x, y, z) => { v3.set(x, y, z); sheet.localToWorld(v3).project(camera); return [(v3.x * .5 + .5) * innerWidth, (-.5 * v3.y + .5) * innerHeight]; };
  let g = null; // current gesture
  let pointer = null;
  const svg = (id, a) => { for (const k in a) $(id).setAttribute(k, a[k]); };
  function drawGuide() {
    if (!g) return;
    const a = g.from(), b = g.to(), c = g.at(g.p);
    svg('g-dot', { cx: c[0], cy: c[1] }); svg('g-pulse', { cx: c[0], cy: c[1] }); svg('g-end', { cx: b[0], cy: b[1] });
    const mx = (c[0] + b[0]) / 2 + (b[1] - a[1]) * .12, my = (c[1] + b[1]) / 2 - (b[0] - a[0]) * .12;
    svg('g-line', { d: `M${c[0]} ${c[1]} Q${mx} ${my} ${b[0]} ${b[1]}` });
    $('g-pulse').style.display = pointer ? 'none' : '';
  }
  // One gesture: drag anywhere, in the direction shown. It gives way to the finger, then finishes itself.
  function gesture({ from, to: end, at, set, label }) {
    return new Promise(res => {
      g = { from, to: end, at, set, p: 0, base: 0, vel: 0, busy: false, res }; guide.classList.add('on');
      hint.textContent = label; hint.hidden = false;
      hint.onclick = () => finish(1.1);
      g.finish = finish;
      function finish(d) { if (!g || g.busy) return; g.busy = true; pointer = null; canvas.classList.remove('held'); guide.classList.remove('on'); hint.hidden = true;
        const p0 = g.p, me = g; run(Math.max(.25, d * (1 - p0)), k => { me.set(me.p = p0 + (1 - p0) * k); }, E.out).then(() => { g = null; snd.rustle(0); res(); }); }
    });
  }
  canvas.addEventListener('pointerdown', e => { if (hold) { hold.on = true; return; } if (!g || g.busy) return; pointer = [e.clientX, e.clientY]; g.base = g.p; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
  addEventListener('pointermove', e => {
    look.x = e.clientX / innerWidth * 2 - 1; look.y = e.clientY / innerHeight * 2 - 1;
    if (!pointer || !g || g.busy) return;
    const a = g.from(), b = g.to(), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const p = Math.min(1, Math.max(0, g.base + ((e.clientX - pointer[0]) * dx + (e.clientY - pointer[1]) * dy) / l2));
    g.vel = Math.min(1, g.vel + Math.abs(p - g.p) * 6); g.set(g.p = p);
    if (p > .93) g.finish(.5);
  });
  addEventListener('contextmenu', e => e.preventDefault());
  const up = () => { if (hold) hold.on = false; if (!pointer || !g || g.busy) return; pointer = null; canvas.classList.remove('held');
    if (g.p > .42) g.finish(.8); else { const me = g, p0 = g.p; run(.35, k => { if (!pointer && g === me && !me.busy) me.set(me.p = p0 * (1 - k)); }, E.out); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  let hold = null;
  addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && document.activeElement?.tagName !== 'BUTTON') { if (hold) hold.on = true; else if (g) g.finish(1.1); } });
  addEventListener('keyup', () => { if (hold) hold.on = false; });

  // Drag the spot v of the sheet through fold steps ks
  const setFold = (ks, p) => { for (const k of ks) fold[k] = p; dirty = true; };
  const tr = (v, f) => { const q = model.track(v, f); return screen(q[0], q[1], q[2]); };
  async function foldBy(gi, v, label) {
    const ks = model.steps.flatMap((s, i) => s.gesture === gi ? [i] : []), f0 = [...fold], f1 = [...fold]; for (const k of ks) { f0[k] = 0; f1[k] = 1; }
    await gesture({ from: () => tr(v, f0), to: () => tr(v, f1), at: () => tr(v, fold), set: p => setFold(ks, p), label });
    snd.crease(); for (const k of ks) crease.userData.draw(model.creases[k]);
    snd.pluck([0, 2, 3, 4, 5, 7][gi]); snd.pluck([2, 4, 5, 6, 7, 8][gi], .09, .12); navigator.vibrate?.(12);
  }

  /* ---------- frame ---------- */
  const aspectFov = () => { const a = innerWidth / innerHeight; return Math.max(34, 2 * Math.atan(Math.tan(15.5 * Math.PI / 180) / a) * 180 / Math.PI); };
  function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = Math.min(66, aspectFov()); camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  const lk = { x: 0, y: 0 };
  function update(dt) {
    now += dt; tickJobs(); gu.uTime.value = now; for (const f of frame) f(dt);
    if (dirty) { model.update(geo, fold, S.sag, wag); dirty = false; }
    // On the desk the sheet lies in its own plane; standing up is a hinge at his feet.
    const a = (S.stand - 1) * Math.PI / 2;
    lay.rotation.x = a; const foot = 1.3;
    lay.position.set(0, foot * Math.sin(S.stand * Math.PI / 2) + .012 + (1 - S.stand) * .002, foot * (1 - S.stand) * 0 + foot * Math.cos(S.stand * Math.PI / 2) * -1 + foot * (1 - S.stand));
    hero.position.set(S.x, S.air + S.hop + S.y, S.z); hero.rotation.order = 'YXZ'; hero.rotation.set(S.pitch + (calm ? 0 : S.air * .10 * Math.sin(now * 1.1)), S.yaw, S.roll + S.waddle + S.air * .13 * Math.sin(now * 1.7));
    lk.x += ((calm ? 0 : look.x) - lk.x) * Math.min(1, dt * 3); lk.y += ((calm ? 0 : look.y) - lk.y) * Math.min(1, dt * 3);
    const d = Math.hypot(cam.x - cam.tx, cam.y - cam.ty, cam.z - cam.tz);
    const F = S.follow, fx = S.x * F, fy = S.y * F, fz = S.z * F;
    camera.position.set(fx + cam.x + lk.x * d * .035 + Math.sin(now * 40) * cam.shake, Math.max(S.under ? -99 : .35, fy + cam.y - lk.y * d * .02 + Math.cos(now * 37) * cam.shake), fz + cam.z);
    camera.lookAt(fx + cam.tx + (innerWidth < innerHeight && S.spread > 6 ? -cam.x * .5 * E.io(Math.min(1, Math.max(0, (6 - cam.z + S.z) / 9))) : 0), fy + cam.ty, fz + cam.tz); camera.updateMatrixWorld();
    const cx = S.spread > 6 ? cam.tx : S.x, cz = S.spread > 6 ? (cam.tz * .6 + cam.z * .4) : S.z;
    const cy = S.y * (S.under || S.spread === 5 ? 1 : 0); sun.target.position.set(cx, cy, cz); sun.position.set(cx + S.sunX * S.spread * .6, cy + S.sunY * S.spread * .6, cz + S.sunZ * S.spread * .6);
    const sc = sun.shadow.camera; if (sc.right !== S.spread) { sc.left = sc.bottom = -S.spread; sc.right = sc.top = S.spread; sc.near = .1; sc.far = S.spread * 14 + 10; sc.updateProjectionMatrix(); sun.shadow.normalBias = .009 * S.spread; sun.shadow.bias = -.0004 - .0016 / S.spread; }
    scene.background.lerpColors(PAPER, NIGHT, S.dark); if (S.deep) scene.background.copy(DEEP); scene.fog.color.copy(scene.background); veil.style.opacity = S.veil; api.pin?.(); hemi.intensity = 2.0 * (1 - S.dark * .72); sun.shadow.intensity = S.shade; sun.intensity = S.lamp * 1.7 * (1 - S.dark * .22);
    if (g) { g.vel *= Math.exp(-dt * 9); snd.rustle(g.busy ? .18 : g.vel * .5); scene.updateMatrixWorld(); drawGuide(); }
  }
  let last = 0, slow = 0, frames = 0;
  function loop(t) {
    requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (document.hidden) return;
    update(Math.min(.05, raw)); renderer.render(scene, camera);
    if (++frames > 40 && raw < .5) { slow = slow * .95 + raw * .05; if (slow > .030 && ratio > .9) { ratio *= .82; resize(); frames = 0; slow = 0; } } // stay smooth on cheap phones
  }
  document.addEventListener('visibilitychange', () => snd.pause(document.hidden));
  $('sound').onclick = e => { const m = e.currentTarget.getAttribute('aria-pressed') === 'true'; e.currentTarget.setAttribute('aria-pressed', String(!m)); e.currentTarget.textContent = m ? 'Unmute' : 'Mute'; snd.mute(m); };

  /* ---------- the story ---------- */
  async function opening() {
    sheet.visible = false; Object.assign(cam, { x: 0, y: 8.4, z: 1.2 });
    say('Story, story!', true); hint.textContent = 'Skip to the whale'; hint.hidden = false; 
    const skip = await Promise.race([ask('Story!'), new Promise(r => { hint.onclick = () => r(true); })]); answer.hidden = hint.hidden = true; hint.onclick = null; snd.start();
    if (skip) { await say(''); cap.classList.remove('big'); night(); return 'skip'; } snd.drum(120, 190); snd.drum(190, 130, .5, .2);
    say('Once upon a time…', true); await sleep(.5); await ask('Time, time!'); snd.drum(130, 200); snd.drum(200, 150, .5, .16); snd.drum(150, 210, .5, .32);
    snd.drone(.5); await say(''); await sleep(.6);
    // the letter comes down
    sheet.visible = true; S.air = 6; S.sag = 1.3; S.yaw = -.7; cam.y = 7.6; cam.z = 2.4; snd.whoosh(3, .18);
    run(3.6, k => { S.air = 6 * (1 - k); S.yaw = -.7 * (1 - k); S.sag = 1.3 * (1 - k * .75); dirty = true; }, E.out);
    await tell('Mọrẹ́nikẹ́ was seven when her mother travelled.', .3);
    await tell('Not to Lagos. Not to London.');
    to(cam, { ty: .4, y: 7.0 }, 2.5); snd.phrase([0, 2, 4, 6, 8], .13);
    await tell('Up.', -.6);
    await tell('She left one letter.');
    await tell('Mọrẹ́nikẹ́ did not read it.');
    run(1.4, k => { S.sag = .325 * (1 - k); dirty = true; });
    to(cam, { ty: 0, y: 6.9, z: 2.6 }, 1.4);
  }
  async function folding() {
    say('She folded it.'); await sleep(.8);
    await foldBy(0, [-1, 1.3], 'Drag the corner in');
    await foldBy(1, [1, 1.3], 'Now the other corner');
    say('She folded it the way you shut a door.');
    await foldBy(2, [-1, -.45], 'Drag the side in');
    await foldBy(3, [1, -.45], 'And this side');
    say('If her mother could fight gravity,\nshe could fight too.');
    await foldBy(4, [-1, .3], 'Turn down his collar');
    say(''); await to(cam, { y: 5.2, z: 1.6, tz: -.05 }, 1);
    snd.phrase([4, 5, 7], .2); await run(2.6, k => { mat.userData.u.uInk.value = k; snd.rustle(.12 * Math.sin(k * Math.PI)); }, E.lin); snd.rustle(0);
  }
  async function standing() {
    say('Wake him up.');
    const c0 = { ...cam }, c1 = { x: 0, y: 1.75, z: 7.2, tx: 0, ty: 1.45, tz: 0 };
    const pose = p => { fold[6] = fold[7] = p; S.stand = p; dirty = true; for (const k in c1) cam[k] = c0[k] + (c1[k] - c0[k]) * p; S.sunX = -5 + p * .6; S.sunY = 9 - p * 3.2; S.sunZ = 4.5 + p * 2.6; };
    const mid = () => innerWidth / 2 + Math.min(130, innerWidth * .3), y0 = () => innerHeight * .72, y1 = () => innerHeight * .4;
    await gesture({ from: () => [mid(), y0()], to: () => [mid(), y1()], at: p => [mid(), y0() + (y1() - y0()) * p], set: pose, label: 'Drag up to stand him' });
    snd.crease(); snd.drum(90, 160, .7); navigator.vibrate?.([20, 40, 20]);
    await run(.7, k => { S.hop = Math.sin(k * Math.PI) * .22; }, E.lin); snd.drum(140, 100, .6);
    await tell('She called him General.'); await tell('He had one job. To win.');
  }
  async function war() {
    ours.mesh.visible = theirs.mesh.visible = true;
    say('And because she was very angry,\nshe made him an army.');
    snd.whoosh(5, .5); snd.drone(1); for (let i = 0; i < 26; i++) snd.drum(90 + (i * 37) % 90, 130 + (i * 53) % 80, .12 + i * .012, 1.2 + i * .15);
    to(S, { spread: small ? 24 : 30 }, 3); run(6, k => { gu.uRise.value = k; }, E.lin);
    run(5.4, k => { ours.u.uRise.value = k; }, E.lin);
    await to(cam, { x: 5.6, y: 3.4, z: 12.5, tx: 0, ty: 1.7, tz: -3 }, 5.2); await sleep(1.6);
    say('On the other side of the page,\nanother one was waiting.');
    run(4.2, k => { theirs.u.uRise.value = k; }, E.lin); run(3, k => { gu.uLine.value = k; });
    to(S, { sunX: -5.5, sunY: 6.4, sunZ: -4.2 }, 5); await to(cam, { x: 9.5, y: 6.4, z: 3, tx: 0, ty: 1.2, tz: 7 }, 2.6, E.in); await to(cam, { x: 3.1, y: 4.1, z: -6.6, tx: 0, ty: 1.2, tz: 8 }, 2.8, E.out); await sleep(1.8);
  }
  async function march() {
    say('March him to the red line.'); hint.textContent = 'Press and hold'; hint.hidden = false; hint.onclick = null;
    hint.onpointerdown = () => { if (hold) hold.on = true; }; hold = { on: false };
    const goal = LINE_Z - 1.6; let v = 0, ph = 0, beat = 0, prev = now; const c0 = { ...cam };
    while (S.z < goal - .02) {
      await run(.001, () => {}); const dt = Math.min(.05, now - prev); prev = now;
      v += ((hold.on ? 2.7 : 0) - v) * Math.min(1, dt * 5); S.z = Math.min(goal, S.z + v * dt); const go = v / 2.7; ph += dt * 7.4 * go;
      S.hop = Math.abs(Math.cos(ph)) * .15 * go; S.waddle = Math.sin(ph) * .10 * go;
      for (const a of [ours, theirs]) { a.u.uMove.value = S.z * .86; a.u.uStep.value = ph; a.u.uGo.value = go; }
      const b = Math.floor(ph / Math.PI + .5); if (b !== beat) { beat = b; b % 2 ? snd.drum(105, 78, .7) : snd.drum(150, 195, .4); if (b % 4 === 0) snd.drum(210, 150, .3, .2); }
      const k = E.io(S.z / goal); cam.z = c0.z + (goal - 4.3 - c0.z) * k; cam.x = c0.x + (1.75 - c0.x) * k; cam.y = c0.y + (2.75 - c0.y) * k; cam.tz = c0.tz + (goal + 5.5 - c0.tz) * k; cam.ty = 1.3 + .25 * k; cam.shake = go * .008 * (calm ? 0 : 1);
      hint.classList.toggle('on', hold.on);
    }
    hold = null; hint.hidden = true; const g0 = ours.u.uGo.value; cam.shake = 0;
    await run(.35, k => { ours.u.uGo.value = theirs.u.uGo.value = g0 * (1 - k); S.hop *= 1 - k; S.waddle *= 1 - k; }); S.hop = S.waddle = 0; snd.drum(80, 55, .9);
  }
  async function refusal() {
    snd.drone(.25); await say(''); await sleep(1.1);
    say('She told him, “Fight.”'); await sleep(1.6);
    // push him: he trembles, he does not go
    const goal = S.z; await gesture({ from: () => [innerWidth * .5, innerHeight * .78], to: () => [innerWidth * .5, innerHeight * .5], at: p => [innerWidth * .5, innerHeight * (.78 - .28 * p)], label: 'Push him forward',
      set: p => { const s = Math.sin(p * Math.PI); S.z = goal + s * .22; S.waddle = Math.sin(now * 60) * .02 * s; ours.u.uTremble.value = theirs.u.uTremble.value = s; } });
    S.z = goal; S.waddle = 0; ours.u.uTremble.value = theirs.u.uTremble.value = 0;
    await tell('He would not.');
    say('Up close, he could see what the others were made of.');
    await to(cam, { x: 1.5, y: 1.9, z: goal - 1.9, tx: .35, ty: 1.5, tz: goal + 6 }, 3.2);
    snd.phrase([4, 3, 2, 0], .32);
    for (const m of [ours.mu, theirs.mu]) run(3, k => { m.uBackLetter.value = k; m.uInk.value = 1 - k; });
    await sleep(3); await tell('Handwriting.'); await tell('Every one of them was somebody’s letter.', .4);
    say(''); to(cam, { x: 0, y: 17, z: goal - 13, tx: 0, ty: 0, tz: goal + 1.5 }, 6); await sleep(1.4);
    say('So he lay down.');
    snd.whoosh(5, .5); to(S, { stand: 0 }, 1.3, E.in).then(() => snd.crease()); run(1.3, k => { fold[6] = fold[7] = 1 - k; dirty = true; });
    await sleep(.9); run(4.6, k => { ours.u.uFall.value = theirs.u.uFall.value = k; }, E.lin); snd.phrase([0, 2, 4, 5, 7, 8, 7, 5, 4, 2, 0], .3);
    await sleep(5.2); await tell('And the war was only paper.', .6);
  }
  async function flood() {
    say(''); snd.drone(.9); snd.drum(70, 42, .9); snd.whoosh(6, .35);
    to(S, { dark: 1 }, 5.5, E.in); run(7, k => { gu.uFlood.value = 75 * k; }, E.in);
    sleep(3.2).then(() => document.body.classList.add('dark'));
    await to(cam, { y: 13, z: LINE_Z - 11 }, 7);
  }
  // Everything as chapter one leaves it, for anyone coming straight to the whale.
  function night() {
    document.body.classList.add('dark'); sheet.visible = true; S.dark = 1; gu.uFlood.value = 75; S.z = LINE_Z - 1.6; S.sag = 0; S.spread = 30; Object.assign(S, { sunX: -5.5, sunY: 6.4, sunZ: -4.2 });
    for (let i = 0; i < 6; i++) { fold[i] = 1; crease.userData.draw(model.creases[i]); } mat.userData.u.uInk.value = 1; dirty = true; Object.assign(cam, { x: 0, y: 13, z: LINE_Z - 11, tx: 0, ty: 0, tz: LINE_Z + .4 });
  }
  async function resume() { night(); say('Story, story!', true); await ask('Story!'); snd.start(); snd.drum(120, 190); snd.drum(190, 130, .5, .2); }
  let wag = null;
  Object.assign(api, { S, cam, scene, camera, run, sleep, to, say, tell, ask, gesture, foldBy, snd, mat, E, small, calm, LINE_Z, gu, ground, now: () => now, onFrame: f => frame.push(f), redraw: () => { dirty = true; }, get fold() { return fold; }, setWag: f => { wag = f; },
    use(m, g2, f) { model = m; geo = g2; fold = f; sheet.geometry = g2; dirty = true; },
    sinkArmies(k) { for (const a of [ours, theirs]) { a.mesh.position.y = -3 * k; if (k >= 1) a.mesh.visible = false; } } });
  const one = [opening, folding, standing, war, march, refusal, flood], two = whaleChapter(api);
  const story = location.hash === '#whale' ? [resume, ...two] : [...one, ...two];
  if (TEST) {
    window.__t = { api, S, cam, gu, mat, ours, theirs, letter, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) update(dt); }, render: () => renderer.render(scene, camera), g: () => g, hold: v => { if (hold) hold.on = v; return !!hold; }, dirty: () => { dirty = true; }, info: renderer.info, ease: E, now: () => now, line: LINE_Z };
  } else requestAnimationFrame(t => { last = t; loop(t); });
  for (let i = 0; i < story.length; i++) { window.__at = story[i].name; if (await story[i]() === 'skip') i = one.length - 1; }
}
boot();
