/* A small building kit: boxes, roofs, walls with windows, all merged into one mesh.
   Every face carries its size in metres and a material kind, and the shader draws
   bricks, tiles, boards or corrugated steel at the right scale. */
import * as THREE from 'three';
import { HEAD, SKY, NOISE, OUT, uni } from './glsl.js';
import { shadowMaterial } from './paint.js';
export const K = { plain: 0, brick: 1, tile: 2, slate: 3, boards: 4, planks: 5, glass: 6, plaster: 7, steel: 8, hedge: 9, paving: 10, felt: 11, cloth: 12, light: 13, thatch: 14 };
const mat = new THREE.ShaderMaterial({
  name: 'solid', side: THREE.DoubleSide, uniforms: { ...uni }, vertexShader: 'attribute vec3 aC; attribute float aK; varying vec3 vC,vN,vW; varying vec2 vU; varying float vK; void main(){ mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=M*instanceMatrix;\n#endif\nvec4 w=M*vec4(position,1.); vW=w.xyz; vN=mat3(M)*normal; vC=aC; vU=uv; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: HEAD + SKY + NOISE + `varying vec3 vC,vN,vW; varying vec2 vU; varying float vK;
    float ln(float x,float w,float f){ float d=abs(fract(x)-.5); return smoothstep(.5-w-f,.5-w*.5,d)*clamp(.35/max(f,1e-4)*.35,0.,1.); }
    void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 c=vC; float k=floor(vK+.5); vec2 u=vU, fw=max(fwidth(u),vec2(1e-5)); float spec=0.;
      if(k==1.){ vec2 b=vec2(u.x/.24,u.y/.0667); b.x+=.5*floor(mod(b.y,2.)); vec2 f=fw/vec2(.24,.0667); float m=max(ln(b.x,.03,f.x),ln(b.y,.09,f.y)); float r=h21(floor(b+.5)); c*=mix(.93,.72+.5*r,smoothstep(1.,.2,f.y)); c=mix(c,vec3(.55,.53,.49),m*.75); c*=.88+.22*vn(u*.8); }
      else if(k==2.){ vec2 b=vec2(u.x/.30,u.y/.34), f=fw/vec2(.30,.34); float w=.5+.5*sin(b.x*6.283); float lap=smoothstep(.0,.16,fract(b.y)); float near=smoothstep(.9,.25,max(f.x,f.y)); c*=mix(.93,(.66+.42*w)*(.72+.28*lap)*(.88+.24*h21(floor(b))),near); c*=.86+.24*vn(u*.55); N=normalize(N+near*.35*cos(b.x*6.283)*normalize(cross(N,vec3(0.,1.,0.))+1e-4)); }
      else if(k==3.){ vec2 b=vec2(u.x/.6+.5*floor(mod(u.y/.32,2.)),u.y/.32), f=fw/vec2(.6,.32); float m=max(ln(b.x,.02,f.x),ln(b.y,.05,f.y)); c*=(.86+.22*h21(floor(b+.5)))*(1.-.35*m); c*=.88+.2*vn(u*.6); }
      else if(k==4.){ float b=u.x/.14,f=fw.x/.14; c*=(.86+.2*h21(vec2(floor(b+.5),3.)))*(1.-.45*ln(b,.06,f)); c*=.9+.16*vn(u*vec2(6.,.6)); }
      else if(k==5.){ float b=u.y/.15,f=fw.y/.15; c*=(.88+.18*h21(vec2(floor(b+.5),7.)))*(1.-.45*ln(b,.06,f)); c*=.9+.16*vn(u*vec2(.6,6.)); }
      else if(k==7.){ c*=.93+.10*vn(u*1.3)+.04*vn(u*9.); c*=1.-.18*smoothstep(.55,.0,u.y); }
      else if(k==8.){ float b=u.x/.25,f=fw.x/.25, w=sin(b*6.283); c*=1.+.10*w*smoothstep(1.,.3,f); c*=.92+.12*vn(u*vec2(.3,.8)); spec=.12; N=normalize(N+.25*cos(b*6.283)*smoothstep(1.,.3,f)*normalize(cross(N,vec3(0.,1.,0.))+1e-4)); }
      else if(k==9.){ float n=fbm(vW.xz*3.1+vW.y*2.7); c*=.55+.95*n; N=normalize(N+(vec3(vn(vW.yz*7.),vn(vW.xz*7.),vn(vW.xy*7.))-.5)*1.1); }
      else if(k==10.){ vec2 b=u/.4,f=fw/.4; float m=max(ln(b.x,.03,f.x),ln(b.y,.03,f.y)); c*=(.86+.24*h21(floor(b+.5)))*(1.-.4*m); }
      else if(k==11.){ c*=.88+.2*vn(u*1.1)+.06*vn(u*8.); } else if(k==14.){ c*=.72+.5*vn(u*vec2(9.,1.6)); } else if(k==12.) c*=.92+.1*vn(u*4.); else c*=.95+.08*vn(vW.xz*1.7+vW.y);
      float nl=max(dot(N,uSun),0.); vec3 o; if(k==6.){ vec3 R=reflect(-V,N); float fr=.06+.94*pow(1.-max(dot(V,N),0.),4.); R.y=abs(R.y); o=c*uAmb*.5+skyColor(normalize(R))*fr*.95+uSunC*pow(max(dot(R,uSun),0.),300.)*4.; } else { o=c*(uSunC*nl+uAmb*(.70+.30*N.y)); if(k==12.) o+=c*uSunC*max(dot(-N,uSun),0.)*.35; if(k==13.) o=c*1.4; if(spec>0.) o+=skyColor(reflect(-V,N))*spec*(.3+.7*pow(1.-max(dot(V,N),0.),3.)); }
      gl_FragColor=vec4(haze(o,vW),1.); ${OUT} }`
});
export const solidMaterial = mat;
const col = new Map(), rgb = c => { if (Array.isArray(c)) return c; let v = col.get(c); if (!v) { const q = new THREE.Color(c); v = [q.r, q.g, q.b]; col.set(c, v); } return v; };

export class Solid {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.k = []; this.i = []; this.b = []; this.base = 0; this.m = new THREE.Matrix4(); this.st = []; this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  /* a flat polygon; corners in order, texture axes measured in metres from the first corner */
  face(pts, color, kind = 0, uvs = null) {
    const o = this.p.length / 3, C = rgb(color), v = this.v, a = new THREE.Vector3(...pts[0]), b = new THREE.Vector3(...pts[1]), c = new THREE.Vector3(...pts[2]), e1 = b.clone().sub(a), nr = e1.clone().cross(c.clone().sub(a)).normalize(); e1.normalize(); const e2 = nr.clone().cross(e1), N = nr.clone().transformDirection(this.m);
    pts.forEach((q, i) => { v.set(...q); const w = v.clone().sub(a); this.u.push(...(uvs ? uvs[i] : [w.dot(e1), w.dot(e2)])); v.applyMatrix4(this.m); this.p.push(v.x, v.y, v.z); this.n.push(N.x, N.y, N.z); this.c.push(...C); this.k.push(kind); this.b.push(this.base); }); for (let i = 1; i < pts.length - 1; i++) this.i.push(o, o + i, o + i + 1); return this;
  }
  /* box standing on y0, centred on x, z */
  box(x, y, z, w, h, d, color, kind = 0, top = color, topKind = kind) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, f = this.face.bind(this); f([[a, y, e], [b, y, e], [b, t, e], [a, t, e]], color, kind); f([[b, y, c], [a, y, c], [a, t, c], [b, t, c]], color, kind); f([[b, y, e], [b, y, c], [b, t, c], [b, t, e]], color, kind); f([[a, y, c], [a, y, e], [a, t, e], [a, t, c]], color, kind); f([[a, t, e], [b, t, e], [b, t, c], [a, t, c]], top, topKind); return this;
  }
  /* upright cylinder or cone */
  tube(x, y, z, r0, r1, h, color, n = 12, kind = 0, cap = true) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, r, H) => [x + Math.cos(t) * r, y + H, z + Math.sin(t) * r]; this.face([p(b, r0, 0), p(a, r0, 0), p(a, r1, h), p(b, r1, h)], color, kind, [[b * r0, 0], [a * r0, 0], [a * r0, h], [b * r0, h]]); if (cap && r1 > .01) this.face([[x, y + h, z], p(b, r1, h), p(a, r1, h)], color, kind); } return this; }
  /* thin rod between two points */
  rod(a, b, r, color, n = 6, kind = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1))); this.tube(0, 0, 0, r, r, L, color, n, kind, false); return this.pop(); }
  /* gable house: ridge along z. wall and roof heights in metres */
  house({ hw, hl, wall, rise, wc, wk, rc, rk, eave = .4, verge = .25, trim = 0xf0efe9, base = .3 }) {
    const f = this.face.bind(this), T = wall, R = wall + rise, s = rise / hw, ey = T - eave * s, X = hw + eave, Z = hl + verge, th = .13;
    f([[hw, 0, hl], [hw, 0, -hl], [hw, T, -hl], [hw, T, hl]], wc, wk); f([[-hw, 0, -hl], [-hw, 0, hl], [-hw, T, hl], [-hw, T, -hl]], wc, wk);
    const gab = (z, d) => f([[-hw * d, 0, z], [hw * d, 0, z], [hw * d, T, z], [0, R, z], [-hw * d, T, z]], wc, wk); gab(hl, 1); gab(-hl, -1);
    if (base) { const p = .02, B = 0x77736b; f([[hw + p, 0, hl], [hw + p, 0, -hl], [hw + p, base, -hl], [hw + p, base, hl]], B); f([[-hw - p, 0, -hl], [-hw - p, 0, hl], [-hw - p, base, hl], [-hw - p, base, -hl]], B); f([[-hw, 0, hl + p], [hw, 0, hl + p], [hw, base, hl + p], [-hw, base, hl + p]], B); f([[hw, 0, -hl - p], [-hw, 0, -hl - p], [-hw, base, -hl - p], [hw, base, -hl - p]], B); }
    for (const k of [1, -1]) { f([[X * k, ey + th, Z * k], [X * k, ey + th, -Z * k], [0, R + th, -Z * k], [0, R + th, Z * k]], rc, rk); f([[X * k, ey, -Z * k], [X * k, ey, Z * k], [0, R, Z * k], [0, R, -Z * k]], trim); f([[X * k, ey, Z * k], [X * k, ey, -Z * k], [X * k, ey + th, -Z * k], [X * k, ey + th, Z * k]], trim); for (const z of [Z, -Z]) f([[0, R, z], [X * k, ey, z], [X * k, ey + th, z], [0, R + th, z]], trim); }
    if (rise > .8) this.box(0, R + th - .03, 0, .26, .10, Z * 2, rc, 0); return this;
  }
  /* a window or door on a wall: centre at x along the wall, y up; the wall faces +z here */
  window(x, y, w, h, frame = 0xf4f3ee, bars = 1, glass = 0x20282c) { const t = .055; this.face([[x - w / 2, y, .035], [x + w / 2, y, .035], [x + w / 2, y + h, .035], [x - w / 2, y + h, .035]], glass, K.glass); this.box(x, y - .01, .03, w + .1, t, .09, frame); this.box(x, y + h - t, .03, w + .1, t, .07, frame); for (const s of [-1, 1]) this.box(x + s * (w / 2), y, .03, t, h, .07, frame); for (let i = 1; i <= bars; i++) this.box(x - w / 2 + w * i / (bars + 1), y, .03, .045, h, .06, frame); this.box(x, y - .07, .07, w + .2, .06, .16, 0xa9a59c); return this; }
  door(x, w = .95, h = 2.08, color = 0x7a2f28, light = true) { this.box(x, 0, .02, w + .14, h + .08, .07, 0xf4f3ee); this.box(x, .02, .06, w, h - .02, .05, color, K.boards); if (light) this.face([[x - w * .28, 1.15, .092], [x + w * .28, 1.15, .092], [x + w * .28, 1.85, .092], [x - w * .28, 1.85, .092]], 0x28323a, K.glass); this.box(x, 0, .35, w + .5, .14, .75, 0x9b978e, K.paving); return this; }
  garageDoor(x, w = 2.5, h = 2.1, color = 0xe9e8e3) { this.box(x, 0, .02, w + .16, h + .1, .07, 0xf0efe9); this.box(x, .02, .05, w, h, .04, color, K.planks); return this; }
  mesh() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('uv', F(this.u, 2)); g.setAttribute('aC', F(this.c, 3)); g.setAttribute('aK', F(this.k, 1)); g.setAttribute('aB', F(this.b, 1)); g.setIndex(this.i); g.computeBoundingSphere(); return new THREE.Mesh(g, mat); }
  /* mesh in the scene, its shadow in the painter */
  addTo(object, painter, maxPx = 1.2) { if (!this.i.length) return null; const m = this.mesh(), s = m.geometry.boundingSphere, sh = new THREE.Mesh(m.geometry, shade), g = new THREE.Group(); object.add(m); sh.frustumCulled = false; sh.renderOrder = 20; g.add(sh); g.userData.box = [s.center.x - s.radius - 40, s.center.z - s.radius - 40, s.center.x + s.radius + 40, s.center.z + s.radius + 40]; g.userData.maxPx = maxPx; painter.add(g); return m; }
}
const shade = shadowMaterial('solid shadows', 'attribute float aB;', 'vec4 w=modelMatrix*vec4(position,1.); g=w.xz+uShade*max(w.y-aB,0.);');
