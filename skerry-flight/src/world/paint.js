/* Paints the ground from the vector map: fields, roads, water, plots, the runway and
   the shadows of houses and trees. Four square canvases follow the aircraft, each four
   times coarser than the last, so the ground is sharp under you anywhere on the map. */
import * as THREE from 'three';
import { decode, WEST, NORTH, SIZE, TILE, RUNWAY, FIELD, APRON, TAXIWAY, STRIPS, fromRunway } from './land.js';
import { NOISE, SUN } from './glsl.js';

export const LEVELS = [{ size: 256 }, { size: 1024 }, { size: 4096 }, { size: 16384 }];
const shared = { uBox: { value: new THREE.Vector3() }, uBase: { value: null }, uPx: { value: 1 }, uShade: { value: new THREE.Vector2() } }; // uBox: centre x, z and half size; uPx: metres per pixel
const COMMON = `
vec3 tb(vec2 q){ return texture2D(uBase,q/4096.).rgb; }
vec3 soft(vec2 p){ vec2 q=(p-vec2(${WEST}.,${NORTH}.))/10.-.5, i=floor(q), f=q-i, e=1.-f; vec2 w0=e*e*e/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3, g0=w0+w1, g1=w2+w3, a=i-.5+w1/g0, b=i+1.5+w3/g1; return g0.y*(g0.x*tb(a)+g1.x*tb(vec2(b.x,a.y)))+g1.y*(g0.x*tb(vec2(a.x,b.y))+g1.x*tb(b)); }
vec3 grain(vec3 c,vec2 p,float k){ float n=fbm(p*.045)*.5+fbm(p*.31)*.32*smoothstep(3.,.4,uPx)+vn(p*2.7)*.18*smoothstep(.6,.1,uPx); return c*(1.+(n-.45)*k); }`;
const HEADP = 'uniform vec3 uBox; uniform float uPx; varying vec2 vP;';
function mk(name, decl, vert, frag, o = {}) {
  const both = decl.replace(/attribute [^;]*;/g, '');
  return new THREE.ShaderMaterial({ name, side: THREE.DoubleSide, depthTest: false, depthWrite: false, ...o, uniforms: { ...shared, ...(o.uniforms || {}) },
    vertexShader: `${HEADP}${decl} void main(){ ${vert} gl_Position=vec4((vP-uBox.xy)/uBox.z,0.,1.); }`,
    fragmentShader: `${HEADP}uniform sampler2D uBase;${both}${NOISE}${COMMON} void main(){ ${frag} }` });
}

