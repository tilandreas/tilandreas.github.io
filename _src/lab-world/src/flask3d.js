/* The flask of cells, in 3D: what the student faces at the protein expression bench. pov.js puts it above the bench.
   A baffled flask stands on a shaker that hovers above the bench top. It is filled to a fifth of its volume and never more,
   because the space above the liquid lets the air in; the marks on the glass stand at one to four fifths. Every job done takes
   the culture a step further: the medium gets cloudier and the cells double. At the end the culture is poured into a tube and
   spun, which leaves a pellet and an empty flask.
   Shapes, colours and the number of cells are illustrative. Lengths are in squares of the floor, as in models.js. */
(function (root) {
  'use strict';
  var HIGH = 0.75, NECK = 0.068, GLASS = 0.01, MEAN = 0.5536;   // the flask. In the direction MEAN its dents are as deep as they are on average
  var SEAT = [0.03, 1.145, 0.29], LIP = [0.432, 1.41];   // where the flask stands, and the point over the tube at which it pours
  var TUBE = [0.465, 0.942, 0.3], LONG = 0.38, WIDE = 0.074, LEAN = 0.42;   // where the tube stands, its size, and how far it leans out when it is spun
  var MANY = 48, BORN = [0, 12, 24, 48];   // the cells: all of them, and those there are at each step

  function ramp(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
  function span(t, a, b) { t = ramp(t, a, b); return t * t * (3 - 2 * t); }
  function spread(i, k) { return (0.5 + i * k) % 1; }   // numbers between 0 and 1 that look like chance, but are the same every time
  function wall(y, a) {   // how wide the flask is at the height y, in the direction a: a cone, a neck and a lip, with four dents near the floor, the baffles
    var c = 0.25 - 0.345 * y, d = c - NECK, r = (c + NECK + Math.sqrt(d * d + 0.0009)) / 2, k = 0.04;
    if (y < k) r -= k - Math.sqrt(k * k - (k - y) * (k - y));
    return r + 0.014 * Math.exp(-Math.pow((y - 0.735) / 0.012, 2)) - 0.05 * Math.pow(Math.abs(Math.sin(2 * a)), 14) * (1 - span(y, 0, 0.2));
  }
  function bore(y) {   // the same for the tube: a cone and a cylinder
    var c = 0.018 + 0.45 * y, d = c - WIDE, r = (c + WIDE - Math.sqrt(d * d + 0.0002)) / 2, k = 0.014;
    return y < k ? r * Math.sqrt(1 - (1 - y / k) * (1 - y / k)) : r;
  }

  /* how a liquid stands in the flask when the flask is turned to one side */
  function under(turn, h) {   // the volume below the height h, slice by slice
    var v = 0, c = Math.cos(turn), n = Math.max(0.1, Math.sin(turn)), step = (HIGH - GLASS) / 60, i, y, r, x;
    for (i = 0; i < 60; i++) { y = GLASS + (i + 0.5) * step; r = wall(y, MEAN) - GLASS; x = (y * c - h) / n; v += step * (x <= -r ? Math.PI * r * r : x >= r ? 0 : r * r * Math.acos(x / r) - x * Math.sqrt(r * r - x * x)); }
    return v;
  }
  function lip(turn) { return HIGH * Math.cos(turn) - MOUTH * Math.sin(turn); }
  function level(turn, v) { var a = -0.8, b = 0.8, i, m; for (i = 0; i < 18; i++) { m = (a + b) / 2; if (under(turn, m) < v) a = m; else b = m; } return m; }   // the height at which the volume v stands
  function brim(v) { var a = 1, b = 2, i, m; for (i = 0; i < 18; i++) { m = (a + b) / 2; if (under(m, lip(m)) > v) a = m; else b = m; } return m; }   // how far to turn the flask until no more than v stays in
  function fall(u, out) { out[0] = LIP[0] - 0.014 + 0.047 * (1 - Math.exp(-5 * u)); out[1] = LIP[1] + 0.008 - 0.06 * u - 0.36 * u * u; return out; }   // the way from the lip into the tube
  var MOUTH = wall(HIGH, 0) - GLASS, FULL = under(0, HIGH) / 5, DEEP = level(0, FULL);

  /* The shaders, with W, N, E: the place, the way it faces and the eye, seen from the group; L: the place in its own shape, and D: the way from
     there to the eye; and for things that are there many times I: three numbers of its own. edge() is a sharp edge without steps, ease() is
     smoothstep(), which may not run down in every browser. */
  var VERTEX = 'uniform mat4 G; varying vec3 W, N, E, L, D, I;\nvoid main() { mat4 m = modelMatrix; L = position;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix; I = instanceColor;\n#endif\n' +
    'vec4 p = m * vec4(position, 1.); D = (cameraPosition - p.xyz) * mat3(m); W = (p.xyz - G[3].xyz) * mat3(G); E = (cameraPosition - G[3].xyz) * mat3(G); N = mat3(m) * normal * mat3(G); gl_Position = projectionMatrix * viewMatrix * p; }';
  var HEAD = 'varying vec3 W, N, E, L, D, I;\nfloat edge(float d) { return clamp(.5 - d / (fwidth(d) + 1e-5), 0., 1.); }\nfloat ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }\n', TAIL = '\n#include <encodings_fragment>\n}';
  // glass: clear where one looks straight at it, a dark line where it turns away, two lamps mirrored in it, and a scale: a mark at each of the heights at, the lowest the longest
  var CLEAR = 'uniform vec3 tint, line; uniform vec4 at; uniform float fill, lamps;\nvoid main() { vec3 n = normalize(N), v = normalize(E - W), r = reflect(-v, n);\n' +
    'float rim = pow(max(0., 1. - abs(dot(n, v))), 2.2), a = mix(fill, .95, rim); vec3 c = mix(tint, line, ease(.12, .7, rim));\n' +
    'if (lamps > 0.) { float lamp = ease(-.1, .2, r.y) * mix(.45, 1., ease(2., 6., L.y / lamps)) * max(ease(.05, .0, abs(r.x + .62) - .09), .7 * ease(.04, .0, abs(r.x - .8) - .02));\n' +
    'vec4 q = abs(vec4(L.y) - at); float low = step(q.x, .01), s = atan(L.x, L.z) * length(L.xz) / lamps - 1.05, m = step(0., L.z) * edge(max(max(-s, s - .6 - .8 * low) * lamps, min(min(q.x, q.y), min(q.z, q.w)) - .0016 - .0008 * low));\n' +
    'c = mix(mix(c, vec3(1.), lamp), line, m); a = max(a, max(lamp, m) * .8); }\ngl_FragColor = vec4(c, a);' + TAIL;
  /* What the liquid and the cells in it share. P: the surface, a plane. inner(): how wide the flask is inside, as in wall(). skim(): how much there is of what
     lies on the surface, at the place s, which is q in the vessel's own measures: foam along the wall, which is k from the middle, and two lamps mirrored in
     the rest, bent by the swirl. Below 0: outside the vessel. It is drawn over the cells as well, so that they are seen to be in the liquid and not on it. */
  var WET = 'uniform vec4 P; uniform float spin;\nfloat inner(vec3 q) { float d = .182 - .345 * q.y; return .058 + .5 * (d + sqrt(d * d + .0009)) - .05 * pow(abs(sin(2. * atan(q.z, q.x))), 14.) * ease(.2, .0, q.y); }\n' +
    'float skim(vec3 s, vec3 q, float k) { float w = atan(q.z, q.x), r = length(q.xz), shore = min(k - r, q.y - .01), soft = fwidth(shore); if (shore < -.004) return -1.;\n' +
    'vec3 h = reflect(normalize(s - E), normalize(P.xyz + .045 * cos(2. * w + 16. * r - spin) * vec3(q.x, 0., q.z) / (r + .01)));\n' +
    'return max(.6 * ease(.011 + soft, .004 - soft, shore + .0015 * sin(9. * w - spin)), .42 * max(ease(.031, .018, abs(h.x)), .7 * ease(.012, .005, abs(h.x - .075))) * ease(-.15, .25, h.y)); }\n';
  // liquid: the whole inside of a vessel, cut off at the plane P, so it stays level however the vessel is turned. Through the cut one sees the far wall, which is
  // painted as the surface where the line of sight meets the plane. narrow: it is the tube. Below cake: a pellet
  var LIQUID = WET + 'uniform vec3 body, top; uniform float thick, cake, narrow;\nvoid main() { float up = dot(W, P.xyz) - P.w, e = dot(E, P.xyz) - P.w, a = edge(up), d = edge(L.y - cake - .3 * L.x) * step(1e-3, cake); if (a <= 0.) discard; vec3 c;\n' +
    'if (gl_FrontFacing) { c = body * (.86 + .2 * normalize(N).y) * mix(.9, 1.04, ease(-.06, 0., up)); c = mix(c, top * 1.08, ease(-.012, -.004, up)); a *= thick; }\n' +
    'else { float t = up / min(up - e, -1e-4); vec3 q = L + D * t; float k = narrow > 0. ? min(.068, .012 + .45 * q.y) : inner(q), r = length(q.xz) / k, z = skim(mix(W, E, t), q, k);\n' +
    'c = mix(mix(top, body, .3 * ease(.95, .1, r)), top * 1.12, .7 * ease(.55, 1., sin(2. * atan(q.z, q.x) + r * 6. - spin)) * ease(.1, .4, r) * ease(1., .7, r));\n' +
    'c = z < 0. ? body : mix(c, vec3(1., .99, .97), z); a *= max(mix(thick, 1., .3), 1.2 * z); }\n' +
    'c = mix(c, gl_FrontFacing ? vec3(.46, .225, .06) * (.62 + .45 * dot(normalize(N), normalize(E - W)) + .35 * ease(.01, .002, cake + .3 * L.x - L.y)) : vec3(.66, .38, .14), d); gl_FragColor = vec4(c, max(a, d));' + TAIL;
  // a cell: a rod with golden specks in it, fainter the more liquid there is in front of it, up to the surface or to the glass. In the pellet one sees only the
  // middle speck of it, or the pellet would be a heap of grains. R: where the flask is, and how far it is turned. I: how golden, how clear (0: by the liquid), how
  // far packed into the pellet
  var CELL = WET + 'uniform vec4 R; uniform vec3 body, skin, line, pale, gold; uniform float murk;\nfloat speck(vec3 p, float r) { vec3 d = normalize(D), q = p - L; return length(q - d * dot(q, d)) - r; }\n' +
    'void main() { vec3 n = normalize(N), v = normalize(E - W), q = W - R.xyz, d = v; float up = dot(W, P.xyz) - P.w, t = up / min(up - dot(E, P.xyz) + P.w, -1e-4), over = t * distance(W, E);\n' +
    'mat2 m = mat2(cos(R.w), sin(R.w), -sin(R.w), cos(R.w)); q.xy = m * q.xy; d.xy = m * d.xy; float k = inner(q), i = dot(d.xz, d.xz) + 1e-4, j = dot(q.xz, d.xz), front = (sqrt(max(0., j * j + i * (k * k - dot(q.xz, q.xz)))) - j) / i;\n' +
    'vec3 c = mix(line, mix(skin, pale, I.z) * (.9 + .16 * n.y), ease(.2, .62, dot(n, v)));\n' +
    'float b = min(speck(vec3(.0, -.004, .0), .006), min(speck(vec3(-.0175, .003, .001), .005), speck(vec3(.0175, .003, -.001), .005)) + .007 * I.z) + .008 * (1. - I.x), g = I.x * .6 * exp(-max(b, 0.) * 420.), a = mix(1., max(g, edge(b)), I.z);\n' +
    'c = mix(mix(c, gold, g), gold * 1.25, edge(b)); if (I.y > 0.) c = mix(body, c, I.y);\n' +
    'else { q += d * over; k = inner(q); c = mix(mix(body, c, exp(-max(0., min(over, front)) * murk)), vec3(1., .99, .97), max(0., skim(mix(W, E, t), q, k)) * ease(.0, -.004, up) * ease(-.001, .001, k - length(q.xz))); }\n' +
    'if (a < .3) discard; gl_FragColor = vec4(c, a);' + TAIL;
  // soft things: 0 a shade on the bench, 1 a warm glow, 2 a star. I: which of them, how strong
  var SOFT = 'uniform vec3 dark, warm, gold;\nvoid main() { vec2 q = L.xy * 2.; float d = dot(q, q), s = sqrt(abs(q.x)) + sqrt(abs(q.y)); vec4 c = vec4(dark, .42 * exp(-d * 5.5));\n' +
    'if (I.x > .5) c = vec4(warm, .7 * exp(-d * 4.) - .014); if (I.x > 1.5) c = vec4(mix(gold, vec3(1., .95, .7), ease(.7, .3, s)), edge(s - .92)); gl_FragColor = vec4(c.rgb, max(0., c.a) * I.y);' + TAIL;
  // the blur the tube draws behind it while it is spun
  var BLUR = 'uniform vec3 body, cap; uniform float show;\nvoid main() { float k = fract(-atan(L.z, L.x) / 6.2832), l = ease(.72, .8, fract(L.y * 21.));\n' +
    'gl_FragColor = vec4(mix(mix(body, cap, step(-.09, L.y)), vec3(1.), .12 + .8 * l), show * (.72 + .2 * l) * (1. - k));' + TAIL;

  function make(s) {
    var T = s.T, g = new T.Group(), flask = new T.Group(), foil = new T.Group(), tube = new T.Group(), way = [0, 0], next = [0, 0], i;
    g.add(flask, foil, tube);

    function skin(n, rows, f, sorted) {   // a skin of rings with n corners each; f(row, angle) gives the points. Sorted: what is further from the student is drawn first, or see-through things look wrong
      var p = [], ix = [], geo = new T.BufferGeometry(), all = [], a, b;
      function near(q) { return Math.sin((q[1] + 0.5) / n * 2 * Math.PI); }
      for (b = 0; b < rows; b++) for (a = 0; a < n; a++) { p.push.apply(p, f(b, a / n * 2 * Math.PI)); if (b < rows - 1) all.push([b, a]); }
      if (sorted) all.sort(function (q, r) { return near(q) - near(r) || q[0] - r[0]; });
      all.forEach(function (q) { var i = q[0] * n + q[1], j = q[0] * n + (q[1] + 1) % n; ix.push(i, i + n, j, j, i + n, j + n); });
      geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals(); return geo;
    }
    function vessel(rows, radius, inset) {   // for skin(): a glass, or, set in a little, what is in it. The rows are heights; below 0 they are parts of the floor
      return function (b, a) { var q = rows[b], y = Math.max(0, q), r = (q < 0 ? 1 + q : 1) * Math.max(0, radius(y, a) - inset); return [Math.cos(a) * r, inset + y * (1 - inset / rows[rows.length - 1]), Math.sin(a) * r]; };
    }
    function num(v) { return { value: v }; } function hue(c) { return num(s.col(c)); }
    function paint(uniforms, body, o) {
      uniforms.G = num(g.matrixWorld);
      return new T.ShaderMaterial(Object.assign({ uniforms: uniforms, vertexShader: VERTEX, fragmentShader: HEAD + body, extensions: { derivatives: true }, transparent: true, depthWrite: false }, o));
    }
    function mesh(to, geo, mat, order) { var m = new T.Mesh(geo, mat); m.renderOrder = order; to.add(m); return m; }   // the glass of the room has the orders 1 and 2
    function herd(geo, n, mat, order) {   // the same shape n times; whoever throws the shape away frees the places of all of them as well
      var m = new T.InstancedMesh(geo, mat, n); m.renderOrder = order; m.frustumCulled = false; m.setColorAt(0, new T.Color(0, 0, 0)); g.add(m); geo.addEventListener('dispose', function () { m.dispose(); }); return m;
    }

    /* the flask, and what is in it */
    var ROWS = [-1, -0.5, -0.1, 0, 0.004, 0.012, 0.024, 0.04, 0.06, 0.085, 0.11, 0.14, 0.17, 0.2, 0.27, 0.36, 0.42, 0.46, 0.49, 0.52, 0.55, 0.6, 0.7, 0.72, 0.728, 0.736, 0.744, HIGH];
    var cut = num(new T.Vector4()), pool = num(new T.Vector4()), body = hue('#ffffff'), top = hue('#ffffff'), thick = num(1), murk = num(1), spin = num(0), glass = skin(72, ROWS.length, vessel(ROWS, wall, 0));
    mesh(flask, glass, paint({ tint: hue('#e4eff1'), line: hue('#5a8b9b'), fill: num(0.6), lamps: num(0) }, CLEAR, { side: T.BackSide }), 4);
    mesh(flask, glass, paint({ tint: hue('#e6f3f5'), line: hue('#2f6f84'), fill: num(0.08), lamps: num(0.05), at: num(new T.Vector4(DEEP, level(0, FULL * 2), level(0, FULL * 3), level(0, FULL * 4))) }, CLEAR), 9);
    mesh(flask, skin(72, ROWS.length, vessel(ROWS, wall, GLASS), true), paint({ P: cut, body: body, top: top, thick: thick, spin: spin, cake: num(0), narrow: num(0) }, LIQUID, { side: T.DoubleSide }), 6);

    /* a loose lid of foil */
    var FOIL = [[0, 0.03], [0.5, 0.034], [0.86, 0.03], [1.05, 0.016], [1.12, -0.005], [1.1, -0.035], [1.06, -0.065], [1.16, -0.1], [1.3, -0.118]];
    var hood = skin(38, FOIL.length, function (b, a) {
      var q = FOIL[b], k = b > 2 ? 1 : 0.3, r = q[0] * 0.083 * (1 + k * 0.05 * Math.sin(a * 11 + b * 2.1 + 2 * Math.sin(a * 3 + b)) + k * 0.035 * Math.sin(a * 17 + b * 4));
      return [Math.cos(a) * r, q[1] + k * 0.005 * Math.sin(a * 7 + b * 3), Math.sin(a) * r];
    }).toNonIndexed();   // no shared corners, so every crease shows
    hood.computeVertexNormals(); foil.add(new T.Mesh(hood, new T.MeshStandardMaterial({ color: s.col('#dfe6ea'), roughness: 0.32, metalness: 0.6, side: T.DoubleSide })));

    /* the shaker: a base that is still and a plate that moves on it. A smaller plate holds the tube */
    function plate(r, colour, pegs, away, high, thin, lean) {   // the pegs stand at these angles, this far from the middle
      var k = s.kit(); k.lathe([[0, -0.028], [r * 0.9, -0.028], [r * 0.985, -0.021], [r, -0.013], [r * 0.985, -0.005], [r * 0.94, 0], [0, 0]], 0, 0, 0, '#344157'); k.cyl(r * 1.008, r * 1.008, 0.008, 0, -0.021, 0, colour, { seg: 48 });
      if (lean) k.cyl(0.24, 0.24, 0.004, 0, 0, 0, '#9fb0b9', { seg: 48 });
      pegs.forEach(function (a) { var c = Math.cos(a), n = Math.sin(a), q = away - lean * high / 2; k.cyl(thin * 0.85, thin, high, c * away, -0.004, n * away, '#344157', { seg: 12, rz: c * lean, rx: -n * lean }); k.ball(thin * 1.25, c * q, high - 0.004, n * q, colour); });
      var m = k.done(false); g.add(m); return m;
    }
    var stand = plate(0.267, '#e8954a', [0.45, 2.69, 3.6, 5.83], 0.251, 0.058, 0.0095, 0.2), holder = plate(0.098, '#2f9a9b', [0.3, 2.84, 4.71], WIDE + 0.01, 0.15, 0.007, 0), k = s.kit();
    k.lathe([[0, -0.06], [0.205, -0.06], [0.22, -0.053], [0.225, -0.044], [0.22, -0.035], [0.2, -0.03], [0, -0.03]], 0, 0, 0, '#e3eaed'); k.box(0.18, 0.034, 0.08, -0.08, -0.064, 0.24, '#e3eaed', { r: 0.012 });
    k.box(0.13, 0.022, 0.004, -0.08, -0.058, 0.2805, '#1f2738'); k.box(0.055, 0.009, 0.004, -0.105, -0.0515, 0.2822, '#8fd053'); k.box(0.017, 0.009, 0.004, -0.043, -0.0515, 0.2822, '#ef8949');
    var base = k.done(false); base.position.set(SEAT[0], SEAT[1], SEAT[2]); holder.position.set(TUBE[0], TUBE[1], TUBE[2]); g.add(base);

    /* the tube and its cap, the stream that fills it, and the blur when it is spun */
    var LINES = [-1, 0, 0.003, 0.007, 0.014, 0.03, 0.06, 0.09, 0.11, 0.13, 0.15, 0.18, 0.22, 0.27, 0.32, 0.37, LONG], stop = num(new T.Vector4()), cake = num(0), broth = hue('#ffffff'), film = hue('#ffffff'), dense = num(1), show = num(0);
    mesh(tube, skin(36, LINES.length, vessel(LINES, bore, 0)), paint({ tint: hue('#e6f3f5'), line: hue('#2f6f84'), fill: num(0.12), lamps: num(0.03), at: num(new T.Vector4(0.09, 0.15, 0.21, 0.27)) }, CLEAR, { side: T.DoubleSide }), 9);
    mesh(tube, skin(36, LINES.length, vessel(LINES, bore, 0.006), true), paint({ P: stop, body: broth, top: film, thick: dense, spin: num(0), cake: cake, narrow: num(1) }, LIQUID, { side: T.DoubleSide }), 6);
    k = s.kit(); k.cyl(0.084, 0.085, 0.052, 0, 0, 0, '#2f9a9b', { seg: 24 }); k.cyl(0.077, 0.084, 0.006, 0, 0.052, 0, '#2f9a9b', { seg: 24 }); k.cyl(0.0855, 0.0855, 0.007, 0, 0, 0, '#1f6f73', { seg: 30 }); var cap = k.done(false); tube.add(cap);
    var stream = mesh(g, skin(10, 28, function (b, a) {
      var u = b / 27, r = 0.021 * (1 - 0.4 * u) * (1 + 0.07 * Math.sin(b * 1.3)), l; fall(u, way); fall(u + 0.01, next); next[0] -= way[0]; next[1] -= way[1]; l = Math.hypot(next[0], next[1]);
      return [way[0] - next[1] / l * Math.cos(a) * r, way[1] + next[0] / l * Math.cos(a) * r, TUBE[2] - Math.sin(a) * r];
    }), paint({ P: num(new T.Vector4(0, 1, 0, 9)), body: body, top: top, thick: num(0.96), spin: num(0), cake: num(0), narrow: num(1) }, LIQUID), 5);
    var blur = mesh(g, skin(40, 6, function (b, a) { var v = LONG * (0.12 + b / 5 * 0.86), r = v * Math.sin(LEAN); return [Math.cos(a) * r, -v * Math.cos(LEAN), Math.sin(a) * r]; }), paint({ body: body, cap: hue('#2f9a9b'), show: show }, BLUR, { side: T.DoubleSide }), 8);

    /* the cells, and the soft things */
    var rods = herd(skin(10, 9, function (b, a) { var u = b / 8 * Math.PI, r = 0.0135 * Math.sin(u); return [-Math.cos(u) * 0.0135 + (b < 4 ? -1 : b > 4 ? 1 : 0) * 0.021, Math.cos(a) * r, Math.sin(a) * r]; }), MANY,
      paint({ P: cut, R: pool, spin: spin, body: body, murk: murk, skin: hue('#4aa3a6'), line: hue('#1f5a66'), pale: hue('#e0bd8a'), gold: hue('#f5a524') }, CELL, { depthWrite: true }), 7);
    var cells = [], n;   // they lie like the seeds of a sunflower, on three decks, and go round at one speed, so that they keep apart. go: when a cell leaves the flask
    for (i = 0; i < MANY; i++) {
      n = i * 37 % MANY;   // the first twelve are spread over the whole flask as well
      cells.push({ step: i < BORN[1] ? 1 : i < BORN[2] ? 2 : 3, angle: n * 2.4 % (2 * Math.PI), far: Math.pow((n + 0.5) / MANY, 0.4), deck: n % 3 / 2,
        high: spread(i, 0.8191), late: spread(i, 0.31), side: spread(i, 0.41), go: 0.6 + 0.78 * spread(i, 0.618), x: 0, y: 0, z: 0 });
    }
    // the stars: beside the tube, how large, and beside the flask. The two on the right of the tube stand so far out that a tall window leaves them out and does not cut them
    var STARS = [[-0.14, 0.31, 0.065, -0.26, 0.12], [0.045, 0.475, 0.075, 0.27, 0.14], [0.138, 0.2, 0.045, 0.23, 0.29], [-0.15, 0.1, 0.045, -0.22, 0.27], [0.146, 0.04, 0.05, 0.16, 0.44], [-0.1, 0.45, 0.04, -0.15, 0.42]];
    var soft = herd(new T.PlaneGeometry(1, 1), 3 + STARS.length, paint({ dark: hue('#16303c'), warm: hue('#ffcf73'), gold: hue('#f5a524') }, SOFT), 3);

    /* ---------- what changes: everything below follows from the pose, the clock, and the moments at which the pose changed ---------- */
    // the medium: clear and the colour of straw, then cloudier and browner. The last colour is what stands above the pellet
    var BODY = ['#ead980', '#d8d2a8', '#d2b487', '#bd8f57'].map(s.col), TOP = ['#f5ebba', '#ebe6ca', '#e6cfa6', '#dbb681'].map(s.col), THICK = [0.28, 0.8, 0.88, 0.97], MURK = [2, 4, 7, 10], CLEARED = s.col('#f0eedb');
    var doll = new T.Object3D(), grow = {}, gild = {}, halt = null;
    function follow(q, to, t, long, calm) {   // a value on its way to the one in the pose
      if (q.to === undefined) q.from = q.to = q.is = to;
      if (q.to !== to) { q.from = q.is; q.to = to; q.at = t; }
      return (q.is = calm || q.from === to ? to : q.from + (to - q.from) * ramp(t, q.at, q.at + long));
    }
    function put(m, i, a, b, c, home) { doll.updateMatrix(); if (home) doll.matrix.premultiply(home.matrix); m.setMatrixAt(i, doll.matrix); m.instanceColor.setXYZ(i, a, b, c); }

    /* The finish, in seconds: 0 the shaker stops, the lid comes off, the tube appears; 0.2 to 0.56 the flask goes over to the tube; 0.56 to 1.42 it
       pours; 1.5 to 1.9 it goes back; 1.5 to 1.7 the tube gets its cap; 1.7 to 2.3 it is spun; 2.2 to 2.7 it shines. After that nothing moves. */
    function update(pose, t, calm) {
      var f = pose.t === null || pose.t === undefined ? (pose.spun ? 9 : -1) : calm ? 9 : pose.t, i, c, u;   // f: the seconds of the finish, or -1
      var grown = follow(grow, pose.grown, t, 1.3, calm), gilt = follow(gild, pose.induced ? 1 : 0, t, 1.4, calm), news = grow.to > grow.from && !calm ? ramp(t, grow.at, grow.at + 1.3) : 1;   // news: a job has just been done
      if (f > 0) { u = ramp(f, 0, 0.2); grown += (grow.to - grown) * u; gilt += (gild.to - gilt) * u; news += (1 - news) * u; }   // the finish starts soon after the last job: the culture hurries, to be ready before the flask goes over
      if (f < 0) halt = null; else { if (halt === null) halt = t - Math.min(f, 0.25); t = halt + Math.min(f, 0.25); }   // the clock stops with the shaker
      if (calm) t = 1.2;   // a moment at which the surface is seen well
      var w = t % 1.6 / 1.6 * 2 * Math.PI, on = 1 - span(f, 0, 0.25), lean = 0.19 * on * (1 + 0.5 * Math.sin(Math.PI * news)), cx = Math.cos(w - 0.6), cz = Math.sin(w - 0.6);   // the liquid runs round behind the plate

      /* the flask turns just as far as it takes to keep the liquid at the lip */
      var up = span(f, 0.2, 0.56) - span(f, 1.5, 1.9), kept = FULL * (1 - 0.98 * ramp(f, 0.56, 1.42)), most = up > 0 ? brim(kept) : 0, turn = up * most, off = span(f, 0, 0.24) - span(f, 1.86, 2.12);
      var x = SEAT[0] + 0.012 * on * Math.cos(w), y = SEAT[1], z = SEAT[2] + 0.012 * on * Math.sin(w);
      stand.position.set(x, y, z); foil.position.set(x - 0.13 * off * off, y + HIGH + 0.04 * off + 0.12 * Math.sin(Math.PI * off), z - 0.22 * off * off); foil.rotation.z = 0.5 * off * off;
      if (up > 0) { x += (LIP[0] - MOUTH * Math.cos(most) - HIGH * Math.sin(most) - x) * up; y += (LIP[1] - lip(most) - y) * up + 0.1 * Math.sin(Math.PI * up); z += (TUBE[2] - z) * up; }
      flask.position.set(x, y, z); flask.rotation.z = -turn; flask.updateMatrix();
      var deep = f < 0.2 ? DEEP : level(turn, kept);   // at the end so low that nothing is left to see
      cut.value.set(-lean * cx, 1, -lean * cz, y + deep - lean * (x * cx + z * cz)); pool.value.set(x, y, z, turn); spin.value = w - 0.6;
      i = Math.min(2, Math.floor(grown)); c = span(grown, i, i + 1);
      body.value.copy(BODY[i]).lerp(BODY[i + 1], c); top.value.copy(TOP[i]).lerp(TOP[i + 1], c); thick.value = THICK[i] + (THICK[i + 1] - THICK[i]) * c; murk.value = MURK[i] + (MURK[i + 1] - MURK[i]) * c;

      /* the tube: only there for the finish. When it is spun it hangs from its cap and swings round, and the liquid stays square to it */
      var pop = ramp(f, 0, 0.3), size = Math.max(0.001, span(pop, 0, 1) + 0.12 * Math.sin(Math.PI * pop)), swing = span(f, 1.7, 1.86) - span(f, 2.14, 2.3), round = 8 * Math.PI * span(f, 1.72, 2.3), tilt = LEAN * swing, lid = 1 - span(f, 1.5, 1.7), spun = span(f, 1.85, 2.25);
      tube.visible = holder.visible = f >= 0; holder.scale.setScalar(size); tube.scale.setScalar(size); tube.quaternion.setFromAxisAngle(doll.position.set(-Math.sin(round), 0, Math.cos(round)), tilt);
      tube.position.set(TUBE[0] + LONG * Math.sin(tilt) * Math.cos(round), TUBE[1] + 0.13 * swing + LONG * (1 - Math.cos(tilt)), TUBE[2] + LONG * Math.sin(tilt) * Math.sin(round)); tube.updateMatrix();
      cap.visible = f > 1.5; cap.position.set(0.16 * lid, LONG - 0.036 + 0.13 * lid, 0); cap.rotation.z = -0.7 * lid; cap.scale.setScalar(1 - 0.6 * lid * lid);
      blur.visible = swing > 0.3; blur.position.set(TUBE[0], TUBE[1] + 0.13 * swing + LONG, TUBE[2]); blur.rotation.y = -round; show.value = swing;
      var got = ramp(f, 0.66, 1.5), full = got && 0.02 + 0.25 * Math.pow(got, 0.7), e = tube.matrix.elements, head = Math.floor(27 * ramp(f, 0.56, 0.7)), tail = Math.floor(27 * ramp(f, 1.42, 1.54));
      stop.value.set(e[4] / size, e[5] / size, e[6] / size, (e[4] * e[12] + e[5] * e[13] + e[6] * e[14]) / size + full);
      broth.value.copy(body.value).lerp(CLEARED, spun); film.value.copy(top.value).lerp(CLEARED, spun); dense.value = 0.97 - 0.72 * spun; cake.value = 0.14 * spun;
      stream.visible = head > tail; stream.geometry.setDrawRange(tail * 60, (head - tail) * 60);

      /* the cells drift in the flask, run along its lower wall to the lip, fall into the tube, and end up in the pellet */
      for (i = 0; i < MANY; i++) {
        c = cells[i];
        var born = span((grown - c.step + 1) * 1.5 - c.late * 0.5, 0, 1), run = up > 0 ? span(turn, 0.4, 1.4) : 0, home = flask, clear = 0, pale = 0, small = 1 - 0.06 * Math.max(0, grown - 1);   // a little smaller where they are many
        var a = c.angle + t * 0.26 + 0.08 * Math.sin(t * 0.37 + i * 2.1), half = Math.round(a / Math.PI + 0.5), yaw = (half - 0.5) * Math.PI - a, q = c.far * (0.2 - 0.045 * Math.pow(Math.sin(2 * a), 4));   // round the dents, not through them
        var px = Math.cos(a) * q, pz = Math.sin(a) * q, py = GLASS + 0.013 + Math.max(0, deep + lean * (px * cx + pz * cz) - GLASS - 0.026) * (0.1 + 0.85 * c.deck);
        // a cell looks the same from both ends, so half turns are left out, or it would whirl round when the yaw goes back to 0
        doll.rotation.set(0, (0.2 * Math.sin(t * 0.5 + i * 1.7) + yaw) * (1 - run), (half % 2 ? -0.1 : 0.1) * Math.sin(t * 0.7 + i) + (1.57 + 0.5 * Math.sin(i * 2.4)) * run);
        if (up > 0 && f < c.go) {
          u = Math.pow(Math.max(0, (f - 0.42) / (c.go - 0.42)), 4);   // it stays in the pool until late
          var along = 0.05 + 0.3 * c.high * (1 - Math.sqrt(u)) + (HIGH - 0.07) * u, r = wall(along, 0) - GLASS, wet = r - (along * Math.cos(turn) - deep) / Math.max(0.1, Math.sin(turn));   // wet: how deep the liquid is there
          px += (r - 0.015 - Math.max(0, wet - 0.03) * c.side - px) * run; py += (along - py) * run; pz *= 1 - run * (0.4 + 0.45 * Math.sqrt(u));
          u = py * Math.cos(turn) - px * Math.sin(turn) - deep + 0.014;   // how far it would stand out of the liquid, which takes it along instead, as far as the glass lets it
          if (u > 0) { r = wall(py, 0) - GLASS - 0.02; px = Math.min(px + u / Math.max(0.2, Math.sin(turn)), Math.sqrt(Math.max(0, r * r - pz * pz))); }
          small *= (1 - run * (1 - 0.9 * span(wet, 0, 0.03))) * (1 - span(py * Math.cos(turn) - px * Math.sin(turn) - deep, 0.008, 0.024));   // out of sight where there is no liquid
        }
        if (c.step > 1 && born < 1) { var from = cells[i - BORN[c.step - 1]]; px = from.x + (px - from.x) * born; py = from.y + (py - from.y) * born; pz = from.z + (pz - from.z) * born; }   // a new cell comes out of an older one
        c.x = px; c.y = py; c.z = pz;
        if (f >= c.go) {
          u = (f - c.go) / 0.17; clear = 0.85;
          if (u < 1) { home = null; fall(u, way); px = way[0] + 0.012 * (c.late - 0.5); py = way[1]; pz = TUBE[2] + 0.008; small = i % 2 ? 0.62 : 0; doll.rotation.set(0, 0, 0.4 * Math.sin(i * 2.4) - 1.5 * Math.min(1, u * 3)); }   // every second one, or the stream is a chain of beads
          else {
            pale = span(f, 1.84 + 0.2 * c.late, 2.12 + 0.18 * c.late); small = 0.8 - pale * (0.15 + 0.35 * c.side); clear = 0.2 + 0.3 * Math.max(0, Math.sin(a)) * (1 - pale) + 0.8 * pale; home = tube;
            // in the pellet they lie just under its skin, where they are seen: at the front, and every fourth one at the top. h, a, q: where a cell is before the spin; h2, a2, u: after it
            var last = i % 4 === 0, h = 0.035 + Math.max(0, full - 0.06) * c.high, h2 = last ? 0.128 : 0.03 + 0.093 * Math.pow(c.far, 1.25), a2 = last ? c.angle : Math.PI / 2 + (c.angle / Math.PI - 1) * 1.4;
            q = (bore(h) - 0.024) * c.far * (1 - pale); u = (last ? 0.043 * Math.sqrt(c.high) : bore(h2) - 0.014) * pale;
            px = Math.cos(a) * q + Math.cos(a2) * u; pz = Math.sin(a) * q + Math.sin(a2) * u; py = h + (h2 + (last ? 0.3 : 2.24 * h2) * px - h) * pale;
            doll.rotation.set(0, yaw * (1 - pale) - (last ? 0 : a2 - Math.PI / 2) * pale, 0.6 * (i % 3 - 1) * (1 - pale));
          }
        }
        doll.position.set(px, py, pz); doll.scale.setScalar((c.step > 1 ? +(born > 0) : born) * small); put(rods, i, span(gilt * 2 - spread(i, 0.37), 0, 1), clear, pale, home);
      }

      /* the shade under both, a warm glow behind the pellet, and stars: around the flask when a job is done, around the tube at the end */
      doll.rotation.set(-Math.PI / 2, 0, 0); doll.position.set(SEAT[0], 0.9222, SEAT[2]); doll.scale.set(0.75, 0.6, 1); put(soft, 0, 0, 1, 0);
      doll.position.set(TUBE[0], 0.9226, TUBE[2]); doll.scale.set(0.34 * size, 0.3 * size, 1); put(soft, 1, 0, 1.2 - 0.5 * swing, 0);
      doll.rotation.set(0, 0, 0); doll.position.set(TUBE[0], TUBE[1] + 0.08, TUBE[2] - 0.1); doll.scale.set(0.46, 0.46, 1); put(soft, 2, 1, span(f, 2.2, 2.5), 0);
      for (i = 0; i < STARS.length; i++) {
        c = STARS[i]; u = f < 2.2 ? ramp(news * 1.4 - i * 0.07, 0, 1) : span(f, 2.26 + i * 0.03, 2.5 + i * 0.03);
        if (f < 2.2) { doll.position.set(SEAT[0] + c[3] * (0.7 + 0.5 * u), SEAT[1] + c[4] * (0.8 + 0.4 * u), SEAT[2] + 0.1); doll.scale.setScalar(0.08 * Math.sin(Math.PI * u)); }
        else { doll.position.set(TUBE[0] + c[0] * u, TUBE[1] + 0.08 + (c[1] - 0.08) * u, TUBE[2] + 0.08); doll.scale.setScalar(c[2] * u * (1 + 0.6 * Math.sin(Math.PI * u))); }
        put(soft, 3 + i, 2, 1, 0);
      }
      rods.instanceMatrix.needsUpdate = rods.instanceColor.needsUpdate = soft.instanceMatrix.needsUpdate = soft.instanceColor.needsUpdate = true;
    }
    function reset() { grow = {}; gild = {}; halt = null; }   // the student comes back: what is done is done, and is not played again
    return { group: g, update: update, reset: reset };
  }
  (root.LabStage = root.LabStage || {}).expression = make;
})(this);
