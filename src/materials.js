import * as THREE from 'three';

const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.22;}`;

// Every soldier stands up from lying flat, hinged at his feet, then walks with a paper waddle.
const ARMY_V = /* glsl */`
attribute vec3 aSol; // delay, seed, letter tint
uniform float uRise,uFall,uStep,uGo,uMove,uTremble;
varying float vSeed;
vec3 armyRot(vec3 p,bool pt){
  float t=clamp((uRise*1.35-aSol.x)/.35,0.,1.); float up=1.-pow(1.-t,3.)+sin(t*3.1416)*.10*(1.-t)*2.;
  float d=clamp((uFall*1.35-aSol.x)/.35,0.,1.); up*=1.-d*d;
  float a=(1.-up)*-1.5533;
  if(pt)p.z=mix(p.z*.12+.03,p.z,clamp(up,0.,1.));
  float w=uStep+aSol.y*1.7; float r=sin(w)*.10*uGo+sin(w*9.)*.012*uTremble;
  if(pt)p.y+=1.3;
  p.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*p.xy;
  if(pt)p.y+=abs(cos(w))*.13*uGo;
  p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;
  if(pt){p.z+=uMove; p.y+=.02;}
  return p;}`;

export function paperMaterial({ letter, crease, ink }, army) {
  const u = { uInk: { value: 0 }, uCrease: { value: crease || null }, uInkMap: { value: ink }, uLetterAmt: { value: 1 }, uBackLetter: { value: 0 },
    ...(army || {}) };
  const m = new THREE.MeshStandardMaterial({ color: '#fbf6ea', roughness: .95, side: THREE.DoubleSide, map: letter });
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aInk; varying vec3 vInk; ${army ? ARMY_V : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvInk=aInk;${army ? 'vSeed=aSol.y;transformed=armyRot(transformed,true);' : ''}`);
    if (army) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=armyRot(objectNormal,false);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vInk; uniform float uInk,uLetterAmt,uBackLetter; uniform sampler2D uInkMap${crease ? ',uCrease' : ''}; ${army ? 'varying float vSeed;' : ''} ${NOISE}`)
      .replace('#include <map_fragment>', /* glsl */`
      float side=gl_FrontFacing?1.:-1.;
      vec3 let=texture2D(map,side>0.?vMapUv:vec2(1.-vMapUv.x,vMapUv.y)).rgb;
      float show=side>0.?uLetterAmt:uBackLetter;
      diffuseColor.rgb*=mix(vec3(1.),let,show);
      float fib=fbm(vMapUv*vec2(150.,190.)); float cloud=fbm(vMapUv*6.);
      diffuseColor.rgb*=.955+.05*fib+.03*cloud;
      ${army ? 'diffuseColor.rgb*=.93+.09*fract(vSeed*7.13);' : ''}
      ${crease ? 'float cr=texture2D(uCrease,vMapUv).r; diffuseColor.rgb*=1.+(cr-.502)*.55;' : ''}
      if(abs(vInk.z)>.99 && vInk.z*side>0.){
        vec4 k=texture2D(uInkMap,vec2(vInk.x*.5+.5,vInk.y/2.8+.5));
        float rev=smoothstep(0.,.10,uInk*1.35-(1.3-vInk.y)/2.6-.16*vn(vInk.xy*9.));
        diffuseColor.rgb=mix(diffuseColor.rgb,k.rgb,k.a*rev*(.80+.2*fib));
      }`);
  };
  m.userData.u = u;
  return m;
}

export function armyDepth(army) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, army);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${ARMY_V}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed=aSol.y;transformed=armyRot(transformed,true);'); };
  return m;
}

// The desk is a page of a school exercise book. The mountains are the same page, folding up.
export function groundMaterial() {
  const u = { uRise: { value: 0 }, uFlood: { value: 0 }, uLine: { value: 0 }, uTime: { value: 0 }, uLineZ: { value: 0 }, uMoon: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const m = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 1, flatShading: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aHill; uniform float uRise; varying vec3 vW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float gr=clamp(uRise*1.6-length(position.xz-vec2(0.,12.))/110.,0.,1.); gr=1.-pow(1.-gr,3.);
        transformed.y+=aHill*gr; vW=transformed;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uFlood,uLine,uTime,uLineZ; uniform vec4 uMoon; ${NOISE}
      vec3 inkGlow=vec3(0.);
      float rule(float v,float w){float d=abs(fract(v-.5)-.5);float f=fwidth(v);return (1.-smoothstep(w,w+f*1.4,d))*(1.-smoothstep(.12,.45,f));}`)
      .replace('#include <map_fragment>', /* glsl */`
        diffuseColor.rgb*=.95+.05*fbm(vW.xz*34.)+.05*fbm(vW.xz*1.3);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.42,.62),rule(vW.z/.62,.012)*.34);
        float ld=abs(vW.z-uLineZ+.10*(vn(vec2(vW.x*.35,2.))-.5)); float lr=1.-smoothstep(.10,.13+fwidth(vW.z),ld);
        lr*=step(abs(vW.x),uLine*60.)*(.72+.28*fbm(vW.xz*vec2(5.,40.)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.035,.02),lr*.92);
        float r=length(vW.xz-vec2(0.,uLineZ)); float e=uFlood-(fbm(vW.xz*.42)*3.4+fbm(vW.xz*2.4)*.7);
        float wet=smoothstep(0.,.12,e-r);
        float halo=smoothstep(1.5,0.,r-e)*(1.-wet)*step(.01,uFlood);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.-halo*.32),vec3(.006,.010,.022),wet);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(1.,.5,wet);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {vec2 q=vW.xz*vec2(.55,1.5)+vec2(uTime*.10,uTime*.16); float n=fbm(q+fbm(q*.7-uTime*.08)*1.6);
        float ff=1.-smoothstep(.15,.6,fwidth(q.y)); float rip=pow(1.-abs(n-.5)*2.,14.); inkGlow=vec3(.0030,.0048,.0108)+rip*vec3(.030,.055,.105)*ff;
        vec2 md=normalize(vW.xz-cameraPosition.xz); float al=max(0.,dot(md,uMoon.xy)); float dist=length(vW.xz-cameraPosition.xz);
        float gl=smoothstep(.42,.72,fbm(vec2(dot(vW.xz,vec2(uMoon.y,-uMoon.x))*.9,dot(vW.xz,uMoon.xy)*3.2-uTime*.9)));
        inkGlow+=uMoon.w*vec3(1.,.86,.62)*(pow(al,420.)*(.10+gl*.75)+pow(al,50.)*gl*.09)*(1.-exp(-dist*.12));}`)
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,inkGlow,wet);\n#include <opaque_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(wet>.01){vec2 q=vW.xz*vec2(1.6,3.2)+uTime*.25;vec3 wn=normalize(vec3((vn(q)-.5)*.10,1.,(vn(q+9.)-.5)*.10));normal=normalize(mix(normal,(viewMatrix*vec4(wn,0.)).xyz,wet));}`);
  };
  m.userData.u = u;
  return m;
}