const M = {
  base: mk('base', '', 'vP=uBox.xy+position.xy*uBox.z;', `vec3 c=soft(vP); gl_FragColor=vec4(grain(c,vP,.34),.8);`),
  // Fields take their colour from a little way inside their own edge, which makes the boundary sharp
  field: mk('field', 'attribute vec2 aIn; attribute vec3 aInfo; varying vec2 vQ; varying vec3 vI;', 'vP=position.xz; vQ=aIn; vI=aInfo;', `
    vec3 c=soft(vQ); vec2 d=vec2(cos(vI.x),-sin(vI.x)); float a=dot(vP,vec2(-d.y,d.x)), k=vI.y;
    c=grain(c,vP,k<.5?.34:.22);
    if(k>.5&&k<2.5){ float w=24., t=abs(fract(a/w+vI.z)-.5)*w; float l=smoothstep(.42,.22,abs(t-.9)); float f=smoothstep(1.3,.35,uPx); c*=1.-.26*l*f; c*=1.+.05*sin(a*41.)*smoothstep(.2,.1,uPx); }
    else if(k>2.5&&k<3.5){ float r=.5+.5*sin(a*8.37); c*=mix(.93,.74+.42*r,smoothstep(.45,.15,uPx)); }
    else if(k>3.5){ float r=smoothstep(.2,.8,.5+.5*cos(a*(k>4.5?1.57:4.19))); c*=mix(.9,.72+.4*r,smoothstep(1.4,.4,uPx)); }
    else { c*=1.+.05*sin(a*1.05+vn(vP*.05)*3.)*smoothstep(2.4,.8,uPx); }
    gl_FragColor=vec4(c,k<.5?.8:.62);`),
  area: mk('area', 'attribute vec2 aIn; attribute float aKind; varying vec2 vQ; varying float vK;', 'vP=position.xz; vQ=aIn; vK=aKind;', `
    vec3 c=soft(vP), q=soft(vQ); float m=.8, n=fbm(vP*.11), k=floor(vK+.5); vec3 lawn=vec3(.33,.43,.21)*(.85+.3*n);
    if(k==1.) { c=mix(c,vec3(.17,.23,.11),.45)*(.75+.5*n); m=.95; }
    else if(k==3.) { c=mix(c,vec3(.45,.43,.27),.25)*(.8+.4*n); m=.8; }
    else if(k==4.) { c=mix(c,vec3(.80,.75,.63),.75)*(.92+.16*n); m=.4; }
    else if(k==5.||k==14.) { c=mix(c,lawn,mix(.25,.62,smoothstep(4.,1.,uPx))); }
    else if(k==6.) { c=mix(c,vec3(.52,.51,.49)*(.85+.3*n),.45); m=.4; }
    else if(k==8.) { float s=step(.5,fract(vP.x*.09)); c=vec3(.31,.47,.20)*(.94+.1*s)*(.9+.2*n); }
    else if(k==9.) c=mix(c,lawn*.95,.5);
    else if(k==10.) { c=vec3(.38,.38,.385)*(.88+.24*n); m=.2; }
    else if(k==11.) { c=mix(c,vec3(.56,.52,.45)*(.8+.4*n),.42); m=.42; }
    else if(k==12.) { c=mix(c,vec3(.70,.63,.50),.35)*(.85+.3*n); m=.4; }
    else if(k==13.) c=mix(q,vec3(.30,.50,.20),.5)*(.92+.16*n);
    else if(k==15.) { c=vec3(.58,.57,.55)*(.85+.3*n); m=.2; }
    else c=grain(q,vP,.3);
    gl_FragColor=vec4(c,m);`),
  water: mk('water', 'attribute vec2 aIn; varying vec2 vQ;', 'vP=position.xz; vQ=aIn;', `vec3 c=soft(vQ); gl_FragColor=vec4(c,0.);`),
  way: mk('way', 'attribute vec2 aN; attribute vec4 aW; varying vec4 vW; varying float vH;', 'float h=max(aW.z,uPx*.62); vP=position.xz+aN*h*aW.x; vW=aW; vH=h;', `
    float t=abs(vW.x), m=.2, cl=floor(vW.w/10.+.01), s=vW.w-cl*10., n=fbm(vP*.8), n2=fbm(vP*.07); vec3 c; float w=vW.z, d=w-t*vH; // d: metres in from the edge
    if(s<.5) c=vec3(.385,.385,.395)*(.82+.22*n+.18*n2); else if(s<1.5) { c=vec3(.66,.60,.50)*(.8+.4*n); m=.4; }
    else if(s<2.5) { float r=smoothstep(.5,.3,abs(t*w-w*.55)); c=mix(vec3(.36,.42,.22),vec3(.60,.53,.41),max(r,.25))*(.8+.4*n); m=mix(.7,.4,r); } else c=vec3(.60,.56,.51)*(.85+.3*n);
    if(cl==10.) { float r=smoothstep(.12,.05,abs(t*w-.72)), sl=step(.55,fract(vW.y/.65)); c=mix(vec3(.45,.42,.38)*(.8+.4*n),vec3(.33,.30,.28),sl*step(t*w,1.25)*smoothstep(.4,.15,uPx)); c=mix(c,vec3(.62,.56,.52),r*smoothstep(.5,.15,uPx)); m=.4; }
    float f=smoothstep(.55,.2,uPx); if(cl<4.5&&s<.5){ float e=smoothstep(.06,.0,abs(d-.35)-.07); float c0=smoothstep(.05,.0,abs(vW.x*w)-.06)*step(cl<2.5?.33:.5,fract(vW.y/(cl<2.5?15.:10.))); c=mix(c,vec3(.93),max(e,c0)*f*.9); } else if(cl<5.5&&s<.5&&w>2.4){ float c0=smoothstep(.05,.0,abs(vW.x*w)-.05)*step(.6,fract(vW.y/10.))*step(5.5,cl); c=mix(c,vec3(.9),c0*f*.7); }
    gl_FragColor=vec4(c,m);`),
  lawn: mk('lawn', 'attribute vec3 aInfo; varying vec3 vI;', 'vP=position.xz; vI=aInfo;', `float k=floor(vI.x+.5), n=fbm(vP*.6+vI.z*9.), a=dot(vP,vec2(cos(vI.y),sin(vI.y))); vec3 c; float m=.85;
    if(k==0.){ c=mix(vec3(.31,.43,.18),vec3(.40,.47,.22),vI.z)*(.84+.26*n+.10*step(.5,fract(a/1.1))*smoothstep(.3,.1,uPx)); c=mix(c,vec3(.45,.42,.27),smoothstep(.62,.8,fbm(vP*.23+vI.z*31.))*.5); }
    else if(k==1.){ vec2 g=vec2(a,dot(vP,vec2(-sin(vI.y),cos(vI.y))))/.42; float j=max(smoothstep(.44,.5,abs(fract(g.x+.5*floor(mod(g.y,2.)))-.5)),smoothstep(.42,.5,abs(fract(g.y)-.5))); c=mix(vec3(.62,.60,.57),vec3(.55,.45,.40),vI.z)*(.85+.25*n)*(1.-.35*j*smoothstep(.2,.08,uPx)); m=.2; }
    else if(k==2.){ c=vec3(.66,.62,.55)*(.72+.5*vn(vP*9.)*smoothstep(.2,.08,uPx)+.12*n); m=.4; }
    else if(k==3.){ c=vec3(.25,.19,.14)*(.8+.5*n); m=.55; }
    else if(k==4.){ c=vec3(.52,.40,.28)*(.8+.3*n)*(1.-.4*smoothstep(.45,.5,abs(fract(a/.14)-.5))*smoothstep(.1,.04,uPx)); m=.2; }
    else { c=vec3(.80,.74,.60)*(.9+.2*n); m=.4; }
    gl_FragColor=vec4(c,m);`),
  // The airfield: mown grass, asphalt, paint
  strip: mk('strip', 'attribute vec3 aInfo; varying vec3 vI;', 'vP=position.xz; vI=aInfo;', `float k=vI.x, n=fbm(vP*.35), n2=fbm(vP*.03); vec3 c=soft(vP); float m=.8;
    if(k<.5){ c=mix(c,vec3(.42,.46,.25),.35)*(.86+.28*n); }
    else if(k<1.5){ float s=step(.5,fract(vI.z/9.)); c=mix(c,vec3(.43,.51,.24),.62)*(.90+.13*s*smoothstep(4.,1.,uPx))*(.88+.24*n); c=mix(c,vec3(.52,.47,.31),smoothstep(.55,.8,n2)*.35); m=.75; }
    else { float e=9.-abs(vI.z); float cr=smoothstep(.10,.02,abs(vn(vP*vec2(.35,.9))-.5))*smoothstep(.25,.08,uPx); c=vec3(.445,.445,.44)*(.80+.20*n+.22*n2); c*=1.-.28*cr; c=mix(c,vec3(.30,.30,.30),smoothstep(3.2,.4,abs(vI.z))*.22); if(k<2.5) c=mix(c,vec3(.40,.43,.27),smoothstep(.9,.0,e+n*.9-.45)*.7); m=.2; }
    gl_FragColor=vec4(c,m);`),
  paint: mk('paint', '', 'vP=position.xz;', `float n=vn(vP*3.)*.5+vn(vP*11.)*.5; gl_FragColor=vec4(vec3(.90,.90,.87)*(.80+.2*n),.2);`),
  digits: mk('digits', 'varying vec2 vU;', 'vP=position.xz; vU=uv;', `float a=texture2D(uTex,vU).r; if(a<.5) discard; float n=vn(vP*3.)*.5+vn(vP*11.)*.5; gl_FragColor=vec4(vec3(.90,.90,.87)*(.80+.2*n),.2);`),
};
M.digits.uniforms.uTex = { value: null }; M.digits.fragmentShader = 'uniform sampler2D uTex;' + M.digits.fragmentShader;
/* Shadows darken what is already painted; the stencil keeps overlapping ones from adding up */
const DARK = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp };
export const shadeColor = { value: new THREE.Vector3(.45, .5, .6) };
export const SHADE = `uniform vec2 uShade;`;
export function shadowMaterial(name, attrs, vert, frag = '') { return new THREE.ShaderMaterial({ name, side: THREE.DoubleSide, depthTest: false, depthWrite: false, ...DARK, uniforms: { ...shared, uDark: shadeColor }, vertexShader: `uniform vec3 uBox; uniform vec2 uShade; varying vec2 vU; ${attrs} void main(){ vec2 g; vU=vec2(0.); ${vert} gl_Position=vec4((g-uBox.xy)/uBox.z,0.,1.); }`, fragmentShader: `uniform vec3 uDark; varying vec2 vU; void main(){ ${frag} gl_FragColor=vec4(uDark,1.); }` }); }

