// Chapter two. She is twelve, in boarding house, and it is visiting day.
import * as THREE from 'three';
import { buildModel, WHALE } from './fold.js';
import { whaleInk } from './textures.js';
import { makeSea, makeSky, SURFACE } from './sea.js';

export function whaleChapter(c) {
  const { S, cam, scene, camera, run, sleep, to, say, tell, ask, gesture, foldBy, snd, mat, E, small, calm, LINE_Z, gu } = c;
  const model = buildModel(WHALE, { eps: .0022 }), geo = model.geometry(small ? .125 : .1), fold = model.steps.map(() => 0);
  const coarse = model.geometry(.26); model.update(coarse, model.steps.map(() => 1));
  const sea = makeSea(coarse, small), sky = makeSky(small), ink = whaleInk(); scene.add(sea.group, sky.group);
  const swim = { amp: 0, rate: 1, ph: 0 }, songs = [];
  const flashLight = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: '#ff5a3c', transparent: true, opacity: 0, fog: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); scene.add(flashLight);
  const drops = makeDrops(); scene.add(drops.mesh);

  function glow() { const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(.12, 'rgba(255,255,255,.9)'); g.addColorStop(.3, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(k); }
  function makeDrops() {
    const n = small ? 260 : 520, m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.075), new THREE.MeshStandardMaterial({ color: '#9db8e6', emissive: '#263d6b', roughness: .3 }), n), O = new THREE.Object3D(), d = []; m.frustumCulled = false; m.visible = false;
    return { mesh: m, burst(x, z, pow) { const o = d.length >= n ? (d.length = 0) : d.length; for (let i = o; i < Math.min(n, o + n / 2); i++) { const a = Math.random() * 6.28, r = .25 + Math.random() * .75, v = pow * (.4 + Math.random()); d.push({ x: x + Math.cos(a) * r, y: 0, z: z + Math.sin(a) * r, vx: Math.cos(a) * r * pow * .42, vy: v, vz: Math.sin(a) * r * pow * .42, s: .4 + Math.random() * 1.3 }); } m.visible = true; },
      step(dt) { if (!m.visible) return; let live = 0; for (let i = 0; i < n; i++) { const p = d[i]; if (p && p.y > -1) { p.vy -= 5.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; O.position.set(p.x, p.y, p.z); O.rotation.set(p.y * 3, p.x * 2, 0); O.scale.setScalar(p.s); live++; } else O.scale.setScalar(0); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.instanceMatrix.needsUpdate = true; if (!live && d.length) { d.length = 0; m.visible = false; } } };
  }
  // Every frame while the whale is alive: a slow wave from head to tail.
  const wag = p => { const k = (1.1 - p[1]) * .5; p[2] += Math.sin(swim.ph + p[1] * 1.5) * .16 * k * k * swim.amp; };
  c.setWag(p => { if (swim.amp > 0) wag(p); });
  c.onFrame(dt => {
    swim.ph += dt * 2.3 * swim.rate; sea.shared.uT.value += dt; sky.u.uT.value += dt; sky.u.uPx.value = Math.min(devicePixelRatio, 2); drops.step(dt);
    if (swim.amp > 0) { fold[8] = fold[9] = 1 - .10 * (1 + Math.sin(swim.ph - 1.6)) * swim.amp; c.redraw(); }
    if (S.under) { S.z -= dt * 1.5 * swim.rate; sea.roof.uC.value.set(S.x, 0, S.z - 7); }
  });

  /* ---------- the song ---------- */
  const path = document.getElementById('song'), hint = document.getElementById('hint'), canvas = document.getElementById('stage');
  function sing(label, low) {
    return new Promise(res => {
      let pts = null, len = 0, lastPing = -9, done = false; const head = new THREE.Vector3();
      hint.textContent = label; hint.hidden = false;
      const Y = y => 1 - y / innerHeight, ping = () => { sea.ping(head.set(S.x, S.y - .1, S.z - 1)); lastPing = c.now(); };
      const draw = () => { path.setAttribute('d', pts.map((p, i) => { if (!i) return `M${p.x} ${p.y}`; const q = pts[i - 1]; return `Q${q.x} ${q.y} ${(p.x + q.x) / 2} ${(p.y + q.y) / 2}`; }).join('')); };
      const begin = (x, y) => { if (done) return; pts = [{ x, y, t: c.now() }]; len = 0; path.classList.remove('gone'); snd.songOn(Y(y), low); ping(); swim.rate = 1.5; };
      const add = (x, y) => { if (!pts || done) return; const q = pts[pts.length - 1], d = Math.hypot(x - q.x, y - q.y); if (d < 5) return; len += d; pts.push({ x, y, t: c.now() }); snd.songMove(Y(y)); draw(); if (c.now() - lastPing > .55) ping(); };
      const end = () => { if (!pts || done) return; snd.songOff(); swim.rate = 1; path.classList.add('gone'); ping(); if (len < Math.min(130, innerWidth * .3)) { pts = null; hint.textContent = 'Longer. Keep your finger down'; return; }
        done = true; hint.hidden = true; const t0 = pts[0].t, T = Math.max(.4, pts[pts.length - 1].t - t0); const m = Math.min(innerWidth, innerHeight) / 2;
        songs.push({ dur: Math.min(3.2, Math.max(1.4, T)), pts: pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1).map(p => ({ y: Y(p.y), t: (p.t - t0) / T })), shape: normal(pts.map(p => [(p.x - innerWidth / 2) / m, -(p.y - innerHeight / 2) / m])) });
        off(); res(); };
      const D = e => { canvas.setPointerCapture(e.pointerId); begin(e.clientX, e.clientY); }, M = e => add(e.clientX, e.clientY), U = () => end();
      // for the keyboard, or a tap on the words: she sings by herself
      const auto = () => { if (pts || done) return; const w = Math.min(innerWidth * .7, 520), x0 = (innerWidth - w) / 2, f = k => [x0 + w * k, innerHeight * ((low ? .74 : .52) + Math.sin(k * 7 + songs.length) * .10 * (1 - k * .4))]; begin(...f(0)); run(2.2, k => add(...f(k)), E.lin).then(end); };
      const K = e => { if ((e.key === ' ' || e.key === 'Enter') && document.activeElement?.tagName !== 'BUTTON') auto(); };
      canvas.addEventListener('pointerdown', D); addEventListener('pointermove', M); addEventListener('pointerup', U); addEventListener('pointercancel', U); addEventListener('keydown', K); hint.onclick = auto;
      sing.auto = auto;
      function off() { canvas.removeEventListener('pointerdown', D); removeEventListener('pointermove', M); removeEventListener('pointerup', U); removeEventListener('pointercancel', U); removeEventListener('keydown', K); hint.onclick = null; sing.auto = null; }
    });
  }
  const normal = l => { const X = l.map(p => p[0]), Y = l.map(p => p[1]), cx = (Math.min(...X) + Math.max(...X)) / 2, cy = (Math.min(...Y) + Math.max(...Y)) / 2, k = 2 / Math.max(.5, Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)); return l.map(p => [(p[0] - cx) * k, (p[1] - cy) * k]); };
  c.debug = { sing, sea, swim, songs, sky };

  /* ---------- the story ---------- */
  async function boarding() {
    snd.drone(.45); say(''); gu.uFlood.value = 400;
    to(cam, { x: 0, y: 7.2, z: S.z + 2.5, tx: 0, ty: 0, tz: S.z }, 6); to(S, { spread: 3.6, sunX: -4, sunY: 9, sunZ: 3 }, 5);
    run(4, k => { c.sinkArmies(k); }, E.in);
    await tell('By twelve she was in boarding house.', .3);
    await tell('On visiting day, every girl’s mother came.');
    await tell('With jollof. With Milo. With plenty of noise.', .2);
    snd.phrase([4, 3, 0], .5);
    await tell('Nobody came for Mọrẹ́nikẹ́.', .7);
    say('She brought out the General.'); await sleep(1.2);
    const n = c.fold.length, order = [7, 5, 4, 3, 2, 1, 0];
    const yaw0 = S.yaw; await gesture({ from: () => [innerWidth / 2 + 90, innerHeight * .42], to: () => [innerWidth / 2 + 90, innerHeight * .74], at: p => [innerWidth / 2 + 90, innerHeight * (.42 + .32 * p)], label: 'Drag down to open him',
      set: p => { for (let i = 0; i < n - 2; i++) { const slot = 5 - i; c.fold[i] = 1 - Math.min(1, Math.max(0, p * 3.2 - slot * .44)); } mat.userData.u.uInk.value = 1 - Math.min(1, p * 1.8); S.yaw = yaw0; c.redraw(); } });
    for (let i = 0; i < n; i++) c.fold[i] = 0; c.redraw(); snd.crease();
    c.use(model, geo, fold); mat.userData.u.uInk.value = 0; mat.userData.u.uInkMap.value = ink;
    say('She almost read it.'); snd.pluck(4); await sleep(3);
  }
  async function foldWhale() {
    say('Instead, she folded something\nthat could shout under water.'); await sleep(1.4);
    await foldBy(0, [-1, -1.3], 'Fold the corners in');
    await foldBy(1, [-.5, 1.3], 'Fold the top down');
    say('');
    await foldBy(2, [-1, -.3], 'Fold the sides in');
    await foldBy(3, [-.9, .95], 'Tuck in the chin');
    const a = { ...cam }, tall = innerHeight > innerWidth, b = { x: tall ? 5.7 : 4.6, y: 1.35, z: S.z - .4, tx: 0, ty: .8, tz: S.z + (tall ? .22 : -.05) }, i4 = model.steps.flatMap((s, i) => s.gesture === 4 ? [i] : []);
    say('Now bend her back.');
    const X = () => innerWidth / 2 + Math.min(150, innerWidth * .32);
    await gesture({ from: () => [X(), innerHeight * .40], to: () => [X(), innerHeight * .70], at: p => [X(), innerHeight * (.40 + .30 * p)], label: 'Press down along the middle',
      set: p => { for (const i of i4) fold[i] = p; S.y = p * .86; for (const k in b) cam[k] = a[k] + (b[k] - a[k]) * E.io(p); c.redraw(); } });
    snd.crease(); snd.drum(140, 90, .5);
    say('And lift the tail.');
    await foldBy(5, [0, -1.3], 'Pull the tail up'); snd.tear();
    await tell('It tore a little. She kept it.');
    say('She gave her an eye,\nto look for somebody.'); snd.phrase([4, 5, 7, 8], .2);
    await run(2.8, k => { mat.userData.u.uInk.value = k; }, E.lin); await sleep(1.2);
  }
  async function dive() {
    say('A whale can hear another whale\nfrom very, very far.'); swim.amp = 0; run(2, k => { swim.amp = k; });
    snd.drone(.8); await run(2.2, k => { S.y = .86 + k * .5; S.pitch = k * .3; }); 
    snd.whoosh(2, .5); run(1.7, k => { S.pitch = .3 - 1.45 * k; S.y = 1.36 - 5.4 * k * k; S.z -= .02 * k; }, E.in).then(() => {});
    await sleep(1.05); snd.splash(); drops.burst(S.x, S.z - .6, 3.4); snd.under(true, .5);
    await sleep(.8); await run(.9, k => { S.veil = k; });
    under(); await sleep(.3); say(''); await run(2.6, k => { S.veil = 1 - k; });
  }
  function under() {
    S.under = true; S.y = -7.6; S.x = 0; S.z = 62; S.pitch = 0; swim.amp = 1; c.ground.visible = false; sea.group.visible = true; S.follow = 1;
    Object.assign(cam, { x: 4.6, y: 1.5, z: 5.4, tx: -.3, ty: .1, tz: -1.9 }); S.deep = 1; S.lamp = 1.2; S.shade = 0;
    mat.userData.u.uInk.value = 1; for (let i = 0; i < fold.length; i++) fold[i] = 1; snd.under(true, .1); snd.drone(.9);
  }
  async function calls() {
    say('So she called.'); await sleep(.5);
    await sing('Draw her song. Press and slide'); say(''); to(cam, { x: 5.4, y: 2.6, z: 7.5, tz: -4 }, 5); await sleep(3.4);
    await tell('The dark had mountains in it.'); await tell('It did not have anybody.', .3);
    const f = sea.fish; f.position.set(-1.4, S.y + .3, S.z - 15); f.visible = true; sea.scare.value = 0;
    to(cam, { x: 3.4, y: 1.7, z: 6.6, tx: -.6, ty: .2, tz: -5 }, 3); say('She called louder.');
    await sing('Sing again'); await sleep(.85); snd.whoosh(1.4, .5); snd.phrase([8, 7, 8, 6, 8, 7], .07); await run(2.2, k => { sea.scare.value = k; }, E.out); f.visible = false;
    await tell('The small ones ran away.', .2);
    const p = sea.pod; p.position.set(-13, S.y + 3.0, S.z - 25); p.rotation.y = -.55; p.visible = true; const z0 = S.z; let on = true;
    c.onFrame(dt => { if (on) { p.position.z -= dt * 1.15; p.position.x += dt * .55; } });
    to(cam, { x: 3.6, y: .4, z: 6.2, tx: -2.4, ty: 1.1, tz: -6 }, 4); say('She called low,\nfrom the bottom of herself.');
    await sing('Sing low. Slide along the bottom', true); say(''); await sleep(1.6); snd.replay([{ y: .3, t: 0 }, { y: .55, t: .5 }, { y: .42, t: 1 }], 2.6, 0, .5, .2); snd.replay([{ y: .5, t: 0 }, { y: .75, t: .5 }, { y: .6, t: 1 }], 1.6, 1.6, 1, .12);
    sea.ping(p.position); await sleep(1.7);
    await tell('The big ones were with their mothers.', .4); await tell('They did not stop.', .8); on = false; p.visible = false;
  }
  async function answer() {
    say(''); snd.drone(.2); swim.rate = .55; await to(cam, { x: 2.3, y: -2.5, z: 4.6, tx: -.2, ty: 2.1, tz: -3.2 }, 4.5); run(3, k => { sea.roof.uMoon.value = k; }); await sleep(1.6);
    const blink = async (s = 1) => { snd.flash(); navigator.vibrate?.(60); await run(.35, k => { flashLight.material.opacity = k * s; }, E.out); await run(1.7, k => { flashLight.material.opacity = (1 - k) * s; }, E.io); };
    flashLight.scale.setScalar(4.6); c.pin = () => flashLight.position.set(S.x - .5, S.y + 17, S.z - 17);
    await blink(); say('Something flashed.'); await sleep(2.6); await tell('Once. Far above everything.');
    await tell('It was not a whale.', .5);
    snd.phrase([0, 2, 4, 3], .4); await tell('If she had read the letter,\nshe would have known.', 1.2);
    say('Go and see.'); const y0 = S.y, c0 = { ...cam }, c1 = { x: 2.0, y: -4.4, z: 3.0, tx: 0, ty: 2.4, tz: -.4 };
    await gesture({ from: () => [innerWidth / 2, innerHeight * .8], to: () => [innerWidth / 2, innerHeight * .3], at: p => [innerWidth / 2, innerHeight * (.8 - .5 * p)], label: 'Drag up. Swim', set: p => { S.y = y0 + (-2.6 - y0) * p; S.pitch = p * 1.12; swim.rate = .6 + p * 1.6; for (const k in c1) cam[k] = c0[k] + (c1[k] - c0[k]) * p; } });
    snd.whoosh(2.4, .8); run(1.2, k => { S.y = -2.6 + 1.6 * k; }, E.in); await run(.9, k => { S.veil = k; }, E.in); c.pin = null; flashLight.material.opacity = 0;
  }
  async function breach() {
    say(''); S.under = false; S.deep = 0; S.follow = 0; sea.group.visible = false; c.ground.visible = true; gu.uRise.value = 0; gu.uLine.value = 0; sky.group.visible = true; sky.u.uA.value = 1; S.z = LINE_Z; S.x = 0; S.y = -3.4; S.pitch = 1.35; S.yaw = -1.0; S.spread = 5; S.lamp = 1.75; S.shade = 0; gu.uFlood.value = 400; Object.assign(S, { sunX: 5, sunY: 7, sunZ: 5 });
    Object.assign(cam, { x: 5.0, y: 1.5, z: LINE_Z + 7.0, tx: -.9, ty: 3.75, tz: LINE_Z - 1 }); camera.position.set(cam.x, cam.y, cam.z);
    const f = new THREE.Vector3(cam.tx - cam.x, cam.ty - cam.y, cam.tz - cam.z).normalize(), right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, f), wide = innerWidth > innerHeight;
    const base = new THREE.Vector3(cam.x, cam.y, cam.z);
    songs.slice(-3).forEach((s, i) => { const o = wide ? [[-40, 12], [38, 17], [43, -5]][i] : [[-13, 30], [13, 37], [-8, 46]][i]; sky.constellation(s.shape, base.clone().addScaledVector(f, 100).addScaledVector(right, o[0]).addScaledVector(up, o[1]), right, up, wide ? 10 : 8.5); });
    const mp = base.clone().addScaledVector(f, 108).addScaledVector(up, wide ? -4 : 0); sky.moon.position.copy(mp); sky.moon.scale.setScalar(wide ? 21.5 : 21); sky.moon.lookAt(base); const md = new THREE.Vector2(f.x, f.z).normalize(); gu.uMoon.value.set(md.x, md.y, 0, 1);
    await run(.5, k => { S.veil = 1 - k; }, E.out);
    snd.under(false, .15); snd.splash(); drops.burst(S.x, S.z, 8.5); drops.burst(S.x, S.z, 5.5); snd.drone(.35); swim.rate = .45;
    const T = calm ? 9 : 11; const fly = run(T, k => { const h = 4 * k * (1 - k); S.y = -3.4 + 7.5 * Math.pow(h, .55); S.pitch = 1.35 - 2.35 * E.io(k); S.x = .9 - 3.2 * k; S.roll = Math.sin(k * 3.14) * .28; }, E.lin);
    await sleep(1.7); songs.slice(-3).forEach((s, i) => { snd.replay(s.pts, 3.6, i * .5, [1, 2, 1.5][i], .17); run(3.4, k => sky.songs[i](k), E.io); }); snd.phrase([0, 2, 4, 5, 7, 8], .42);
    say('Every song she sang\nwas still up there.'); 
    flashLight.scale.setScalar(3.4); const A = base.clone().addScaledVector(f, 90).addScaledVector(right, wide ? -52 : -26).addScaledVector(up, wide ? 27 : 36), B = base.clone().addScaledVector(f, 90).addScaledVector(right, wide ? 52 : 26).addScaledVector(up, wide ? 34 : 40);
    run(13, k => { flashLight.position.lerpVectors(A, B, k); flashLight.material.opacity = Math.min(1, k * 8, (1 - k) * 8) * (.35 + .65 * Math.pow(Math.max(0, Math.sin(k * 26)), 6)); }, E.lin);
    await fly; snd.splash(); drops.burst(S.x, S.z, 5); await sleep(1.6);
    await tell('Then the bell rang for lights out.', .5); await tell('She was not angry any more. She was tired.', .6);
    say('Next: she buries it, and it grows.'); snd.phrase([0, 2, null, 4, null, 7], .4); await sleep(1.4);
    await ask('Tell it again', true); location.hash = ''; location.reload();
  }
  return [boarding, foldWhale, dive, calls, answer, breach];
}
