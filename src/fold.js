// One continuous sheet, folded by real crease lines.
// Every fold reflects/rotates the part of the *already folded* sheet lying on one side of a line.
// Crease lines are found up front so topology never changes; each frame only re-evaluates points.
import * as THREE from 'three';

export const W = 2, H = 2.6;
const ease = t => t * t * (3 - 2 * t);

// line: point a + direction d (folded space). The side to the LEFT of d moves. dir +1 folds toward viewer.
export const SOLDIER = [
  { id: 'cornerL', gesture: 0, a: [-1, .3], d: [1, 1], dir: 1 },
  { id: 'cornerR', gesture: 1, a: [0, 1.3], d: [1, -1], dir: 1 },
  { id: 'sideL', gesture: 2, a: [-.5, 0], d: [0, 1], dir: 1 },
  { id: 'sideR', gesture: 3, a: [.5, 0], d: [0, -1], dir: 1 },
  { id: 'lapelL', gesture: 4, a: [-.36, .75], d: [-.36, .8], dir: 1, only: 'sideL', flip: true },
  { id: 'lapelR', gesture: 4, a: [.36, .75], d: [.36, .8], dir: 1, only: 'sideR' },
  { id: 'spineL', gesture: 5, a: [0, 0], d: [0, 1], dir: -1, angle: .46, stiff: true, zero: true },
  { id: 'spineR', gesture: 5, a: [0, 0], d: [0, -1], dir: -1, angle: .46, stiff: true, zero: true },
].map(line);

// The whale. Its back is the sheet's centre crease, belly open. A strip of the letter shows along its spine.
// 'half' only marks left and right. The tail is evaluated before the spine because each half hinges in its own flank.
const A = Math.tan(Math.PI / 8);
export const WHALE = [
  { id: 'half', gesture: -1, a: [0, 0], d: [0, 1], dir: 1, angle: 0, stiff: true, zero: true },
  { id: 'cornL', gesture: 0, a: [0, -1.3], d: [1, -1], dir: 1, flip: true, only: 'half' },
  { id: 'cornR', gesture: 0, a: [0, -1.3], d: [1, 1], dir: 1, flip: true, not: 'half' },
  { id: 'head', gesture: 1, a: [0, .95], d: [-1, 0], dir: 1, flip: true },
  { id: 'slimL', gesture: 2, a: [0, -1.3], d: [-A, 1], dir: 1, only: 'half' },
  { id: 'slimR', gesture: 2, a: [0, -1.3], d: [A, 1], dir: 1, flip: true, not: 'half' },
  { id: 'chinL', gesture: 3, a: [-.98, .52], d: [.40, .43], dir: 1, only: 'half' },
  { id: 'chinR', gesture: 3, a: [.98, .52], d: [-.40, .43], dir: 1, flip: true, not: 'half' },
  { id: 'tailL', gesture: 5, a: [0, -.85], d: [.609, -.793], dir: -1, angle: 2.45, stiff: true, flip: true, only: 'half' },
  { id: 'tailR', gesture: 5, a: [0, -.85], d: [-.609, -.793], dir: -1, angle: 2.45, stiff: true, not: 'half' },
  { id: 'backL', gesture: 4, a: [0, 0], d: [0, 1], dir: -1, angle: 1.2, stiff: true, zero: true, whole: true, only: 'half' },
  { id: 'backR', gesture: 4, a: [0, 0], d: [0, -1], dir: -1, angle: 1.2, stiff: true, zero: true, whole: true, not: 'half' },
].map(line);

function line(s) {
  s = { ...s }; const l = Math.hypot(...s.d); s.d = [s.d[0] / l, s.d[1] / l];
  s.m = [-s.d[1], s.d[0]]; if (s.flip) s.m = [-s.m[0], -s.m[1]];
  s.angle ??= Math.PI; return s;
}

function clip(poly, f) { // keep f >= 0
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length], fa = f(A), fb = f(B);
    if (fa >= -1e-9) out.push(A); // points exactly on a crease belong to both sides
    if ((fa > 1e-9 && fb < -1e-9) || (fa < -1e-9 && fb > 1e-9)) {
      const k = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k]);
    }
  }
  return out;
}
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
const centroid = p => [p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length];

const tmp = [0, 0, 0];
function bend(p, st, t, curl) {
  if (t <= 0) return p;
  const s = (p[0] - st.a[0]) * st.m[0] + (p[1] - st.a[1]) * st.m[1];
  const h = p[2] - st.za, sg = st.dir;
  const c = st.stiff ? 0 : curl * Math.sin(Math.PI * t), L = st.len;
  const th0 = Math.max(0, st.angle * t - .5 * c), k = c / L;
  const S = st.stiff ? s : Math.max(s, 0), th = th0 + k * S;
  let X, Z;
  if (k > 1e-4) { X = (Math.sin(th) - Math.sin(th0)) / k; Z = (Math.cos(th0) - Math.cos(th)) / k; }
  else { X = S * Math.cos(th0); Z = S * Math.sin(th0); }
  X -= sg * h * Math.sin(th); Z = sg * Z + h * Math.cos(th);
  p[0] += st.m[0] * (X - s); p[1] += st.m[1] * (X - s); p[2] = st.za + Z;
  return p;
}