/* --- geometry from tile data --- */
function polygon(rings, shift, out, info) { if (!rings.length || rings[0].length < 6) return; // appends a filled polygon; each corner also knows a point a few metres inside
  const pts = rings.map(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1])); return a; }); if (pts[0].length < 3) return;
  const cw = THREE.ShapeUtils.area(pts[0]) < 0, o = out.pos.length / 3; let tri; try { tri = THREE.ShapeUtils.triangulateShape(pts[0], pts.slice(1)); } catch { return; }
  pts.forEach((r, k) => { const n = r.length, s = (k ? -1 : 1) * (cw ? -1 : 1); for (let i = 0; i < n; i++) { const p = r[(i + n - 1) % n], c = r[i], q = r[(i + 1) % n]; let ax = c.x - p.x, ay = c.y - p.y, bx = q.x - c.x, by = q.y - c.y; const la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1; let nx = -(ay / la + by / lb), ny = ax / la + bx / lb; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; out.pos.push(c.x, 0, c.y); out.inn.push(c.x + nx * shift * s, c.y + ny * shift * s); info && out.info.push(...info); } });
  for (const t of tri) out.idx.push(o + t[0], o + t[1], o + t[2]);
}
const bag = () => ({ pos: [], inn: [], info: [], idx: [] });
function build(b, mat, order, infoName, infoSize) { if (!b.idx.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('aIn', new THREE.Float32BufferAttribute(b.inn, 2)); if (infoName) g.setAttribute(infoName, new THREE.Float32BufferAttribute(b.info, infoSize)); g.setIndex(b.idx); return plain(g, mat, order); }
function plain(g, mat, order) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; return m; }
export function ribbons(list, order, mat = M.way) { // list of [points, halfWidth, code]
  const pos = [], nn = [], w = [], idx = [];
  for (const [p, hw, code] of list) { const n = p.length / 2; if (n < 2) continue; let L = 0; const o = pos.length / 3;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let k = 1; if (i && i < n - 1) { let ex = p[i * 2 + 2] - p[i * 2], ez = p[i * 2 + 3] - p[i * 2 + 1]; const e = Math.hypot(ex, ez) || 1; k = Math.min(1.6, 1 / Math.max(.5, (ex * dx + ez * dz) / e)); } if (i) L += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
      for (const s of [-1, 1]) { pos.push(p[i * 2], 0, p[i * 2 + 1]); nn.push(-dz * k, dx * k); w.push(s, L, hw, code); } if (i) { const q = o + i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } } }
  if (!idx.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(nn, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(idx); return plain(g, mat, order);
}
/* Simple filled shapes with one info vector each: plots, terraces, drives, runway parts */
export function patches(list, mat, order) { const b = bag(); for (const [ring, info] of list) polygon([ring], 0, b, info); return build(b, M[mat], order, 'aInfo', 3); }

export function tilePaint(t) {
  const d = t.data, g = new THREE.Group(); const add = m => m && g.add(m), rr = r => r.map(q => decode(q, t));
  const f = bag(); for (const [k, ang, r] of d.f || []) polygon(rr(r), 11, f, [ang * Math.PI / 180, k, (ang * 7 % 10) / 10]); add(build(f, M.field, 2, 'aInfo', 3));
  const lo = bag(), hi = bag(); for (const [k, r] of d.a || []) polygon(rr(r), 5, [5, 6, 9, 11, 14].includes(k) ? lo : hi, [k]); add(build(lo, M.area, 1, 'aKind', 1)); add(build(hi, M.area, 3, 'aKind', 1));
  const w = bag(); for (const [k, r] of d.w || []) polygon(rr(r), k ? 14 : 8, w); add(build(w, M.water, 4));
  add(ribbons((d.s || []).map(([wd, p]) => [decode(p, t), wd / 20, 0]), 5, stream)); const ways = (d.r || []).map(([c, s, wd, p]) => [decode(p, t), wd / 20, c * 10 + s, c]); ways.sort((a, b) => b[3] - a[3]); add(ribbons(ways, 6));
  g.userData.box = [t.x, t.z - TILE, t.x + TILE, t.z]; return g;
}
const stream = mk('stream', 'attribute vec2 aN; attribute vec4 aW;', 'vP=position.xz+aN*max(aW.z,uPx*.4)*aW.x;', `gl_FragColor=vec4(vec3(.17,.21,.17)*(.8+.4*vn(vP*.5)),.0);`);

function airfieldPaint() {
  const g = new THREE.Group(), q = (s0, s1, t0, t1) => [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].flatMap(([s, t]) => fromRunway(s, t)), L = RUNWAY.L; const add = m => (m.renderOrder = 7 + g.children.length * .1, g.add(m));
  add(patches([[FIELD.flat(), [0, 0, 0]]], 'strip', 7));
  { const b = { pos: [], info: [], idx: [] }; for (const [s0, s1, t0, t1] of STRIPS) { const n = 40, o = b.pos.length / 3; for (let i = 0; i <= n; i++) for (const t of [t0, t1]) { const s = s0 + (s1 - s0) * i / n, p = fromRunway(s, t); b.pos.push(p[0], 0, p[1]); b.info.push(1, s, t + 900); if (i && t === t1) { const k = o + i * 2; b.idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } } } b.inn = new Array(b.pos.length / 3 * 2).fill(0); add(build(b, M.strip, 7, 'aInfo', 3)); }
  add(patches([[APRON.flat(), [3, 0, 0]]], 'strip', 7)); add(ribbons([[TAXIWAY.flat(), 4, 60], [[...TAXIWAY[3], ...fromRunway(L + 2, 6)], 5, 60]], 7));
  { const b = { pos: [], inn: [], info: [], idx: [0, 1, 2, 2, 1, 3] }; for (const [s, t] of [[0, -9], [0, 9], [L, -9], [L, 9]]) { const p = fromRunway(s, t); b.pos.push(p[0], 0, p[1]); b.inn.push(0, 0); b.info.push(2, s, t); } add(build(b, M.strip, 7, 'aInfo', 3)); }
  // Markings: centre line, threshold bars, numbers
  const paint = []; for (let s = 62; s < L - 80; s += 50) paint.push([q(s, s + 30, -.23, .23), []]); for (const e of [0, 1]) { const S = v => e ? L - v : v; for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { const t = k * (1.5 + i * 1.75); paint.push([q(S(6), S(24), t - .55, t + .55), []]); } paint.push([q(S(1), S(2.2), -8.6, 8.6), []]); }
  { const b = bag(); for (const [r] of paint) polygon([r], 0, b); add(build(b, M.paint, 8)); }
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.font = 'bold 250px Arial, Helvetica, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('09', 128, 142); x.fillText('27', 384, 142); const tx = new THREE.CanvasTexture(c); tx.generateMipmaps = true; tx.anisotropy = 4; M.digits.uniforms.uTex.value = tx;
  for (const e of [0, 1]) { const S = v => e ? L - v : v, k = e ? -1 : 1, G = new THREE.BufferGeometry(), p = [], u = []; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [X, Z] = fromRunway(S(30 + a * 10), k * (-3.4 + b * 6.8)); p.push(X, 0, Z); u.push(e * .5 + (b * .5), a); } G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setIndex([0, 1, 2, 2, 1, 3]); add(plain(G, M.digits, 8)); }
  g.userData.box = [-720, -140, 850, 130]; return g;
}

