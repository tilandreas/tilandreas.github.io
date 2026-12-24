/* Every building in the region, drawn as instanced roofed volumes. */
import * as THREE from 'three';
import { TILE } from './land.js';
import { HEAD, SKY, NOISE, OUT, uni } from './glsl.js';
import { shadowMaterial } from './paint.js';
export const WALL = [0x9c4a35, 0x7d3a2c, 0xc9a566, 0xe9e6de, 0xe3cf9b, 0xb9b8b3, 0x3d3b39, 0x7a583f, 0x94382c, 0x9aa1a5, 0xe6e8e8, 0x5d7563, 0x8fa3ad, 0xa5a29b].map(h => new THREE.Color(h));
export const ROOF = [0xb5603f, 0x84503f, 0x565a61, 0x8d9091, 0xd4d8da, 0x46474a, 0x9a7c50, 0x56705a].map(h => new THREE.Color(h));

/* Unit house: x across, z along the ridge. y: 0 ground, 1 eaves, 2 ridge. */
function unit() {
  const v = [], uv = [], k = [], idx = []; const face = (p, u, kind) => { const o = v.length / 3; p.forEach((q, i) => { v.push(...q); uv.push(...u[i]); k.push(kind); }); for (let i = 1; i < p.length - 1; i++) idx.push(o, o + i, o + i + 1); };
  const s = [[0, 0], [1, 0], [1, 1], [0, 1]];
  face([[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], s, 0); face([[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], s, 0); // long walls
  face([[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [0, 2, -1], [1, 1, -1]], [[0, 0], [1, 0], [1, 1], [.5, 2], [0, 1]], 1); face([[-1, 0, 1], [1, 0, 1], [1, 1, 1], [0, 2, 1], [-1, 1, 1]], [[0, 0], [1, 0], [1, 1], [.5, 2], [0, 1]], 1); // gables
  face([[-1, 1, 1], [0, 2, 1], [0, 2, -1], [-1, 1, -1]], [[0, 0], [0, 1], [1, 1], [1, 0]], 2); face([[1, 1, -1], [0, 2, -1], [0, 2, 1], [1, 1, 1]], [[0, 0], [0, 1], [1, 1], [1, 0]], 2); // roof
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aF', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(idx); return g;
}
const UNIT = unit();
const PLACE = `attribute vec3 aPos; attribute vec4 aDim; attribute vec4 aLook; attribute float aF;
vec3 place(vec3 p,float over){ float ca=cos(aLook.x),sa=sin(aLook.x); vec3 q; float roof=step(1.5,aF); vec2 h=aDim.xy+over*roof; q.x=p.x*h.x; q.z=p.z*h.y; float slope=aDim.w/max(aDim.x,.1); q.y=p.y<=1.?p.y*aDim.z-(roof>.5?over*slope*step(.5,abs(p.x))-.05:0.):aDim.z+aDim.w+roof*.05; return vec3(q.x*ca+q.z*sa,q.y,-q.x*sa+q.z*ca)+aPos; }`;
const mat = new THREE.ShaderMaterial({
  name: 'houses', side: THREE.DoubleSide, uniforms: { ...uni, uWall: { value: WALL }, uRoof: { value: ROOF } },
  vertexShader: HEAD + PLACE + `uniform vec3 uWall[14]; uniform vec3 uRoof[8]; varying vec3 vC,vN,vW; varying vec2 vU; varying vec4 vI; void main(){ vW=place(position,.32*step(aLook.y,5.5)); float ca=cos(aLook.x),sa=sin(aLook.x); vec3 n; if(aF<.5) n=vec3(position.x,0.,0.); else if(aF<1.5) n=vec3(0.,0.,position.z); else { float sx=uv.y>.5?0.:sign(position.x); n=vec3(0.); }
    int wi=int(aLook.z+.5), ri=int(aLook.w+.5); vC=aF<1.5?uWall[wi]:uRoof[ri]; vN=vec3(n.x*ca+n.z*sa,0.,-n.x*sa+n.z*ca); float len=aF<.5?aDim.y*2.:aF<1.5?aDim.x*2.:aDim.y*2.; float y=position.y<1.5?position.y*aDim.z:aDim.z+aDim.w; vU=aF<1.5?vec2(uv.x*len,y):vec2(uv.x*len,uv.y*length(vec2(aDim.x,aDim.w))); vI=vec4(aF,aLook.y,aDim.z,len); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
  fragmentShader: HEAD + SKY + NOISE + `varying vec3 vC,vN,vW; varying vec2 vU; varying vec4 vI; void main(){ vec3 N=vI.x<1.5?normalize(vN):normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,uCam-vW)<0.) N=-N; float dist=length(uCam-vW), near=smoothstep(700.,120.,dist); vec3 c=vC; float gl=0.; float st=vI.y;
    if(vI.x<1.5){ c*=.86+.22*vn(vW.xz*.7+vW.y); if(st<4.5||st>8.5){ // windows
        float w=st==3.?9.:st==4.?3.2:3.1, n=floor(vI.w/w), side=step(1.,n), x=(vU.x-(vI.w-n*w)*.5)/w, fl=st==4.?3.1:2.7, y=mod(vU.y,fl), k=floor(vU.y/fl); vec2 q=vec2((fract(x)-.5)*w,y-1.45); float ok=side*step(0.,x)*step(x,n)*step(vU.y,vI.z-.35+step(.5,vI.x)*1.6*step(vU.y,vI.z*.5+1.2))*step(st==3.?9.:0.,.0+st*3.*step(3.5,abs(st-6.5))+1.); vec2 hs=st==4.?vec2(1.1,.8):vec2(.62,.62); float r=h21(floor(vec2(x,k))+floor(vW.xz*.0)); if(st!=3.){ vec2 e=abs(q)-hs; float m=max(e.x,e.y); if(ok>0.&&m<.07){ c=mix(c,vec3(.82),near); if(m<0.) gl=1.; if(abs(q.x)<.035) gl=0.; } }
      } if(st>=8.5) c*=1.; }
    else { float t=near*smoothstep(260.,40.,dist); if(st<3.) { c*=.88+.2*vn(vW.xz*.35); c*=1.-.16*t*smoothstep(.55,1.,fract(vU.y/.33)); } else if(st==3.) c*=.9+.12*step(.5,fract(vU.x/1.1))*t; c*=.92+.12*vn(vW.xz*.09); }
    float nl=max(dot(N,uSun),0.); vec3 o=c*(uSunC*nl+uAmb*(.72+.28*N.y)); if(gl>.5){ vec3 V=normalize(vW-uCam), R=reflect(V,N); R.y=abs(R.y); o=mix(vec3(.03,.035,.04)*uAmb*2.,skyColor(R)*.8,.12+.5*pow(1.-abs(dot(V,N)),3.)); o=mix(c*(uSunC*nl+uAmb),o,mix(.55,1.,near)); } gl_FragColor=vec4(haze(o,vW),1.); ${OUT} }`
});
const shade = shadowMaterial('house shadows', PLACE, 'vec3 w=place(position,.3); g=w.xz+uShade*max(w.y-aPos.y,0.);');

/* list: [x, z, halfwidth, halflength, angle, wall, roof, style, wallcol, roofcol]; ground height is looked up */
export function houses(list, land) {
  const n = list.length, P = new Float32Array(n * 3), D = new Float32Array(n * 4), K = new Float32Array(n * 4), box = new THREE.Box3(), v = new THREE.Vector3();
  list.forEach((b, i) => { const [x, z, hw, hl, a, w, r, s, wc, rc] = b, h = land.height(x, z) - .25; P.set([x, h, z], i * 3); D.set([hw, hl, w + .25, r], i * 4); K.set([a, s, wc, rc], i * 4); box.expandByPoint(v.set(x, h + w + r, z)); box.expandByPoint(v.set(x, h, z)); });
  const g = new THREE.InstancedBufferGeometry(); g.index = UNIT.index; for (const k of ['position', 'uv', 'aF']) g.setAttribute(k, UNIT.attributes[k]); g.setAttribute('aPos', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('aDim', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 30;
  const m = new THREE.Mesh(g, mat), sh = new THREE.Mesh(g, shade); sh.frustumCulled = false; sh.renderOrder = 20; return { mesh: m, shadow: sh };
}
/* Tile file rows to world rows. The ridge angle in the file runs from east towards north. */
export const fromTile = (b, t) => [t.x + b[0] / 10, t.z - b[1] / 10, b[2] / 10, b[3] / 10, b[4] * Math.PI / 360 - Math.PI / 2, b[5] / 10, b[6] / 10, b[7], b[8], b[9]];

export class Houses {
  constructor(land, painter, skip) { this.land = land; this.painter = painter; this.object = new THREE.Group(); this.skip = skip; this.chunks = []; this.away = new Map(); this.detail = 3200; this.far = 12000; this.near = 2600; }
  addTile(t) {
    const C = TILE / 4, big = new Map(), small = new Map(); for (const b of t.data.b || []) { const h = fromTile(b, t); if (h[7] === 6 || h[7] === 8) continue; if (this.skip(h[0], h[1])) { if (h[2] * h[3] > 9 && Math.abs(h[0]) > 1500) { const k = Math.floor(h[0] / 600) + ',' + Math.floor(h[1] / 600); if (!this.away.has(k)) this.away.set(k, []); this.away.get(k).push(h); } continue; } const k = Math.floor((h[0] - t.x) / C) + ',' + Math.floor((h[1] - t.z) / C), m = h[2] * h[3] * 4 > 55 ? big : small; if (!m.has(k)) m.set(k, []); m.get(k).push(h); }
    for (const l of this.away.values()) { const h = houses(l, this.land), s = h.mesh.geometry.boundingSphere; this.object.add(h.mesh); this.chunks.push({ m: h.mesh, c: s.center, r: s.radius, far: 1, from: this.detail }); h.shadow.geometry = h.mesh.geometry; } this.away.clear();
    const all = [...big.values(), ...small.values()].flat().filter(h => h[5] + h[6] > 2).map(h => h.slice(0, 7));
    for (const [m, far] of [[big, 1], [small, 0]]) for (const l of m.values()) { const h = houses(l, this.land), s = h.mesh.geometry.boundingSphere; this.object.add(h.mesh); this.chunks.push({ m: h.mesh, c: s.center, r: s.radius, far }); const g = new THREE.Group(); g.add(h.shadow); g.userData.box = [s.center.x - s.radius, s.center.z - s.radius, s.center.x + s.radius, s.center.z + s.radius]; g.userData.maxPx = far ? 2.5 : .6; this.painter.add(g); } return all;
  }
  update(cam) { for (const c of this.chunks) { const d = Math.hypot(cam.x - c.c.x, cam.z - c.c.z); c.m.visible = d - c.r < (c.far ? this.far : this.near) && (!c.from || d > c.from); } }
}
