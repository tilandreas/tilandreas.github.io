/* Draws the land: a grid of rings around the camera, fine underneath and coarse far
   away, shaped by the height map and coloured by the painter's canvases. */
import * as THREE from 'three';
import { WEST, NORTH, SIZE, GRID } from './land.js';
import { HEAD, SKY, NOISE, OUT, uni } from './glsl.js';
const CELLS = 128, PAD = 2;

export class Terrain {
  constructor(land, painter, base, outer) {
    const g = new THREE.Group(); this.object = g;
    const H = floatPyramid(land.H, GRID), O = floatPyramid(land.OH, 512), W = new THREE.DataTexture(land.W, GRID, GRID, THREE.RedFormat); W.magFilter = W.minFilter = THREE.LinearFilter; W.needsUpdate = true;
    const lv = painter.levels; this.mat = new THREE.ShaderMaterial({
      name: 'terrain', uniforms: { ...uni, uH: { value: H }, uO: { value: O }, uW: { value: W }, uBase: { value: base }, uOut: { value: outer }, uL0: { value: lv[0].rt.texture }, uL1: { value: lv[1].rt.texture }, uL2: { value: lv[2].rt.texture }, uL3: { value: lv[3].rt.texture }, uC: { value: lv.map(l => new THREE.Vector3(l.c.x, l.c.y, l.half)) }, uGrain: { value: grainTexture() }, uCraft: this.craft = { value: new THREE.Vector4(0, -999, 0, 1) }, uCraftT: this.craftT = { value: null }, uCraftM: this.craftM = { value: new THREE.Matrix4() } },
      vertexShader: HEAD + HEIGHT + `
        varying vec3 vW; varying vec3 vN;
        void main(){ float s=modelMatrix[0][0]; vec2 g=position.xz, c=floor(uCam.xz/(2.*s))*2.*s, w=c+g*s; vec2 d=abs(w-uCam.xz)/(s*${CELLS / 2}.); float m=smoothstep(.72,.96,max(d.x,d.y)); w-=mod(g,2.)*s*m;
          float h=elev(w,s*(1.+m)); vW=vec3(w.x,h,w.y); float e=max(s,12.); vN=normalize(vec3(elev(w-vec2(e,0),e)-elev(w+vec2(e,0),e),2.*e,elev(w-vec2(0,e),e)-elev(w+vec2(0,e),e)));
          float r=length(w-uCam.xz); vec3 q=vW; q.y-=r*r/12742000.*.87; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: HEAD + SKY + NOISE + `
        varying vec3 vW; varying vec3 vN; uniform sampler2D uL0,uL1,uL2,uL3,uBase,uOut,uGrain,uW,uCraftT; uniform vec3 uC[4]; uniform vec4 uCraft; uniform mat4 uCraftM;
        vec4 lvl(sampler2D t,vec3 c,vec2 p,vec2 dx,vec2 dy){ float k=.5/c.z; return textureGrad(t,(p-c.xy)*k+.5,dx*k,dy*k); }
        float fit(vec3 c,vec2 p){ vec2 d=abs(p-c.xy)/c.z; return smoothstep(.985,.86,max(d.x,d.y)); }
        vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.0125; }
        void main(){ vec2 p=vW.xz, dx=dFdx(p), dy=dFdy(p); float dist=length(vW-uCam); vec4 g; float inb=step(max(abs(p.x-(${WEST + SIZE / 2}.)),abs(p.y-(${NORTH + SIZE / 2}.))),${SIZE / 2 - 40}.);
          vec3 far=textureGrad(uBase,(p-vec2(${WEST}.,${NORTH}.))/${SIZE}.,dx/${SIZE}.,dy/${SIZE}.).rgb; float wat=smoothstep(.45,.55,textureGrad(uW,(p-vec2(${WEST}.,${NORTH}.))/${SIZE}.,dx/${SIZE}.,dy/${SIZE}.).r);
          vec3 out3=textureGrad(uOut,(p+81920.)/163840.,dx/163840.,dy/163840.).rgb; float ow=smoothstep(.13,.10,out3.g)*step(vW.y,1.5); g=vec4(mix(out3,far,inb),mix(1.-ow,1.-wat,inb)*.8);
          float a3=fit(uC[3],p),a2=fit(uC[2],p),a1=fit(uC[1],p),a0=fit(uC[0],p);
          if(a3>0.) g=mix(g,lvl(uL3,uC[3],p,dx,dy),a3); if(a2>0.) g=mix(g,lvl(uL2,uC[2],p,dx,dy),a2); if(a1>0.) g=mix(g,lvl(uL1,uC[1],p,dx,dy),a1); if(a0>0.) g=mix(g,lvl(uL0,uC[0],p,dx,dy),a0);
          vec3 c=lin(g.rgb)*1.18, N=normalize(vN), L=uSun; float m=g.a, grass=smoothstep(.5,.72,m), sh=1.;
          // fine texture under your wheels: what the eye uses to judge the last metres
          float n0=textureGrad(uGrain,p/2.9,dx/2.9,dy/2.9).r, n1=textureGrad(uGrain,p/17.3+.37,dx/17.3,dy/17.3).g, n2=textureGrad(uGrain,p.yx/71.+.11,dx.yx/71.,dy.yx/71.).b; float hard=smoothstep(.12,.2,m)*(1.-smoothstep(.3,.5,m));
          c*=mix(1.,.52+.96*n0,mix(.30,.85,grass)*smoothstep(260.,20.,dist))*mix(1.,.66+.68*n1,mix(.25,.75,grass)*smoothstep(1300.,120.,dist))*mix(1.,.80+.40*n2,.8*smoothstep(4000.,400.,dist)*step(.05,m)); c=mix(c,c*vec3(1.08,1.02,.80),grass*(n1-.5)*.9);
          // the aircraft's own shadow
          if(uCraft.w>0.){ vec4 q=uCraftM*vec4(vW,1.); vec2 u=q.xy*.5+.5; if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.&&vW.y<uCraft.y+2.){ float hgt=max(uCraft.y-vW.y,0.), b=clamp(hgt*.0045,0.,.03), s=0.; for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*(b+.0016); s+=texture2D(uCraftT,u+o).r; } sh=1.-s/9.*exp(-hgt/420.); } }
          vec3 V=normalize(uCam-vW);
          if(m<.1){ float gx=max(0.,c.g-max(c.r,c.b)); c=mix(c,dot(c,vec3(.3,.6,.1))*vec3(.42,.50,.38),clamp(gx*5.,0.,.75)); // the photograph caught an algae bloom in Saltbæk Vig: keep only a hint of it
            float t=uTime; vec2 w1=p*.11+uWind*t*.35,w2=p*.031-uWind.yx*t*.2,w3=p*.47+uWind*t*.8; float f=smoothstep(1400.,60.,dist); vec3 wn=vec3((vn(w1)-vn(w1+vec2(.6,0)))*.22+(vn(w3)-vn(w3+vec2(.5,0)))*.16*f,1.,(vn(w1)-vn(w1+vec2(0,.6)))*.22+(vn(w3)-vn(w3+vec2(0,.5)))*.16*f); wn.xz+=(vec2(vn(w2),vn(w2+9.))-.5)*.08; wn=normalize(wn);
            float fr=.02+.98*pow(1.-max(dot(V,wn),0.),5.); vec3 R=reflect(-V,wn); R.y=abs(R.y); vec3 H2=normalize(V+L); float sp=pow(max(dot(wn,H2),0.),mix(90.,420.,f))*mix(1.2,5.,f); c=mix(c*(uSunC*.55*sh+uAmb*1.2),skyColor(normalize(vec3(R.x,max(R.y,.06),R.z)))*.86,clamp(fr,0.,.75))+uSunC*sp*sh; }
          else { float nl=.12*smoothstep(0.,.06,L.y)+.88*max(dot(N,L),0.); c*=uSunC*nl*sh*1.12+uAmb*(.75+.25*N.y); }
          gl_FragColor=vec4(haze(c,vW),1.); ${OUT} }`
    });
    this.C = this.mat.uniforms.uC.value; this.lv = lv; let s = 2.5; for (let i = 0; i < 11; i++, s *= 2) { const m = new THREE.Mesh(ring(i === 0), this.mat); m.scale.set(s, 1, s); m.frustumCulled = false; m.renderOrder = -10 + i * .01; g.add(m); }
  }
  update() { this.lv.forEach((l, i) => this.C[i].set(l.c.x, l.c.y, l.half)); }
}
const HEIGHT = `
uniform sampler2D uH,uO; 
float tap(sampler2D t,vec2 q,int l){ ivec2 z=textureSize(t,l)-1; vec2 i=floor(q),f=q-i; ivec2 a=clamp(ivec2(i),ivec2(0),z),b=clamp(ivec2(i)+1,ivec2(0),z); return mix(mix(texelFetch(t,a,l).r,texelFetch(t,ivec2(b.x,a.y),l).r,f.x),mix(texelFetch(t,ivec2(a.x,b.y),l).r,texelFetch(t,b,l).r,f.x),f.y); }
float elev(vec2 p,float s){ vec2 q=p-vec2(${WEST}.,${NORTH}.); if(q.x>20.&&q.y>20.&&q.x<${SIZE - 20}.&&q.y<${SIZE - 20}.){ int l=int(clamp(floor(log2(max(s,1.)/20.)+.5),0.,6.)); return tap(uH,q/(20.*exp2(float(l)))-.5,l); } int l=int(clamp(floor(log2(max(s,1.)/320.)+.5),0.,3.)); return tap(uO,(p+81920.)/(320.*exp2(float(l)))-.5,l); }`;
function floatPyramid(a, n) { const t = new THREE.DataTexture(a, n, n, THREE.RedFormat, THREE.FloatType); t.mipmaps = [{ data: a, width: n, height: n }]; let p = a, m = n; while (m > 4 && t.mipmaps.length < 8) { const k = m / 2, b = new Float32Array(k * k); for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const o = (j * 2) * m + i * 2; b[j * k + i] = (p[o] + p[o + 1] + p[o + m] + p[o + m + 1]) / 4; } t.mipmaps.push({ data: b, width: k, height: k }); p = b; m = k; } while (m > 1) { m /= 2; t.mipmaps.push({ data: new Float32Array(m * m), width: m, height: m }); } t.generateMipmaps = false; t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
function ring(full) { const h = CELLS / 2 + PAD, inner = CELLS / 4 - 1, v = [], id = new Map(), idx = []; const P = (x, z) => { const k = x * 1000 + z; if (!id.has(k)) { id.set(k, v.length / 3); v.push(x, 0, z); } return id.get(k); }; for (let z = -h; z < h; z++) for (let x = -h; x < h; x++) { if (!full && x >= -inner && x < inner && z >= -inner && z < inner) continue; const a = P(x, z), b = P(x + 1, z), c = P(x, z + 1), d = P(x + 1, z + 1); if ((x + z) & 1) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); return g; }
function grainTexture() { // tileable noise at three scales, one per channel
  const n = 512, d = new Uint8Array(n * n * 4), lat = (m, s) => { const r = new Float32Array(m * m); let q = s; for (let i = 0; i < r.length; i++) { q = Math.imul(q ^ (q >>> 15), 2246822519) + 0x6D2B79F5 | 0; r[i] = (q >>> 0) / 4294967296; } return (x, y) => { const X = x * m / n, Y = y * m / n, i = X | 0, j = Y | 0, u = X - i, v = Y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), I = (i + 1) % m, J = (j + 1) % m; return (r[j * m + i] * (1 - a) + r[j * m + I] * a) * (1 - b) + (r[J * m + i] * (1 - a) + r[J * m + I] * a) * b; }; };
  const L = [[8, .1], [32, .2], [90, .25], [200, .25], [512, .2]].map(([m, w], i) => [lat(m, 11 + i * 77), lat(m, 501 + i * 91), lat(m, 901 + i * 13), w]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, s = [0, 0, 0]; for (const [a, b, c, w] of L) { s[0] += a(x, y) * w; s[1] += b(x, y) * w; s[2] += c(x, y) * w; } for (let k = 0; k < 3; k++) d[o + k] = Math.max(0, Math.min(255, ((s[k] - .5) * 2.1 + .5) * 255)); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
