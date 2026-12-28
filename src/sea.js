// The bottom of the ink. Nothing down here is lit. You only see what her voice touches.
import * as THREE from 'three';
import { rng } from './textures.js';

export const SURFACE = 0, FLOOR = -15;
const N = 8;

const COMMON = /* glsl */`
varying vec3 vP; varying vec2 vT; uniform float uT;
float h1(float n){return fract(sin(n*91.7)*43758.5);}`;
const FRAG = /* glsl */`
uniform vec4 uP[${N}]; uniform vec3 uPaper,uNight; uniform float uRuled,uBase,uGain; ${COMMON}
void main(){
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); float li=abs(dot(n,normalize(vec3(.35,.72,.6)))); li=.10+.90*li*li;
  float glow=0.,front=0.;
  for(int i=0;i<${N};i++){ float age=uT-uP[i].w; if(age<0.||age>14.) continue;
    float d=distance(vP,uP[i].xyz), r=age*13., fall=exp(-d*.022);
    front+=exp(-pow((d-r)/.75,2.))*fall; glow+=step(d,r)*exp(-(r-d)*.045)*fall; }
  glow=1.-exp(-glow*.75);
  float cam=distance(vP,cameraPosition), far=exp(-cam*.027);
  float y=vP.y/.62, f=fwidth(y), ln=(1.-smoothstep(.03,.03+f*1.5,abs(fract(y)-.5)))*(1.-smoothstep(.2,.7,f));
  float a=glow*uGain; vec3 tint=mix(vec3(.10,.20,.48),uPaper,smoothstep(.05,.95,li*(.35+a)*far*1.5));
  vec3 c=tint*li*(uBase+a)*far;
  c+=vec3(.30,.50,1.)*ln*uRuled*(glow*.42+min(front,1.)*1.1)*far;
  c+=vec3(.55,.75,1.)*min(front,1.3)*.62*far*(.25+.75*li);
  gl_FragColor=vec4(uNight+c,1.);
  #include <colorspace_fragment>
}`;

