/* Sky, sun and fair-weather clouds. */
import * as THREE from 'three';
import { HEAD, SKY, NOISE, OUT, uni } from './glsl.js';
export class Sky {
  constructor() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...uni, uCirrus: this.cirrus = { value: 0.5 } }, vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
      fragmentShader: HEAD + SKY + NOISE + `varying vec3 vD; uniform float uCirrus; void main(){ vec3 d=normalize(vD); vec3 c=skyColor(d); float s=dot(d,uSun); c+=uSunC*(smoothstep(.99985,.99996,s)*14.+pow(max(s,0.),900.)*1.6); if(d.y>.02){ vec2 p=d.xz/(d.y+.12)*1.6+uTime*.0006; float n=fbm(p*vec2(.7,2.2)+fbm(p*1.3)*1.4); c=mix(c,vec3(1.)*(.55*uSunC+.75*uAmb),smoothstep(.52,.86,n)*uCirrus*.5*smoothstep(.02,.25,d.y)); } gl_FragColor=vec4(c,1.); ${OUT} }` });
    this.object = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m); this.object.frustumCulled = false; this.object.renderOrder = -100;
  }
}
/* Cumulus: soft puffs lit from the sun side, darker and flat underneath */
export class Clouds {
  constructor(max = 2600) {
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); q.setAttribute('aP', this.a); q.setAttribute('aQ', this.b); q.instanceCount = 0; this.geo = q; this.max = max;
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni }, vertexShader: `attribute vec4 aP,aQ; varying vec2 vU; varying vec4 vQ; varying vec3 vW; varying float vF; void main(){ vU=position.xy; vQ=aQ; vec4 c=viewMatrix*vec4(aP.xyz,1.); float a=aQ.x*6.28; vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy; vF=smoothstep(aP.w*.5,aP.w*2.2,-c.z); c.xy+=r*aP.w; vW=aP.xyz+(inverse(viewMatrix)*vec4(r*aP.w,0.,0.)).xyz; vU=position.xy; gl_Position=projectionMatrix*c; }`,
      fragmentShader: HEAD + SKY + NOISE + `varying vec2 vU; varying vec4 vQ; varying vec3 vW; varying float vF; void main(){ float r=length(vU); float n=fbm(vU*1.7+vQ.x*37.); float a=smoothstep(1.,.25,r+(n-.45)*1.15); if(a<.01) discard; vec3 V=normalize(uCam-vW); float up=vQ.y; float l=.55+.45*clamp(dot(normalize(vec3(vW-uCam)),uSun)*-.3+up*.9+(n-.5)*.7,-.6,1.); vec3 c=uSunC*(.25+.62*l)+uAmb*(.55+.5*up); float s=max(dot(-V,uSun),0.); c+=uSunC*pow(s,8.)*.35*(1.-a*.6); gl_FragColor=vec4(haze(c,vW),a*vQ.z*vF); ${OUT} }` });
    this.object = new THREE.Mesh(q, mat); this.object.frustumCulled = false; this.object.renderOrder = 50;
  }
  /* list: [{x, y, z, r, s}] cloud centres at base height, radius and growth 0..1 */
  set(list, cam) {
    const P = []; for (const c of list) { if (c.s < .04) continue; let q = (c.id * 7919 + 13) | 0; const r = () => (q = (q * 9301 + 49297) % 233280) / 233280, n = 26 + (c.r / 14 | 0); for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * c.r * (0.4 + .6 * c.s), k = 1 - d / c.r, h = r() * k * c.r * .85 * c.s; const w = (52 + r() * 70) * (.55 + .6 * k) * (.5 + .5 * c.s) * c.r / 260; P.push([c.x + Math.cos(a) * d, c.y + h + w * .30, c.z + Math.sin(a) * d * .8, w, r(), Math.min(1, h / (c.r * .5)), .55 * Math.min(1, c.s * 2)]); } }
    for (const p of P) p.d = (p[0] - cam.x) ** 2 + (p[1] - cam.y) ** 2 + (p[2] - cam.z) ** 2; P.sort((a, b) => b.d - a.d); const o = Math.max(0, P.length - this.max), n = P.length - o; for (let i = 0; i < n; i++) { const p = P[i + o]; this.a.setXYZW(i, p[0], p[1], p[2], p[3]); this.b.setXYZW(i, p[4], p[5], p[6], 0); } this.geo.instanceCount = n; this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
