/* Shader snippets shared by everything outdoors: the same sun, sky and haze. */
import * as THREE from 'three';
export const SUN = { dir: new THREE.Vector3(-0.35, 0.72, 0.6).normalize(), color: new THREE.Color(), sky: new THREE.Color(), zen: new THREE.Color(), hor: new THREE.Color(), haze: 1 / 26000 };
export const uni = { // one set of uniforms, used by reference in every material
  uSun: { value: SUN.dir }, uSunC: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uHaze: { value: 1 / 24000 }, uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(1, 0) }
};
/* Sun position and colours for a local summer time at 55.7 N */
export function setSun(hour, vis = 30, day = 152) {
  const dec = 0.4093 * Math.sin(2 * Math.PI * (day - 81) / 365), H = (hour - 13.24) / 24 * 2 * Math.PI, la = 0.9722, el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.cos(la) * Math.tan(dec) - Math.sin(la) * Math.cos(H));
  const e = Math.max(el, 0.03); SUN.el = el; SUN.az = az; SUN.dir.set(Math.sin(az) * Math.cos(e), Math.sin(e), -Math.cos(az) * Math.cos(e));
  const d = Math.min(1, Math.max(0, (el * 57.3) / 24)), w = Math.sqrt(d), l = (a, b) => a + (b - a) * w; // 0 at sunset, 1 with the sun high
  uni.uSunC.value.set(l(0.95, 1.32), l(0.42, 1.22), l(0.14, 1.04)).multiplyScalar(l(0.35, 1) * l(1.7, 1)); uni.uAmb.value.set(l(0.16, 0.30), l(0.17, 0.37), l(0.24, 0.47)).multiplyScalar(l(1.45, 1)); // the eye opens up in the evening
  uni.uZen.value.set(l(0.10, 0.105), l(0.15, 0.27), l(0.30, 0.62)); uni.uHor.value.set(l(0.62, 0.56), l(0.42, 0.70), l(0.32, 0.84)); uni.uGlow.value.set(l(1.1, 0.45), l(0.45, 0.40), l(0.12, 0.30)); uni.uHaze.value = 2.6 / (vis * 1000);
}
export const HEAD = `
uniform vec3 uSun,uSunC,uAmb,uZen,uHor,uGlow,uCam; uniform float uHaze,uTime; uniform vec2 uWind;`;
export const SKY = `
vec3 skyColor(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.6)); float s=max(dot(d,uSun),0.); c+=uGlow*(pow(s,7.)*.22+pow(s,60.)*.30); return c; }
vec3 haze(vec3 c,vec3 p){ vec3 v=p-uCam; float l=length(v); vec3 d=v/max(l,1e-3); float k=1.-exp(-pow(l*uHaze,1.25)*exp(-max(uCam.y,0.)*.00025)); d.y=max(d.y,.0)*.35; return mix(c,skyColor(normalize(d)),k); }`;
export const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.3)*.15+vn(p*8.3+1.7)*.08; }`;
export const OUT = `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;
/* Put the shared haze into three.js's own materials, so aeroplanes and hangars fade like the land */
export function installHaze() {
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vFogW;\n' + HEAD + SKY + '\n#endif';
  THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vFogW);\n#endif';
}
/* fog runs after tone mapping in three.js; do it before by swapping the order */
export function outdoors(m) { m.fog = true; const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old && old.call(m, s, r); Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '#include <fog_fragment>\n#include <tonemapping_fragment>'); }; return m; }