export function makeSea(whaleGeo, small) {
  const g = new THREE.Group(); g.visible = false;
  const shared = { uT: { value: 0 }, uP: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, -99)) }, uNight: { value: new THREE.Color('#070b15') } };
  const make = (body, attrs = '', { ruled = 0, base = .012, gain = 1, paper = '#f6efdf', extra = {} } = {}) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...shared, uPaper: { value: new THREE.Color(paper) }, uRuled: { value: ruled }, uBase: { value: base }, uGain: { value: gain }, ...extra },
    vertexShader: `${COMMON} ${attrs}\nvoid main(){ vec3 p=position; vT=uv; mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=modelMatrix*instanceMatrix;\n#endif\n${body}\nvec4 w=M*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: FRAG });

  // drowned mountains
  const n = small ? 70 : 100, S = 210, r = rng(808), pos = [], uv = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const c = S / n, x = (i / n - .5) * S + (r() - .5) * c * .8, z = (j / n - .5) * S + (r() - .5) * c * .8, a = Math.max(0, Math.abs(x) - 7);
    const ridge = Math.abs(Math.sin(x * .13 + z * .06) + Math.sin(z * .16 - x * .05)) * 3.4;
    pos.push(x, FLOOR + Math.min(1, a / 16) * (ridge + r() * 3.6 + a * .07) + r() * .5, z); uv.push(0, 0);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; (i + j) % 2 ? idx.push(a, c, b, b, c, d) : idx.push(a, c, d, a, d, b); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx);
  g.add(new THREE.Mesh(tg, make('', '', { ruled: 1 })));

  const O = new THREE.Object3D(), inst = (geo, mat, count, place) => { const m = new THREE.InstancedMesh(geo, mat, count); for (let i = 0; i < count; i++) { O.scale.setScalar(1); place(O, i); O.updateMatrix(); m.setMatrixAt(i, O.matrix); } m.frustumCulled = false; g.add(m); return m; };
  const q = rng(515);
  // weed: strips of paper folded like a fan
  const weed = new THREE.PlaneGeometry(.42, 6, 1, 9); { const P = weed.attributes.position; for (let i = 0; i < P.count; i++) { const k = Math.round((P.getY(i) + 3) / 6 * 9); P.setZ(i, k % 2 ? .2 : -.2); P.setY(i, P.getY(i) + 3); P.setX(i, P.getX(i) * (1 - k * .07)); } }
  inst(weed, make('float k=position.y/6.; vec3 o=instanceMatrix[3].xyz; p.x+=sin(uT*.8+o.x+k*2.6)*k*k*1.1; p.z+=cos(uT*.6+o.z+k*2.)*k*.4;'), small ? 170 : 300, o => { const s = q() < .5 ? -1 : 1; o.position.set(s * (3 + q() * 16), FLOOR + .1 + Math.max(0, 0), (q() - .5) * 190); o.rotation.set(0, q() * 6.3, 0); o.scale.setScalar(.45 + q() * .9); });
  // the letters from the war, still sinking
  const page = new THREE.PlaneGeometry(.62, .8, 1, 2); { const P = page.attributes.position; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i)) < .1) P.setZ(i, .12); }
  inst(page, make(`vec3 o=instanceMatrix[3].xyz; float s=h1(o.x+o.z); float a=uT*(.25+s*.4)+s*20.; p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz; p.xy=mat2(cos(a*.6),sin(a*.6),-sin(a*.6),cos(a*.6))*p.xy;
    M=modelMatrix; p+=vec3(o.x+sin(a)*.7,${FLOOR.toFixed(1)}+mod(o.y-uT*(.12+s*.14),15.),o.z);`, '', { base: .03 }), small ? 260 : 460, o => { o.position.set((q() - .5) * 46, q() * 15, (q() - .5) * 190); });
  // small fish: one fold down the back, a tail
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([0, .02, -.36, -.07, -.12, 0, 0, .10, .06, 0, .02, -.36, 0, .10, .06, .07, -.12, 0, -.07, -.12, 0, 0, 0, .26, 0, .10, .06, .07, -.12, 0, 0, .10, .06, 0, 0, .26, 0, 0, .22, 0, .14, .42, 0, -.12, .42], 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(30), 2));
  const scare = { value: 0 };
  const fish = inst(fg, make(`vec3 o=instanceMatrix[3].xyz; float s=h1(o.x*3.+o.y); p.x+=sin(uT*(9.+uScare*14.)+s*30.+p.z*5.)*.10*smoothstep(-.2,.4,p.z);
    float a=(o.x>0.?-1.:1.)*uScare*1.25; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p*=1.5+s;
    M=modelMatrix; vec3 c=o+vec3(sin(uT*.5+s*6.)*.35,sin(uT*.7+s*9.)*.3,cos(uT*.4+s*7.)*.35); c+=normalize(o+vec3(0.,.4,-.6))*uScare*uScare*(26.+s*16.); p+=c;`, 'uniform float uScare;', { gain: 1.5, base: .02, extra: { uScare: scare } }), small ? 190 : 340, o => { const a = q() * 6.28, b = Math.acos(q() * 2 - 1), R = Math.cbrt(q()); o.position.set(Math.sin(b) * Math.cos(a) * R * 5.5, Math.cos(b) * R * 2.6, Math.sin(b) * Math.sin(a) * R * 4); });
  fish.visible = false;
  // the others: mothers, and their calves beside them
  const pod = new THREE.Group(), podM = make('p.z+=sin(uT*1.1-position.y*1.5+modelMatrix[3].x)*.10*(1.2-position.y);', '', { gain: 1.35, base: .0 }), pg = whaleGeo.clone();
  for (const [x, y, z, s] of [[0, 0, 0, 4.6], [5.4, -2.0, 1.2, 1.7], [-13, 3.4, -13, 4.2], [-7.6, 2.2, -14, 1.5], [16, 4.0, -17, 5.0], [21.5, 2.2, -16, 1.8]]) { const m = new THREE.Mesh(pg, podM), h = new THREE.Group(); m.rotation.x = -Math.PI / 2; m.frustumCulled = false; h.add(m); h.position.set(x, y, z); h.scale.setScalar(s); pod.add(h); }
  pod.visible = false; g.add(pod);
  // the underside of the surface
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...shared, uMoon: { value: 0 }, uC: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vP; uniform float uT,uMoon; uniform vec3 uC;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){ vec2 q=vP.xz*.62; float n=v(q+vec2(v(q*1.3+uT*.25),v(q*1.1-uT*.2))*1.7+uT*.1); float c=pow(1.-abs(n-.5)*2.,18.); float d=distance(vP.xz,uC.xz); float m=exp(-d*d*.006);
      gl_FragColor=vec4(vec3(.42,.62,.95)*(c*.55+.07)*m*uMoon,1.); }` }));
  roof.rotation.x = -Math.PI / 2; roof.position.y = SURFACE; g.add(roof);
  let k = 0;
  return { group: g, fish, pod, roof: roof.material.uniforms, scare, shared, ping: v => { shared.uP.value[k++ % N].set(v.x, v.y, v.z, shared.uT.value); } };
}