export class Painter {
  constructor(renderer, baseTex, px = 2048) {
    this.r = renderer; shared.uBase.value = baseTex; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.groups = [];
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), M.base); quad.frustumCulled = false; quad.renderOrder = 0; this.scene.add(quad); this.px = px;
    this.levels = LEVELS.map((l, i) => { const t = new THREE.WebGLRenderTarget(px, px, { samples: i < 3 ? 4 : 0, stencilBuffer: true, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace }); t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return { rt: t, half: l.size / 2, c: new THREE.Vector2(1e9, 1e9), dirty: true }; });
    this.add(airfieldPaint());
  }
  add(g) { if (!g) return; this.scene.add(g); this.groups.push(g); const b = g.userData.box; for (const l of this.levels) if (!b || (b[0] < l.c.x + l.half && b[2] > l.c.x - l.half && b[1] < l.c.y + l.half && b[3] > l.c.y - l.half)) l.dirty = true; }
  invalidate() { for (const l of this.levels) l.dirty = true; }
  /* Repaint at most n of the canvases that no longer fit where you are */
  update(x, z, n = 1, ahead = [0, 0]) {
    for (const l of this.levels) { const step = l.half / 8, cx = Math.round((x + ahead[0] * l.half * .25) / step) * step, cz = Math.round((z + ahead[1] * l.half * .25) / step) * step, far = Math.max(Math.abs(cx - l.c.x), Math.abs(cz - l.c.y)); if (!(l.dirty || far > l.half * .24)) continue; if (n-- <= 0) return true; l.c.set(cx, cz); this.paint(l); l.dirty = false; } return false;
  }
  paint(l) {
    const { r, scene } = this; shared.uBox.value.set(l.c.x, l.c.y, l.half); shared.uPx.value = l.half * 2 / this.px; const cot = Math.min(6, 1 / Math.tan(Math.max(SUN.el, .05))); shared.uShade.value.set(-Math.sin(SUN.az) * cot, Math.cos(SUN.az) * cot);
    for (const g of this.groups) { const b = g.userData.box; g.visible = (!b || (b[0] < l.c.x + l.half && b[2] > l.c.x - l.half && b[1] < l.c.y + l.half && b[3] > l.c.y - l.half)) && !(g.userData.maxPx < shared.uPx.value); }
    const old = r.getRenderTarget(), tm = r.toneMapping, ac = r.autoClear; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(l.rt); r.autoClear = true; r.render(scene, this.cam); r.setRenderTarget(old); r.toneMapping = tm; r.autoClear = ac;
  }
}
