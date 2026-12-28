import * as THREE from 'three';
import { groundMaterial, paperMaterial, armyDepth } from './materials.js';
import { rng } from './textures.js';

export const LINE_Z = 16; // the red margin line, halfway between the two armies

export function makeGround(small) {
  const n = small ? 90 : 130, size = 230, r = rng(4242), pos = [], hill = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const edge = i === 0 || j === 0 || i === n || j === n, g = size / n;
    const x = (i / n - .5) * size + (edge ? 0 : (r() - .5) * g * .75), z = (j / n - .5) * size + LINE_Z + (edge ? 0 : (r() - .5) * g * .75);
    const dx = Math.max(0, Math.abs(x) - 27) , dz = Math.max(0, Math.abs(z - LINE_Z) - 48), d = Math.hypot(dx, dz);
    const k = Math.min(1, d / 26); pos.push(x, 0, z);
    const ridge = Math.abs(Math.sin(x * .11 + z * .05) + Math.sin(z * .13 - x * .04)) * 5.5;
    hill.push(d > 0 ? k * k * (4 + ridge + r() * 8) : 0);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; (i + j) % 2 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aHill', new THREE.Float32BufferAttribute(hill, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial()); m.receiveShadow = true; m.frustumCulled = false; m.material.userData.u.uLineZ.value = LINE_Z;
  return m;
}

export function makeArmy(geo, maps, facing, cols, rows) {
  const u = { uRise: { value: 0 }, uFall: { value: 0 }, uStep: { value: 0 }, uGo: { value: 0 }, uMove: { value: 0 }, uTremble: { value: 0 } };
  const g = geo.clone(), r = rng(facing > 0 ? 99 : 1234), list = [], dz = 2.05, dx = 1.62;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * dx + (j % 2) * .5 * dx - .25 * dx, back = j * dz;
    const z = facing > 0 ? -3.6 - back : 2 * LINE_Z + back;
    const q = Math.hypot(x, back) / Math.hypot(cols * dx / 2, rows * dz);
    list.push([x + (r() - .5) * .22, z + (r() - .5) * .25, (r() - .5) * .16, q, r()]);
  }
  const mat = paperMaterial(maps, u), im = new THREE.InstancedMesh(g, mat, list.length), sol = new Float32Array(list.length * 3), o = new THREE.Object3D();
  list.forEach(([x, z, a, q, s], i) => { o.position.set(x, 0, z); o.rotation.y = (facing > 0 ? 0 : Math.PI) + a; o.scale.setScalar(.93 + s * .12); o.updateMatrix(); im.setMatrixAt(i, o.matrix); sol.set([q, s, 0], i * 3); });
  g.setAttribute('aSol', new THREE.InstancedBufferAttribute(sol, 3));
  im.customDepthMaterial = armyDepth(u); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.visible = false;
  return { mesh: im, u, mu: mat.userData.u };
}