export function makeSky(small) {
  const g = new THREE.Group(), r = rng(2030), n = small ? 1500 : 2800, p = [], s = []; g.visible = false;
  for (let i = 0; i < n; i++) { const a = r() * 6.283, y = Math.pow(r(), .8) * .98 + .01, c = Math.sqrt(1 - y * y); p.push(Math.cos(a) * c * 120, y * 120, Math.sin(a) * c * 120); s.push(.5 + Math.pow(r(), 6) * 2.6); }
  const u = { uA: { value: 0 }, uT: { value: 0 }, uPx: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute float aS; uniform float uT,uPx; varying float vA; void main(){ vA=.55+.45*sin(uT*(1.+aS)+position.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(1.7+aS*2.1)*uPx; }', fragmentShader: 'uniform float uA; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.96,.88,smoothstep(.5,.1,d)*vA*uA); }' });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; g.add(pts);
  // the moon is a disc of paper too
  const mc = document.createElement('canvas'); mc.width = mc.height = 1024; const x = mc.getContext('2d'), R2 = 500; x.beginPath(); for (let i = 0; i <= 220; i++) { const a = i / 220 * 6.2832, q = R2 - r() * 5; x.lineTo(512 + Math.cos(a) * q, 512 + Math.sin(a) * q); } x.closePath(); x.clip();
  const gr = x.createRadialGradient(420, 380, 60, 512, 512, 520); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(.7, '#f6ecd6'); gr.addColorStop(1, '#dccdb0'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 26; i++) { const px = r() * 1024, py = r() * 1024, q = 20 + r() * r() * 150, k = x.createRadialGradient(px, py, 0, px, py, q); k.addColorStop(0, 'rgba(150,132,104,.05)'); k.addColorStop(.82, 'rgba(150,132,104,.20)'); k.addColorStop(.92, 'rgba(120,104,82,.30)'); k.addColorStop(1, 'rgba(120,104,82,0)'); x.fillStyle = k; x.fillRect(px - q, py - q, q * 2, q * 2); }
  x.strokeStyle = 'rgba(80,110,160,.16)'; x.lineWidth = 3; for (let y = 40; y < 1024; y += 62) { x.beginPath(); x.moveTo(0, y); x.lineTo(1024, y + 6); x.stroke(); }
  x.strokeStyle = 'rgba(110,95,72,.22)'; x.lineWidth = 3; for (const l of [[0, 300, 1024, 700], [330, 0, 610, 1024], [0, 820, 1024, 250]]) { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); }
  const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace; const moon = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ map: mt, transparent: true, fog: false })); moon.renderOrder = 1; g.add(moon);
  const hc = document.createElement('canvas'); hc.width = hc.height = 256; const hx = hc.getContext('2d'), hg = hx.createRadialGradient(128, 128, 40, 128, 128, 128); hg.addColorStop(0, 'rgba(255,238,205,.55)'); hg.addColorStop(.35, 'rgba(255,232,190,.17)'); hg.addColorStop(1, 'rgba(255,232,190,0)'); hx.fillStyle = hg; hx.fillRect(0, 0, 256, 256);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.z = -.1; moon.add(halo);
  const songs = [];
  // A song she sang becomes a constellation. pts: [x,y] in -1..1
  function constellation(list, center, right, up, size) {
    const step = Math.max(1, Math.floor(list.length / 9)), keep = list.filter((_, i) => i % step === 0 || i === list.length - 1), P = [], S = [];
    keep.forEach(([x, y], i) => { const v = center.clone().addScaledVector(right, x * size).addScaledVector(up, y * size); P.push(v.x, v.y, v.z); S.push(i % 3 ? 2.2 : 3.4); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lg.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
    const lm = new THREE.LineBasicMaterial({ color: '#fff3da', transparent: true, opacity: 0, fog: false }), ln = new THREE.Line(lg, lm), st = new THREE.Points(lg, mat.clone()); st.material.uniforms.uA = { value: 0 }; st.material.uniforms.uT = u.uT; st.material.uniforms.uPx = u.uPx;
    ln.frustumCulled = st.frustumCulled = false; g.add(ln, st); const total = keep.length; lg.setDrawRange(0, 0);
    songs.push(k => { lg.setDrawRange(0, Math.ceil(total * k)); lm.opacity = .5 * Math.min(1, k * 2); st.material.uniforms.uA.value = Math.min(1, k * 2); });
  }
  return { group: g, u, songs, constellation, moon };
}
