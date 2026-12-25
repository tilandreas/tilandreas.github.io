/* The cell in 3D: the picture. Materials, light, shadow, the softening in the distance, the camera and finding what was tapped. */
(function (root) {
  'use strict';
  var T = root.THREE, A = root.Anatomy;

  var NOISE = [
    'float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(.1,.2,.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    /* noise with its slope: x is the value, yzw the direction in which it rises */
    'vec4 nd(vec3 x){ vec3 i = floor(x), w = fract(x), u = w*w*(3.0-2.0*w), du = 6.0*w*(1.0-w);',
    ' float a=hash(i),b=hash(i+vec3(1,0,0)),c=hash(i+vec3(0,1,0)),d=hash(i+vec3(1,1,0)),e=hash(i+vec3(0,0,1)),f=hash(i+vec3(1,0,1)),g=hash(i+vec3(0,1,1)),h=hash(i+vec3(1,1,1));',
    ' float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;',
    ' return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z, du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z, k2+k5*u.z+k4*u.x+k7*u.z*u.x, k3+k6*u.x+k5*u.y+k7*u.x*u.y)); }'].join('\n');
  var WATER = 'vec3 water(vec3 d){ float t = clamp(d.y*.5+.5, 0., 1.); vec3 c = mix(vec3(.010,.040,.050), vec3(.035,.150,.175), smoothstep(.0,.75,t)); return c + vec3(.10,.24,.25) * pow(max(dot(d, normalize(vec3(-.45,.8,-.25))),0.), 5.); }';

  var VERT = [
    'varying vec3 vW, vN, vC, vO; uniform float uTime, uSway;',
    'void main(){',
    ' vec4 p = vec4(position, 1.); vec3 n = normal; vec3 col = vec3(1.);',
    ' #ifdef USE_COLOR', ' col = color;', ' #endif',
    ' #ifdef USE_INSTANCING', ' p = modelMatrix * instanceMatrix * p; n = mat3(modelMatrix) * mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0],instanceMatrix[0]), dot(instanceMatrix[1],instanceMatrix[1]), dot(instanceMatrix[2],instanceMatrix[2])));', ' #else', ' p = modelMatrix * p; n = mat3(modelMatrix) * n;', ' #endif',
    ' #ifdef USE_INSTANCING_COLOR', ' col = instanceColor;', ' #endif',
    ' vO = p.xyz;',
    /* the whole cell drifts a little, everything together, so that nothing comes apart */
    ' p.xyz += uSway * vec3(sin(uTime*.42+p.y*.55+p.z*.35), .7*sin(uTime*.36+p.x*.45+p.z*.3+1.), sin(uTime*.31+p.x*.5+p.y*.4+2.));',
    ' vW = p.xyz; vN = n; vC = col; gl_Position = projectionMatrix * viewMatrix * p; }'].join('\n');

  var FRAG = [
    'varying vec3 vW, vN, vC, vO; uniform vec3 uSun, uTint; uniform float uMode, uId, uDim, uPicked, uBump, uScale, uWet, uGlass, uLid, uOpen, uCut, uFog0, uFog1, uTime, uShade; uniform mat4 uSM; uniform highp sampler2D uSD;',
    NOISE, WATER,
    'float shadow(vec3 w, vec3 n){ if (uShade < .5) return 1.; vec4 q = uSM * vec4(w + n*(.07+.10*(1.-clamp(dot(n,uSun),0.,1.))), 1.); vec3 s = q.xyz*.5+.5; if (s.x<0.||s.x>1.||s.y<0.||s.y>1.) return 1.;',
    /* twelve looks around the place, in a spiral, for a soft edge */
    ' float r = 0., t = .0022; for (int i=0;i<12;i++) { float k = float(i), a = k*2.39996; r += step(s.z - t, texture2D(uSD, s.xy + vec2(cos(a),sin(a))*sqrt((k+.5)/12.)*.0030).r); } return r/12.; }',
    'void main(){',
    ' if (uLid > .5) { float h = 1. - clamp((vO.y - uCut)/6.2, 0., 1.); if (nd(vO*1.3).x*.35 + h*.65 < uOpen*1.02) discard; }',
    ' if (uMode > 1.5) { gl_FragColor = vec4(1.); return; }',
    ' if (uMode > .5) { if (uId < .5) discard; gl_FragColor = vec4(uId/255., 0., 0., 1.); return; }',
    ' vec3 V = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n,V) < 0.) n = -n;',
    ' float d = distance(cameraPosition, vW), mott = .5;',
    ' if (uBump > 0.) { vec4 a = nd(vO*uScale), b = nd(vO*uScale*2.7+3.1); float near = 1. - smoothstep(6., 26., d*uScale*.16); vec3 g = a.yzw + b.yzw*.7*near; g -= dot(g,n)*n; n = normalize(n - g*uBump*.30); mott = a.x*.6+b.x*.4; }',
    ' vec3 c = pow(vC*uTint, vec3(2.2)); c *= .74 + .52*mott;',
    ' float nv = clamp(dot(n,V),0.,1.), nl = dot(n,uSun), sh = shadow(vW, n), wrap = clamp((nl+.35)/1.35,0.,1.);',
    /* light that enters soft tissue comes out redder at the edge of the shade */
    ' vec3 key = vec3(1.,.93,.84)*2.35 * mix(pow(vec3(wrap),vec3(1.3)), pow(vec3(wrap), vec3(.85,1.35,1.5)), .7) * mix(.12, 1., sh);',
    ' vec3 sky = mix(vec3(.10,.085,.10), vec3(.34,.46,.50), n.y*.5+.5);',
    ' vec3 fill = vec3(.16,.13,.12) * clamp(dot(n, V),0.,1.);',
    ' vec3 col = c * (key + sky + fill);',
    ' col += c*c*vec3(1.2,.75,.6) * pow(1.-nv, 2.2) * .9;',                                      // glow through thin edges
    ' vec3 H = normalize(uSun+V); float nh = max(dot(n,H),0.), fr = .04 + .96*pow(1.-nv,5.);',
    ' col += uWet * sh * (pow(nh,70.)*.55 + pow(nh,14.)*.07) * step(-.1,nl) * vec3(1.,.97,.92);',
    ' vec3 r = reflect(-V,n); col += uWet * fr * mix(vec3(.02,.05,.06), vec3(.55,.75,.80), smoothstep(-.1,.9,r.y)) * .55 * mix(.45,1.,sh);',
    /* the cytosol is not clear water: what lies deep in it fades */
    ' float inside = 1. - smoothstep(-6., 1.2, vO.y); if (vO.y < uCut) col = mix(col, vec3(.075,.050,.055), inside*.45*step(uLid,.5));',
    ' float fog = 1. - exp(-pow(max(0., d-uFog0)/uFog1, 1.6)); col = mix(col, mix(vec3(.030,.085,.098), water(-V), .5), fog*.82);',
    ' float g = dot(col, vec3(.3,.5,.2)); col = mix(col, mix(mix(col, vec3(g), .5), vec3(.02,.075,.088), .5)*.62, uDim*(1.-uPicked)); col *= 1. + .16*uPicked*uDim; col += c*uPicked*uDim*pow(1.-nv,2.)*.5;',
    ' float al = 1.; if (uGlass > 0.) { al = clamp(uGlass*.45 + uGlass*2.1*pow(1.-nv,2.2) + pow(nh,70.)*uWet*.5, 0., .92); if (uId < .5) al = uOpen*(.012 + .20*pow(1.-nv,3.) + .10*pow(nh,50.)); }',
    ' col = col*(2.51*col+.03)/(col*(2.43*col+.59)+.14); gl_FragColor = vec4(pow(clamp(col,0.,1.), vec3(1./2.2)), al); }'].join('\n');

  var QUADV = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  var DEPTH = 'uniform highp sampler2D tD; uniform mat4 uPI; vec3 view(vec2 q){ vec4 p = uPI * vec4(vec3(q, texture2D(tD,q).r)*2.-1., 1.); return p.xyz/p.w; }';
  /* corners and gaps get less light from all around */
  var AO = ['varying vec2 u; uniform vec2 uPx; uniform float uR, uFocal;', DEPTH,
    /* this pass has half the size: read the depth in the middle of a dot, not on the line between two */
    'void main(){ vec2 u = (floor(u/uPx+.25)+.5)*uPx; vec3 p = view(u); if (-p.z > 250.) { gl_FragColor = vec4(1.); return; }',
    ' vec3 r = view(u+vec2(uPx.x,0.)), l = view(u-vec2(uPx.x,0.)), t = view(u+vec2(0.,uPx.y)), b = view(u-vec2(0.,uPx.y));',
    ' vec3 dx = abs(r.z-p.z) < abs(l.z-p.z) ? r-p : p-l, dy = abs(t.z-p.z) < abs(b.z-p.z) ? t-p : p-b; vec3 n = normalize(cross(dx,dy));',
    ' vec2 c4 = mod(floor(gl_FragCoord.xy), 4.); float a = mod((c4.x+4.*c4.y)*7., 16.)*.3927, o = 0.; vec2 s = vec2(uFocal*uPx.x/uPx.y, uFocal)*uR/-p.z*.5; s = min(s, vec2(.12));',
    ' for (int i=0;i<14;i++) { float k = (float(i)+.5)/14., q = a + float(i)*2.39996; vec3 v = view(u + vec2(cos(q),sin(q))*sqrt(k)*s) - p; float d = length(v); o += max(0., dot(v,n)/d - .06) * smoothstep(1., 0., d/(uR*1.6)); }',
    ' gl_FragColor = vec4(vec3(clamp(1. - o/14.*2.7, 0., 1.)), 1.); }'].join('\n');
  var JOIN = ['varying vec2 u; uniform sampler2D tC, tA; uniform vec2 uPx, uAPx; uniform float uFocus, uBlur;', DEPTH,
    'float ao(vec2 q, float z){ float s = 0., w = 0.; for (int y=-1;y<=2;y++) for (int x=-1;x<=2;x++) { vec2 o = q + (vec2(float(x),float(y))-.5)*uAPx; float k = exp(-abs(view(o).z - z)*3.) + .001; s += texture2D(tA,o).r*k; w += k; } return s/w; }',
    'void main(){ float z = view(u).z; vec3 c = texture2D(tC,u).rgb; float d = -z;',
    ' float coc = min(uBlur * smoothstep(.22, 1.6, abs(d-uFocus)/uFocus), uBlur);',
    ' if (coc > .7) { float w = 1.; for (int i=0;i<20;i++) { float a = float(i)*2.39996, r = sqrt((float(i)+.5)/20.)*coc; vec2 q = u + vec2(cos(a),sin(a))*r*uPx; float e = -view(q).z, k = e < d - .12*uFocus ? smoothstep(.22,1.6,abs(e-uFocus)/uFocus) : 1.; c += texture2D(tC,q).rgb*k; w += k; } c /= w; }',
    ' float a = d > 250. ? 1. : ao(u, z); c *= mix(vec3(.17,.09,.12), vec3(1.), a); gl_FragColor = vec4(c, 1.); }'].join('\n');
  var LAST = ['varying vec2 u; uniform sampler2D tC; uniform vec2 uPx; float L(vec3 c){ return dot(c, vec3(.3,.59,.11)); } vec3 g(vec2 o){ return texture2D(tC,u+o*uPx).rgb; }',
    'void main(){ vec3 m = g(vec2(0.)); float a=L(g(vec2(-1,-1))),b=L(g(vec2(1,-1))),c=L(g(vec2(-1,1))),d=L(g(vec2(1,1))),e=L(m), lo=min(e,min(min(a,b),min(c,d))), hi=max(e,max(max(a,b),max(c,d)));',
    ' if (hi-lo > max(.03, hi*.10)) { vec2 v = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); v = clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03125,.008)), -6., 6.); vec3 p = .5*(g(v*(-.1667))+g(v*.1667)), q = p*.5+.25*(g(v*-.5)+g(v*.5)); float l = L(q); m = (l<lo||l>hi) ? p : q; }',
    ' vec2 k = u-.5; m *= 1. - dot(k,k)*.55; gl_FragColor = vec4(m,1.); }'].join('\n');

  /* what lies in the nucleus is half lit when the nucleus has been chosen, and in the film only when it matters */
  var INNER = ['pore', 'chromatin', 'nucleolus'];

  function View(canvas, host, pickCb, hoverCb) {
    var me = this, renderer; this.ok = false;
    try { renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return; }
    var gl2 = renderer.capabilities.isWebGL2, small = Math.min(root.innerWidth, root.innerHeight) < 560;
    renderer.autoClear = false; renderer.sortObjects = true;
    var scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.1, 300), sun = new T.Vector3(-0.5, 0.86, 0.32).normalize();
    var shared = { uSun: { value: sun }, uMode: { value: 0 }, uDim: { value: 0 }, uOpen: { value: 0 }, uCut: { value: A.CUT }, uFog0: { value: 30 }, uFog1: { value: 40 }, uTime: { value: 0 }, uSway: { value: 0.05 },
      uShade: { value: 0 }, uSM: { value: new T.Matrix4() }, uSD: { value: null } };
    var WHITE = new T.Color(1, 1, 1);
    var mats = [];
    function mat(id, o) {
      var u = { uId: { value: id ? A.IDS.indexOf(id) + 1 : 0 }, uPicked: { value: 0 }, uBump: { value: o.bump || 0 }, uScale: { value: o.scale || 1 }, uWet: { value: o.wet === undefined ? 0.5 : o.wet }, uGlass: { value: o.glass || 0 }, uLid: { value: o.lid ? 1 : 0 }, uTint: { value: WHITE.clone() } }, k;
      for (k in shared) u[k] = shared[k];
      var m = new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: o.glass ? T.FrontSide : T.DoubleSide, vertexColors: !o.copies, transparent: !!o.glass, depthWrite: !o.glass });
      m.userData.id = id; m.userData.show = !!o.show; m.userData.part = o.part || ''; mats.push(m); return m;
    }
    var cell = A.build(mat, small); cell.objects.forEach(function (o) { if (o.userData.late) o.renderOrder = 2; if (o.userData.ghost) o.renderOrder = 3; scene.add(o); });
    /* the short films that show what a part does */
    var stories = {}, story = null, playing = 0, touched = false;
    Object.keys(root.Stories || {}).forEach(function (id) { var s = stories[id] = root.Stories[id](mat); s.fixed.concat(s.objects).forEach(function (o) { scene.add(o); }); });
    var sky = new T.Mesh(new T.SphereGeometry(200, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position, 1.); }',
      fragmentShader: 'varying vec3 d; ' + WATER + ' void main(){ vec3 c = water(normalize(d)); c = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); gl_FragColor = vec4(pow(c, vec3(1./2.2)), 1.); }' }));
    sky.renderOrder = -5; sky.frustumCulled = false; scene.add(sky);
    /* specks in the water around the cell */
    var dust = (function () {
      var r = root.Shapes.Random(3), p = [], i, v; for (i = 0; i < 260; i++) { v = r.dir().multiplyScalar(r.span(13, 34)); p.push(v.x, v.y, v.z); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      var m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uH: { value: 800 } }, vertexShader: 'uniform float uTime, uH; varying float a; void main(){ vec3 q = position + vec3(sin(uTime*.07+position.y), sin(uTime*.05+position.x), cos(uTime*.06+position.z)); vec4 p = viewMatrix*vec4(q,1.); gl_Position = projectionMatrix*p; gl_PointSize = clamp(uH*.19/-p.z, 1.5, uH*.03); a = smoothstep(4., 14., -p.z); }',
        fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(.62,.82,.84, a*.16*(1.-smoothstep(.2,1.,r))); }' }));
      m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m;
    })();

    /* ---------------------------------------------------------------- the passes after the picture */
    var quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), t0, tA, t1, passes; flat.add(quad); quad.frustumCulled = false;
    function pass(frag, u) { return new T.ShaderMaterial({ vertexShader: QUADV, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false }); }
    if (gl2) {
      var o = { minFilter: T.LinearFilter, magFilter: T.LinearFilter };
      t0 = new T.WebGLRenderTarget(4, 4, o); t0.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); tA = new T.WebGLRenderTarget(4, 4, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); t1 = new T.WebGLRenderTarget(4, 4, o);
      var PI = { value: camera.projectionMatrixInverse }, px = { value: new T.Vector2() }, apx = { value: new T.Vector2() }, tD = { value: t0.depthTexture };
      passes = { ao: pass(AO, { tD: tD, uPI: PI, uPx: px, uR: { value: 0.6 }, uFocal: { value: 1 } }),
        join: pass(JOIN, { tC: { value: t0.texture }, tA: { value: tA.texture }, tD: tD, uPI: PI, uPx: px, uAPx: apx, uFocus: { value: 10 }, uBlur: { value: 0 } }), last: pass(LAST, { tC: { value: t1.texture }, uPx: px }) };
      /* the cell hardly moves, so its shadow is drawn once */
      var ts = new T.WebGLRenderTarget(small ? 1536 : 2560, small ? 1536 : 2560, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }); ts.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
      var lamp = new T.OrthographicCamera(-12, 12, 12, -12, 1, 45); lamp.position.copy(sun).multiplyScalar(22); lamp.lookAt(0, 0, 0); lamp.updateMatrixWorld();
      shared.uMode.value = 2; shared.uOpen.value = 1; shared.uSway.value = 0; sky.visible = dust.visible = false; cell.objects.forEach(function (o) { o.visible = !(o.userData.ghost || o.userData.lid || o.userData.late || o.userData.moving); });
      renderer.setRenderTarget(ts); renderer.clear(); renderer.render(scene, lamp); renderer.setRenderTarget(null);
      shared.uMode.value = 0; shared.uSway.value = 0.05; sky.visible = dust.visible = true; cell.objects.forEach(function (o) { o.visible = true; });
      shared.uSM.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); shared.uSD.value = ts.depthTexture; shared.uShade.value = 1;
    }
    function draw(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(flat, oc); }

    /* ---------------------------------------------------------------- camera */
    var cam = { x: 0, y: -0.6, z: 0, d: 60, turn: 0.3, tilt: 0.95 }, goal = null, size = { w: 1, h: 1 }, free = null, px0 = 1, dirty = true;
    var level = 0, LEVELS = [2, 1.5, 1.15, 0.85, 0.35],                 /* the last is for the tests only */ fancy = true, locked = false, moving = true, openGoal = 0, picked = null, time = 0;
    function lens() { return Math.tan(camera.fov * Math.PI / 360); }
    /* how far away the camera must stand to show w by h units in the part of the canvas that nothing covers */
    function reach(w, h) { var f = free || { w: size.w, h: size.h }; return Math.max(w * size.h / f.w, h * size.h / f.h) / lens(); }
    function place() {
      cam.d = Math.max(1.6, Math.min(130, cam.d)); cam.tilt = Math.max(0.06, Math.min(2.4, cam.tilt)); var l = Math.hypot(cam.x, cam.y, cam.z); if (l > 9) { cam.x *= 9 / l; cam.y *= 9 / l; cam.z *= 9 / l; }
      camera.position.set(cam.x + cam.d * Math.sin(cam.tilt) * Math.sin(cam.turn), cam.y + cam.d * Math.cos(cam.tilt), cam.z + cam.d * Math.sin(cam.tilt) * Math.cos(cam.turn));
      camera.lookAt(cam.x, cam.y, cam.z); camera.near = Math.max(0.08, cam.d * 0.03); offset(); camera.updateMatrixWorld();
      var whole = Math.max(0, cam.d - 14); shared.uFog0.value = cam.d * 0.95 + whole * 0.25; shared.uFog1.value = 5 + cam.d * 0.9;
    }
    function shift() { return free ? [size.w / 2 - free.x - free.w / 2, size.h / 2 - free.y - free.h / 2] : [0, 0]; }
    function offset() { var s = shift(); camera.aspect = size.w / size.h; camera.setViewOffset(size.w, size.h, s[0], s[1], size.w, size.h); }
    function fly(to, ms) {
      if (to.turn !== undefined) { while (to.turn - cam.turn > Math.PI) to.turn -= 2 * Math.PI; while (to.turn - cam.turn < -Math.PI) to.turn += 2 * Math.PI; }
      if (!ms) { for (var k in to) cam[k] = to[k]; goal = null; } else { goal = { from: { x: cam.x, y: cam.y, z: cam.z, d: cam.d, turn: cam.turn, tilt: cam.tilt }, to: to, t: 0, ms: ms }; } dirty = true;
    }
    this.home = function (ms, d) { fly({ x: 0, y: -0.9, z: 0.2, d: reach(small ? 10 : 11.3, 7.6) * (d || 1), turn: 0.3, tilt: free && free.h > free.w * 1.2 ? 0.66 : 0.9 }, ms); };
    this.go = function (id, ms) { var a = cell.anchors[id]; if (a) fly({ x: a.p.x, y: a.p.y, z: a.p.z, d: reach(a.r, a.r), turn: a.turn, tilt: a.tilt }, ms); };
    this.opened = function () { return shared.uOpen.value === 1; };
    this.busy = function () { return !!goal && goal.to.turn !== undefined; };
    /* play the film of a part from the time t; without a part, stop it */
    this.play = function (id, t, ms) {
      var s = stories[id] || null; if (story && story !== s) story.objects.forEach(function (o) { o.visible = false; });
      if (story !== s) touched = false;
      if (s) { playing = t || 0; s.set(playing, time); s.objects.forEach(function (o) { o.visible = true; }); if (story !== s) { var v = s.view; fly({ x: v.p.x, y: v.p.y, z: v.p.z, d: reach(v.r * 0.86, v.r), turn: v.turn, tilt: v.tilt }, ms); } }
      story = s; dirty = true;
    };
    /* a step can move the camera closer; not when the visitor has taken over */
    this.look = function (v, ms) { if (!touched) fly({ x: v.p.x, y: v.p.y, z: v.p.z, d: reach(v.r * 0.86, v.r) }, ms); };
    this.touch = function () { dirty = true; };
    this.story = function (id) { return stories[id] || null; };
    this.playing = function () { return story ? playing : -1; };
    this.zoom = function (k) { fly({ d: cam.d * k }, 260); };
    this.pick = function (id) { picked = id; dirty = true; };
    this.open = function (yes, now) { openGoal = yes ? 1 : 0; if (now) shared.uOpen.value = openGoal; dirty = true; };
    this.move = function (yes) { moving = yes; dirty = true; };
    this.setFree = function (f) { free = f; dirty = true; };
    this.lock = function (n) { locked = true; level = n; fancy = true; me.resize(); };

    this.resize = function () {
      size.w = Math.max(1, host.clientWidth); size.h = Math.max(1, host.clientHeight); px0 = Math.min(LEVELS[level], Math.max(level ? 0 : 1.5, root.devicePixelRatio || 1));
      if (level >= 3) fancy = false;
      renderer.setPixelRatio(px0); renderer.setSize(size.w, size.h, false);
      if (gl2) {
        var w = Math.round(size.w * px0), h = Math.round(size.h * px0), aw = Math.ceil(w / 2), ah = Math.ceil(h / 2);
        t0.setSize(w, h); t1.setSize(w, h); tA.setSize(aw, ah); px.value.set(1 / w, 1 / h); apx.value.set(1 / aw, 1 / ah);
      }
      dust.material.uniforms.uH.value = size.h * px0; dirty = true;
    };

    /* what is at a place on the screen: every element is drawn once more in a colour that is its number */
    var N = 13, tp = new T.WebGLRenderTarget(N, N, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), bytes = new Uint8Array(N * N * 4);
    this.at = function (x, y, near) {
      var s = shift(), i, best = null, bd = 1e9, half = (N - 1) / 2;
      camera.setViewOffset(size.w, size.h, s[0] + x - N / 2, s[1] + y - N / 2, N, N); shared.uMode.value = 1; sky.visible = dust.visible = false;
      renderer.setRenderTarget(tp); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(tp, 0, 0, N, N, bytes); renderer.setRenderTarget(null);
      shared.uMode.value = 0; sky.visible = dust.visible = true; offset();
      for (i = 0; i < N * N; i++) if (bytes[i * 4]) { var d = Math.hypot(i % N - half, Math.floor(i / N) - half), id = A.IDS[bytes[i * 4] - 1]; if (id === 'cytosol') d += 4; if (d < bd && d <= (near || 6)) { bd = d; best = id; } }
      return best;
    };
    var pv = new T.Vector3();
    this.screen = function (id) {
      var a = id.x === undefined ? cell.anchors[id] : { p: id, r: 0 }; if (!a) return null; pv.copy(a.p).project(camera);
      return Math.abs(pv.z) > 1 ? null : { x: (pv.x + 1) / 2 * size.w, y: (1 - pv.y) / 2 * size.h, r: a.r * size.h / 2 / lens() / cam.d };
    };

    /* ---------------------------------------------------------------- fingers, mouse and wheel */
    var fingers = {}, start = null, spread = 0;
    function list() { return Object.keys(fingers).map(function (k) { return fingers[k]; }); }
    function pan(dx, dy) {
      var k = 2 * lens() * cam.d / size.h, r = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), u = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      cam.x -= (r.x * dx - u.x * dy) * k; cam.y -= (r.y * dx - u.y * dy) * k; cam.z -= (r.z * dx - u.z * dy) * k; dirty = true;
    }
    function spot(e) { var b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
    /* zoom so that the place under the finger or the pointer stays where it is */
    function closer(k, x, y) {
      var s = shift(), d = cam.d, cx = size.w / 2 - s[0], cy = size.h / 2 - s[1]; cam.d = Math.max(1.6, Math.min(130, d * k));
      var q = d / cam.d - 1; pan(-(x - cx) * q, -(y - cy) * q);
    }
    canvas.addEventListener('pointerdown', function (e) { canvas.setPointerCapture(e.pointerId); fingers[e.pointerId] = spot(e); goal = null; touched = true; var l = list(); start = l.length === 1 ? { x: l[0].x, y: l[0].y, far: 0, b: e.button } : null; if (l.length === 2) spread = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); });
    canvas.addEventListener('pointermove', function (e) {
      var f = fingers[e.pointerId], q = spot(e); if (!f) { if (e.pointerType === 'mouse') me.hover = q; return; }
      var dx = q.x - f.x, dy = q.y - f.y, l = list(); fingers[e.pointerId] = q; if (start) start.far += Math.abs(dx) + Math.abs(dy);
      if (l.length === 1) { if (start && start.far < 5) return; if (e.shiftKey || (start && start.b === 2)) pan(dx, dy); else { cam.turn -= dx * 0.006; cam.tilt -= dy * 0.006; } }
      else if (l.length === 2) { l = list(); var s = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y); if (s > 10 && spread > 10) closer(spread / s, (l[0].x + l[1].x) / 2, (l[0].y + l[1].y) / 2); spread = s; pan(dx / 2, dy / 2); }
      dirty = true;
    });
    function up(e) { if (!fingers[e.pointerId]) return; delete fingers[e.pointerId]; if (e.type === 'pointerup' && start && start.far < 8 && !start.b) pickCb(me.at(start.x, start.y, 6), start); start = null; }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('pointerleave', function () { me.hover = null; hoverCb(null); });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); goal = null; touched = true; var q = spot(e); closer(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * 0.0035), q.x, q.y); }, { passive: false });
    canvas.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (k) { cam.turn += k[0]; cam.tilt += k[1]; goal = null; dirty = true; e.preventDefault(); } else if (e.key === '+' || e.key === '=') me.zoom(0.75); else if (e.key === '-') me.zoom(1.33);
    });

    /* ---------------------------------------------------------------- one picture */
    var slow = 0, hoverAt = 0;
    this.frame = function (now, dt) {
      if (goal) {
        goal.t = Math.min(1, goal.t + dt * 1000 / goal.ms); var e = goal.t < 0.5 ? 4 * Math.pow(goal.t, 3) : 1 - Math.pow(-2 * goal.t + 2, 3) / 2, k;
        for (k in goal.to) cam[k] = k === 'd' ? goal.from.d * Math.pow(goal.to.d / goal.from.d, e) : goal.from[k] + (goal.to[k] - goal.from[k]) * e;
        if (goal.t === 1) goal = null; dirty = true;
      }
      var dim = shared.uDim.value, want = picked ? 1 : 0, s = moving ? Math.min(1, dt * 7) : 1;
      if (Math.abs(dim - want) > 0.004) { shared.uDim.value += (want - dim) * s; dirty = true; } else shared.uDim.value = want;
      var lit = {}; if (story) story.steps.forEach(function (q) { if (playing >= q.at) lit = q.lit || {}; });
      if (picked) mats.forEach(function (m) { var u = m.uniforms.uPicked, d = m.userData, w = d.id === picked ? 1 : picked === 'nucleus' && !story && INNER.indexOf(d.id) >= 0 ? 0.5 : 0; if (story) { w = d.show ? 1 : w * 0.12; if ((d.show ? d.part : d.id) in lit) w = lit[d.show ? d.part : d.id]; } u.value += (w - u.value) * (story ? s : 1); });
      var op = shared.uOpen.value; if (op !== openGoal) { shared.uOpen.value = moving ? Math.max(0, Math.min(1, op + (openGoal > op ? 1 : -1) * dt / 1.9)) : openGoal; dirty = true; }
      if (me.hover && !goal && now - hoverAt > 110 && !list().length) { hoverAt = now; var h = me.hover; if (me.last !== h) { me.last = h; hoverCb(me.at(h.x, h.y, 2), h); dirty = true; } }
      if (moving) { time += dt; shared.uTime.value = time; cell.place(time); dirty = true; }
      if (story && moving && !me.held) { playing += dt; if (playing >= story.long) { if (me.ended) me.ended(); else me.play(null); } dirty = true; }
      if (story && dirty) story.set(playing, time);
      if (!dirty) return false;
      cell.objects.forEach(function (o) { if (o.userData.lid) o.visible = shared.uOpen.value < 1; if (o.userData.ghost || o.userData.rim) o.visible = shared.uOpen.value > 0; });
      place(); dirty = false;
      if (gl2 && fancy) {
        passes.ao.uniforms.uR.value = Math.max(0.1, Math.min(0.85, cam.d * 0.03)); passes.ao.uniforms.uFocal.value = 1 / lens(); passes.join.uniforms.uFocus.value = cam.d;
        passes.join.uniforms.uBlur.value = 7 * px0 * Math.max(0, Math.min(1, (24 - cam.d) / 16));
        renderer.setRenderTarget(t0); renderer.clear(); renderer.render(scene, camera); draw(passes.ao, tA); draw(passes.join, t1); draw(passes.last, null);
      } else { renderer.setRenderTarget(null); renderer.clear(); renderer.render(scene, camera); }
      /* a slow device gets a plainer picture, and in the end a still one */
      if (!locked && dt > 0 && dt < 0.5) { slow += dt > 0.042 ? 1 : -0.6; slow = Math.max(0, slow); if (slow > 22) { slow = 0; if (level < 3) { level++; me.resize(); } else if (moving) { moving = false; if (me.still) me.still(); } } }
      return true;
    };
    /* for the tests: how many triangles there are, and which elements the picture shows, with how many dots each */
    this.info = function () { var t = 0, by = {}; cell.objects.forEach(function (o) { var k = o.geometry.index ? o.geometry.index.count / 3 * (o.count || 1) : o.geometry.attributes.position.count / 3 * (o.count || 1); t += k; by[o.userData.id] = Math.round((by[o.userData.id] || 0) + k); }); return { triangles: Math.round(t), by: by }; };
    this.nearest = function (id) { var m = 1e9, q = new T.Vector3(); cell.objects.forEach(function (o) { if (o.userData.id !== id || o.count) return; var a = o.geometry.attributes.position, i; for (i = 0; i < a.count; i++) m = Math.min(m, q.fromBufferAttribute(a, i).distanceTo(A.NUCLEUS)); }); return m; };
    this.census = function () {
      var w = 200, h = Math.round(200 * size.h / size.w), r = new T.WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4), n = {}, i, id; place(); shared.uMode.value = 1; sky.visible = dust.visible = false;
      renderer.setRenderTarget(r); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera); renderer.readRenderTargetPixels(r, 0, 0, w, h, px); renderer.setRenderTarget(null); r.dispose(); shared.uMode.value = 0; sky.visible = dust.visible = true;
      for (i = 0; i < w * h; i++) if (px[i * 4]) { id = A.IDS[px[i * 4] - 1]; n[id] = (n[id] || 0) + 1; } return n;
    }; this.cam = cam; this.anchors = cell.anchors; this.ok = true; this.quality = function () { return level; };
    this.resize(); this.home(0);
  }
  root.View = View;
})(typeof self !== 'undefined' ? self : this);