export function buildModel(stepsIn, { eps: EPS = .0045 } = {}) {
  const steps = stepsIn.map(s => ({ ...s, za: 0, len: 1 }));
  let faces = [{ poly: [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]], moves: [] }];
  const creases = steps.map(() => []);
  const at = (f, v, n = steps.length) => { const p = [v[0], v[1], 0]; for (let k = 0; k < n; k++) if (f.moves[k]) bend(p, steps[k], 1, 0); return p; };
  steps.forEach((st, k) => {
    const side = f => v => { const p = at(f, v, k); return (p[0] - st.a[0]) * st.m[0] + (p[1] - st.a[1]) * st.m[1]; };
    const next = [];
    for (const f of faces) {
      const has = id => f.moves[steps.findIndex(s => s.id === id)];
      const ok = (!st.only || has(st.only)) && (!st.not || !has(st.not));
      if (!ok || st.whole) { next.push({ poly: f.poly, moves: [...f.moves, ok] }); continue; }
      const g = side(f), pos = clip(f.poly, g), neg = clip(f.poly, v => -g(v));
      const ap = pos.length > 2 ? area(pos) : 0, an = neg.length > 2 ? area(neg) : 0;
      if (ap > 1e-6) next.push({ poly: pos, moves: [...f.moves, true] });
      if (an > 1e-6) next.push({ poly: neg, moves: [...f.moves, false] });
      if (ap > 1e-6 && an > 1e-6) {
        const e = pos.filter(v => Math.abs(g(v)) < 1e-6); if (e.length > 1) creases[k].push([e[0], e[e.length - 1]]);
      }
    }
    faces = next;
    let top = -9, bot = 9, mt = -9, mb = 9, len = .01;
    for (const f of faces) { const z = at(f, centroid(f.poly), k)[2]; if (f.moves[k]) { mt = Math.max(mt, z); mb = Math.min(mb, z); for (const v of f.poly) len = Math.max(len, side(f)(v)); } else if (!(st.only && !f.moves[steps.findIndex(s => s.id === st.only)]) && !(st.not && f.moves[steps.findIndex(s => s.id === st.not)])) { top = Math.max(top, z); bot = Math.min(bot, z); } }
    if (top < -8) top = bot = 0;
    st.len = len;
    st.za = st.zero ? 0 : st.dir > 0 ? (top + EPS + mt) / 2 : (bot - EPS + mb) / 2;
  });
  const nFlat = steps.findIndex(s => s.stiff && s.angle); // the drawing lives on the flat-folded figure
  const flat = faces.map(f => ({ up: f.moves.slice(0, nFlat).filter((m, k) => m && steps[k].angle).length % 2 === 0 }));
  const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  function geometry(cell) {
    const pos = [], uv = [], ink = [], idx = [], ref = [];
    faces.forEach((f, fi) => {
      const map = new Map(), cells = [];
      if (cell) {
        const nx = Math.round(W / cell), ny = Math.round(H / cell);
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const x0 = -W / 2 + i * W / nx, x1 = x0 + W / nx, y0 = -H / 2 + j * H / ny, y1 = y0 + H / ny;
          let p = clip(f.poly, v => v[0] - x0); p = p.length > 2 ? clip(p, v => x1 - v[0]) : p;
          p = p.length > 2 ? clip(p, v => v[1] - y0) : p; p = p.length > 2 ? clip(p, v => y1 - v[1]) : p;
          if (p.length > 2 && area(p) > 1e-7) cells.push(p);
        }
      } else cells.push(f.poly);
      for (const p of cells) {
        const flag = flat[fi].up ? 1 : -1; // the drawing goes on whichever face ends up outward; covered layers never show
        const ids = p.map(v => {
          const key = v[0].toFixed(5) + ',' + v[1].toFixed(5) + flag;
          let id = map.get(key);
          if (id === undefined) {
            id = pos.length / 3; map.set(key, id); pos.push(v[0], v[1], 0); uv.push(v[0] / W + .5, v[1] / H + .5);
            const q = at(f, v, nFlat); ink.push(q[0], q[1], flag); ref.push({ v, moves: f.moves });
          }
          return id;
        });
        for (let i = 1; i < ids.length - 1; i++) idx.push(ids[0], ids[i], ids[i + 1]);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aInk', new THREE.Float32BufferAttribute(ink, 3));
    g.setIndex(idx); g.userData.ref = ref; g.computeVertexNormals();
    return g;
  }
  function point(ref, t, sag, out = tmp) {
    const v = ref.v; out[0] = v[0]; out[1] = v[1];
    out[2] = sag * ((1 + Math.cos(v[0] * 2.2 + v[1] * .9 + 2.6)) * .15 + v[1] * v[1] * .06);
    for (let k = 0; k < steps.length; k++) if (ref.moves[k]) bend(out, steps[k], ease(t[k]), 1.35);
    return out;
  }
  function update(geo, t, sag = 0, post) {
    const P = geo.attributes.position, ref = geo.userData.ref;
    for (let i = 0; i < ref.length; i++) { point(ref[i], t, sag); if (post) post(tmp); P.setXYZ(i, tmp[0], tmp[1], tmp[2]); }
    P.needsUpdate = true; geo.computeVertexNormals();
  }
  // where a given spot of the sheet is, for drag handles
  function track(v, t) {
    const f = faces.find(f => { const c = centroid(f.poly), q = [v[0] + (c[0] - v[0]) * .02, v[1] + (c[1] - v[1]) * .02]; return inside(q, f.poly); }) || faces[0];
    return point({ v, moves: f.moves }, t, 0, [0, 0, 0]);
  }
  return { steps, faces, creases, geometry, update, track };
}
