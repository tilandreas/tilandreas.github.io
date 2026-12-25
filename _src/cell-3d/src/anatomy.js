/* The cell in 3D: what is in the cell, where it sits and what shape it has. One unit is roughly one micrometre, but small
   things (ribosomes, membranes, filaments, pores) are drawn much too large, or nobody would see them. Shapes, colours,
   numbers and places are illustrative. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, noise = S.noise, rgb = S.rgb, mix = S.mix, B = S.Builder;
  function V(x, y, z) { return new T.Vector3(x, y, z); }

  /* the elements a visitor can choose; the place in this list is the number used to find what was tapped */
  var IDS = ['membrane', 'nucleus', 'pore', 'chromatin', 'nucleolus', 'rer', 'ser', 'golgi', 'mito', 'lysosome', 'peroxisome', 'endosome',
    'vesicle', 'ribosome', 'centrosome', 'microtubule', 'actin', 'filament', 'lipid', 'cytosol'];

  var COL = {
    skin: rgb(0xd99a86), skinIn: rgb(0xc07f78), heads: rgb(0xf0c3a4), tails: rgb(0x9a5a50),
    nuc: rgb(0x7f86c4), nucIn: rgb(0x5a5f9e), nucGap: rgb(0x2c2c58), pore: rgb(0xb9bfe6), nucleolus: rgb(0xb0577f),
    rer: rgb(0x5a8fa1), ribo: rgb(0xe6d3b0), ser: rgb(0x78ab96), golgi: [rgb(0xe0b67e), rgb(0xcf7f66)],
    mito: rgb(0xb45f4d), mitoIn: rgb(0xd08d66), crista: rgb(0xe3ae84), lyso: rgb(0x9aa968), pero: rgb(0x6d9a98), endo: rgb(0x86a9d6),
    ves: rgb(0xeec58d), centriole: rgb(0xd8e08a), mt: rgb(0xa9d3b4), actin: rgb(0xd98b8f), fil: rgb(0xb7a0cf), lipid: rgb(0xe6cb7c)
  };

  /* the outline of the cell: a squashed ball with soft bumps, cut open at the height CUT */
  var R = V(10, 7, 9), CUT = 1.3, WALL = 0.3;
  function swell(d) { return 1 + 0.075 * noise(d.x * 1.5 + 4, d.y * 1.5, d.z * 1.5 + 2) + 0.022 * noise(d.x * 4.5, d.y * 4.5 + 3, d.z * 4.5); }
  function skin(d, off) { var k = swell(d), p = V(d.x * R.x * k, d.y * R.y * k, d.z * R.z * k); return off ? p.multiplyScalar(1 + off / p.length()) : p; }
  function polar(a, t) { return V(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)); }
  function rimAngle(a, off) {
    var lo = 0.3, hi = 2.2, i, m; for (i = 0; i < 26; i++) { m = (lo + hi) / 2; if (skin(polar(a, m), off).y > CUT) lo = m; else hi = m; } return lo;
  }
  function inCell(p, gap) { var q = V(p.x / R.x, p.y / R.y, p.z / R.z), l = q.length() || 1e-6; return l < swell(q.multiplyScalar(1 / l)) - gap / 8.5; }

  /* the nucleus, with one eighth taken out on the side of the visitor */
  var NC = V(-1.5, -0.35, -0.9), NR = 3.5, NIN = 0.925;
  var LOOK = V(0.34, 0.72, 0.62).normalize(), NQ = new T.Quaternion().setFromUnitVectors(V(1, 1, 1).normalize(), LOOK), NQi = NQ.clone().invert();
  function nucAt(d, k) { return d.clone().multiplyScalar(NR * k * (1 + 0.035 * noise(d.x * 1.8 + 1, d.y * 1.8, d.z * 1.8))).applyQuaternion(NQ).add(NC); }
  function inBite(p, m) { var q = p.clone().sub(NC).applyQuaternion(NQi); return q.x > -m && q.y > -m && q.z > -m; }

  var GC = V(4.7, -0.1, 2.3), CC = V(3.35, 0.9, -1.1);

  /* mat(id, options) makes a surface; add(id, mesh) puts it in the scene */
  function build(mat, light) {
    var rnd = S.Random(20261), out = { objects: [], anchors: {}, tracks: [] }, taken = [], i, j, k, b, list, p, d, q;
    var few = light ? 0.55 : 1;                                        // fewer small things on a phone
    function add(id, mesh, opt) { mesh.userData.id = id; mesh.frustumCulled = false; for (var n in opt || {}) mesh.userData[n] = opt[n]; out.objects.push(mesh); return mesh; }
    function solid(id, builder, o, opt) { return add(id, new T.Mesh(builder.geometry(), mat(id, o)), opt); }
    function many(id, geo, list, o, opt) { o = o || {}; o.copies = true; return add(id, S.copies(geo, mat(id, o), list), opt); }
    function vary(c, amount) { var t = rnd.span(-amount, amount); return [c[0] + t, c[1] + t * 0.9, c[2] + t * 0.8]; }
    function anchor(id, p, r, turn, tilt) { out.anchors[id] = { p: p.clone(), r: r, turn: turn, tilt: tilt }; }
    var grain = S.pebble(0, 0), stone = S.pebble(1, 0.25), round = S.pebble(2, 0.05);

    /* ------------------------------------------------------------ the plasma membrane */
    rnd = S.Random(101);
    var rimO = [], rimI = [], NA = 220;
    for (i = 0; i <= NA; i++) { rimO.push(rimAngle(i / NA * 6.283185, 0)); rimI.push(rimAngle(i / NA * 6.283185, -WALL)); }
    function rim(tab, u) { var x = u * NA, k = Math.min(NA - 1, Math.floor(x)); return tab[k] + (tab[k + 1] - tab[k]) * (x - k); }
    b = new B();
    b.grid(NA, 70, function (u, v) { var t = rim(rimO, u); return skin(polar(u * 6.283185, t + (Math.PI - t) * v), 0); }, COL.skin, true);
    solid('membrane', b, { bump: 0.5, scale: 2.1, wet: 0.7 });
    b = new B();
    b.grid(NA, 70, function (u, v) { var t = rim(rimI, u); return skin(polar(u * 6.283185, t + (Math.PI - t) * v), -WALL); }, COL.skinIn, true);
    solid('membrane', b, { bump: 0.45, scale: 2.6, wet: 0.5 });
    /* the cut edge: two rows of lipid heads with their tails between them */
    b = new B();
    b.grid(NA * 2, 6, function (u, v) {
      var a = u * 6.283185, o = skin(polar(a, rim(rimO, u)), 0), n = skin(polar(a, rim(rimI, u)), -WALL); return o.lerp(n, v).setY(CUT - 0.02 - 0.05 * Math.sin(v * Math.PI));
    }, function (u, v) { return mix(COL.tails, rgb(0x6d3c3a), 1 - Math.abs(v * 2 - 1)); }, true);
    solid('membrane', b, { bump: 0.8, scale: 9, wet: 0.3 });
    list = [];
    for (j = 0; j < 2; j++) for (i = 0; i < 620; i++) {
      var u0 = i / 620, a0 = u0 * 6.283185; p = j ? skin(polar(a0, rim(rimI, u0)), -WALL) : skin(polar(a0, rim(rimO, u0)), 0);
      list.push({ p: p.setY(CUT), s: 0.062, col: vary(COL.heads, 0.05) });
    }
    many('membrane', new T.SphereGeometry(1, 7, 5), list, { bump: 0, wet: 0.8 }, { rim: true });
    /* the lid that closes the cell again, and the fine folds and proteins on its surface */
    b = new B();
    b.grid(NA, 60, function (u, v) { return skin(polar(u * 6.283185, rim(rimO, u) * v), 0); }, COL.skin, true);
    solid('membrane', b, { bump: 0.5, scale: 2.1, wet: 0.7, lid: true }, { lid: true });
    b = new B();
    b.grid(NA, 40, function (u, v) { return skin(polar(u * 6.283185, rim(rimO, u) * v), 0); }, COL.skin, true);
    solid(null, b, { glass: 0.2, bump: 0 }, { ghost: true });
    var hair = [[], []], prot = [[], []];
    for (i = 0; i < 4200 * few * few; i++) {
      d = rnd.dir(); p = skin(d, 0); if (Math.abs(p.y - CUT) < 0.25) continue; k = p.y > CUT ? 1 : 0;
      q = V(d.x / R.x, d.y / R.y, d.z / R.z).normalize();
      if (noise(d.x * 3, d.y * 3, d.z * 3) + rnd.span(-0.4, 0.4) > 0 && i % 7) hair[k].push({ p: p.clone().addScaledVector(q, 0.04), s: [0.052, rnd.span(0.12, 0.25), 0.052],
        up: q.clone().add(rnd.dir().multiplyScalar(0.3)).normalize(), col: vary(mix(COL.skin, COL.heads, 0.12), 0.02) });
      else if (i % 3 === 0) prot[k].push({ p: p.addScaledVector(q, 0.02), s: rnd.span(0.05, 0.1), up: q, col: vary([COL.heads, rgb(0x9fb7c9), rgb(0xc98a9a)][i % 9 / 3], 0.05) });
    }
    [0, 1].forEach(function (k) {
      many('membrane', (function () { var g = new T.SphereGeometry(1, 6, 4), p = g.attributes.position, m; for (m = 0; m < p.count; m++) if (p.getY(m) < 0) { p.setX(m, p.getX(m) * 1.7); p.setZ(m, p.getZ(m) * 1.7); } return g; })(), hair[k], { bump: 0, wet: 0.6, lid: !!k }, { lid: !!k });
      many('membrane', stone, prot[k], { bump: 0, wet: 0.6, lid: !!k }, { lid: !!k });
    });
    p = skin(polar(1.15, rim(rimO, 1.15 / 6.283185)), 0).setY(CUT); anchor('membrane', p, 1.5, 0.5, 0.85);

    /* ------------------------------------------------------------ the nucleus */
    rnd = S.Random(102);
    function shell(b, k, col) {
      b.grid(120, 36, function (u, v) { return nucAt(polar(Math.PI / 2 + u * 4.712389, v * Math.PI / 2), k); }, col);
      b.grid(160, 36, function (u, v) { return nucAt(polar(u * 6.283185, (1 + v) * Math.PI / 2), k); }, col, true);
    }
    b = new B(); shell(b, 1, COL.nuc); shell(b, NIN, COL.nucIn);
    [function (a) { return V(0, Math.cos(a), Math.sin(a)); }, function (a) { return V(Math.sin(a), 0, Math.cos(a)); }, function (a) { return V(Math.sin(a), Math.cos(a), 0); }].forEach(function (f) {
      b.grid(60, 14, function (u, v) { return nucAt(f(u * Math.PI / 2), NIN + (1 - NIN) * v); }, function (u, v) { return v < 0.3 || v > 0.7 ? rgb(0xaab0e2) : COL.nucGap; });
    });
    solid('nucleus', b, { bump: 0.35, scale: 4.5, wet: 0.5 });
    var ring = new T.TorusGeometry(1, 0.34, light ? 4 : 5, light ? 9 : 14); ring.rotateX(Math.PI / 2);
    list = []; var plugs = [];
    for (i = 0; i < 520; i++) {
      var h = 1 - 2 * (i + 0.5) / 520, an = i * 2.399963; d = V(Math.sqrt(1 - h * h) * Math.cos(an), h, Math.sqrt(1 - h * h) * Math.sin(an)).add(rnd.dir().multiplyScalar(0.035)).normalize();
      if (d.x > -0.05 && d.y > -0.05 && d.z > -0.05) continue;
      for (j = 0; j < 2; j++) {
        p = nucAt(d, j ? NIN - 0.002 : 1.002); q = d.clone().applyQuaternion(NQ);
        list.push({ p: p, s: 0.1, up: q, col: vary(COL.pore, 0.04) }); plugs.push({ p: p.clone(), s: [0.075, 0.02, 0.075], up: q, col: rgb(0x1f1f40) });
      }
    }
    many('pore', ring, list, { bump: 0, wet: 0.5 }); many('pore', new T.CylinderGeometry(1, 1, 1, 9), plugs, { bump: 0, wet: 0 });
    anchor('nucleus', NC.clone().addScaledVector(LOOK, 0.6), 4.3, 0.35, 0.8);
    p = nucAt(V(0.75, -0.5, 0.75).normalize(), 1); anchor('pore', p, 1.0, 0.75, 1.0);

    /* chromatin: each chromosome keeps to a region of its own */
    b = new B(); var seg, PI2 = 6.283185, hues = [0x6f7fd0, 0x8a6cc4, 0x5b9ac9, 0xb07ac2, 0x7a93d8, 0x9d86d6, 0x5f86b8, 0xc490c0], NL = NC.clone().addScaledVector(LOOK, -0.35);
    for (i = 0; i < 30; i++) {
      for (j = 0; j < 60; j++) { d = rnd.dir().multiplyScalar(NR * 0.76 * Math.cbrt(rnd())); if (!inBite(d.clone().add(NC), 0.15) && d.distanceTo(NL.clone().sub(NC)) > 1.1) break; }
      var home = d.clone().add(NC), at = home.clone(), way = rnd.dir(), pts = [], own = rgb(hues[i % 8]);
      for (j = 0; j < 58; j++) {
        way.add(rnd.dir().multiplyScalar(0.95)).addScaledVector(home.clone().sub(at), 0.75).normalize(); at.addScaledVector(way, 0.27);
        q = at.clone().sub(NC); if (q.length() > NR * 0.86) at.copy(NC).add(q.setLength(NR * 0.86));
        if (inBite(at, 0.1)) { q = at.clone().sub(NC).applyQuaternion(NQi); k = Math.min(q.x, q.y, q.z); if (q.x === k) q.x = -0.12; else if (q.y === k) q.y = -0.12; else q.z = -0.12; at.copy(q.applyQuaternion(NQ).add(NC)); }
        q = at.clone().sub(NL); if (q.length() < 0.98) at.copy(NL).add(q.setLength(0.98));
        pts.push(at.clone());
      }
      seg = light ? 280 : 420; b.tube(pts, function (v) { return (0.056 + 0.014 * noise(v * 40, i, 0)) * (1 + 0.26 * Math.sin(v * seg * PI2 / 5)); }, seg, light ? 5 : 7, own);         // the beads are nucleosomes
    }
    solid('chromatin', b, { bump: 1.1, scale: 17, wet: 0.35 });
    anchor('chromatin', NC.clone().add(V(1.0, -0.5, 1.1)), 1.7, 0.5, 0.75);
    /* dense chromatin along the edge of the nucleus and around the nucleolus */
    list = []; for (i = 0; i < 2600 * few; i++) {
      d = rnd.dir(); if (d.x > -0.04 && d.y > -0.04 && d.z > -0.04) continue; if (noise(d.x * 3.1 + 5, d.y * 3.1, d.z * 3.1) < -0.12) continue;
      list.push({ p: nucAt(d, NIN - 0.03 - 0.06 * rnd() * rnd()), s: rnd.span(0.045, 0.085), up: rnd.dir(), col: vary(rgb(0x4a4c94), 0.04) });
    }
    for (i = 0; i < 420 * few; i++) { d = rnd.dir(); if (noise(d.x * 2.6, d.y * 2.6 + 9, d.z * 2.6) < 0) continue; p = NL.clone().addScaledVector(d, 1.02 + 0.06 * rnd()); if (!inBite(p, -0.02)) list.push({ p: p, s: rnd.span(0.04, 0.075), up: rnd.dir(), col: vary(rgb(0x4a4c94), 0.04) }); }
    many('chromatin', stone, list, { bump: 0, wet: 0.3 });
    /* the nucleolus: a grainy body with paler centres, each in a dense shell */
    b = new B(); b.ball(NL, 0.9, COL.nucleolus, 0.2, 56); solid('nucleolus', b, { bump: 1.3, scale: 5.5, wet: 0.35 });
    list = []; for (i = 0; i < 1500 * few; i++) { d = rnd.dir(); list.push({ p: NL.clone().addScaledVector(d, 0.9 * (1 + 0.2 * noise(d.x * 2.2 + NL.x * 3, d.y * 2.2 + NL.y * 3, d.z * 2.2 + NL.z * 3)) + 0.01), s: rnd.span(0.02, 0.042), up: rnd.dir(), col: vary(mix(COL.nucleolus, rgb(0xe79ab4), rnd() * 0.6), 0.04) }); }
    many('nucleolus', grain, list, { bump: 0, wet: 0.4 });
    b = new B(); [V(0.35, 0.8, 0.5), V(0.75, 0.25, 0.62), V(-0.2, 0.65, 0.75), V(0.2, 0.3, 0.95), V(0.7, 0.7, 0.1), V(-0.5, 0.75, 0.3)].forEach(function (d, i) { d.normalize(); p = NL.clone().addScaledVector(d, 0.9 * (1 + 0.2 * noise(d.x * 2.2 + NL.x * 3, d.y * 2.2 + NL.y * 3, d.z * 2.2 + NL.z * 3)) - 0.03); b.ball(p, 0.13 + 0.03 * (i % 3), rgb(0x7d2f52), 0.12, 18); b.ball(p.clone().addScaledVector(d, 0.05), 0.092 + 0.02 * (i % 3), rgb(0xf2c4cf), 0.1, 16); });
    solid('nucleolus', b, { bump: 0.6, scale: 9, wet: 0.4 });
    /* speckles between the chromosomes */
    list = []; [[-0.55, 0.35, -0.5], [0.45, -0.5, 0.35], [-0.35, -0.45, 0.55], [0.3, 0.55, -0.55], [-0.6, -0.25, -0.35], [0.6, -0.35, -0.3], [-0.45, 0.6, 0.2]].forEach(function (c) { p = NC.clone().add(V(c[0], c[1], c[2]).multiplyScalar(3.1).applyQuaternion(NQ)); for (var g = 0; g < 34; g++) list.push({ p: p.clone().add(rnd.dir().multiplyScalar(0.2 * Math.cbrt(rnd()))), s: rnd.span(0.035, 0.06), up: rnd.dir(), col: vary(rgb(0xd9b56a), 0.05) }); });
    many('nucleus', stone, list, { bump: 0, wet: 0.5 });
    /* the lamina: a mesh of thin filaments under the inner membrane */
    b = new B(); for (i = 0; i < 1250 * few; i++) {
      d = rnd.dir(); q = rnd.dir().cross(d).normalize(); var bow = []; for (j = 0; j < 5; j++) bow.push(d.clone().addScaledVector(q, (j - 2) * 0.095).normalize());
      if (bow.some(function (e) { return e.x > -0.03 && e.y > -0.03 && e.z > -0.03; })) continue; b.tube(bow.map(function (e) { return nucAt(e, NIN - 0.012); }), 0.0105, 6, 4, vary(rgb(0xc3b3e6), 0.04));
    }
    solid('nucleus', b, { bump: 0, wet: 0.4 });
    /* ribosomes also sit on the outer membrane of the nucleus */
    list = []; for (i = 0; i < 900 * few; i++) { d = rnd.dir(); if (d.x > -0.06 && d.y > -0.06 && d.z > -0.06) continue; list.push({ p: nucAt(d, 1.008), s: rnd.span(0.035, 0.046), up: rnd.dir(), col: vary(COL.ribo, 0.06) }); }
    many('nucleus', grain, list, { bump: 0, wet: 0.3 });
    anchor('nucleolus', NL, 1.7, 0.45, 0.8);
    taken.push([NC, 4.0]);

    /* ------------------------------------------------------------ rough endoplasmic reticulum: sheets around the nucleus */
    rnd = S.Random(103);
    b = new B(); var ribo = [], sheets = 7;
    for (k = 0; k < sheets; k++) (function (k) {
      var r = 4.05 + k * 0.4, mid = 3.62 + (k % 2) * 0.05 - k * 0.012, wide = 1.36 - k * 0.075 + 0.08 * noise(k * 3.3, 0, 0), high = Math.asin(Math.min(0.8, (1.75 + 0.25 * noise(k * 1.7, 5, 0)) / r));
      var put = b.sac(light ? 110 : 170, light ? 12 : 20, function (x, y) {
        var a = mid + x * wide, t = 1.6 + y * high, d = polar(a, t);
        var rr = r + 0.2 * noise(d.x * 3.2, d.y * 3.2 + 7, d.z * 3.2) + 0.06 * noise(d.x * 8, d.y * 8 + k, d.z * 8);
        return V(NC.x + d.x * rr * 1.03, NC.y + 0.1 + d.y * rr, NC.z + d.z * rr);
      }, function (d) { return 0.078 * Math.sqrt(Math.max(0, 1 - Math.pow(d, 10))); },
      function (a) { var c = Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4); return Math.pow(c, -0.25) * (0.95 + 0.1 * noise(Math.cos(a) * 4, Math.sin(a) * 4, k * 2)); },
      mix(COL.rer, rgb(0x6aa9b4), k / sheets));
      for (var n = 0; n < 820 * few; n++) { var s = put(rnd() * 6.283185, Math.pow(rnd(), 0.42) * 0.985, rnd() < 0.5 ? 1 : -1); ribo.push({ p: s.p.addScaledVector(s.n, 0.028), s: rnd.span(0.038, 0.05), up: s.n, col: vary(COL.ribo, 0.06) }); }
    })(k);
    for (i = 0; i < 12; i++) {                                            // where the sheets join the outer membrane of the nucleus
      q = polar(3.62 + rnd.span(-1.1, 1.1), 1.6 + rnd.span(-0.35, 0.3)); b.tube([NC.clone().addScaledVector(q, 3.4), NC.clone().addScaledVector(q, 3.8), NC.clone().addScaledVector(q, 4.15)], function (v) { return 0.1 + 0.1 * Math.pow(Math.abs(v * 2 - 1), 2); }, 8, 10, COL.rer);
    }
    solid('rer', b, { bump: 0.3, scale: 5, wet: 0.65 });
    many('rer', grain, ribo, { bump: 0, wet: 0.3 });
    anchor('rer', NC.clone().add(V(-4.6, 1.0, 1.6)), 2.5, -0.55, 0.75);

    /* ------------------------------------------------------------ smooth endoplasmic reticulum: a net of tubules */
    rnd = S.Random(104);
    b = new B(); var nodes = [], SC = V(4.0, -0.5, -4.7);
    for (i = 0; i < 2600 && nodes.length < 120; i++) {
      p = V(SC.x + rnd.span(-4.6, 3.0), SC.y + rnd.span(-1.5, 1.6), SC.z + rnd.span(-2.3, 2.3));
      if (!inCell(p, 0.9) || p.distanceTo(NC) < 4.4 || p.distanceTo(CC) < 1.2) continue;
      if (p.x < 1 && p.z > -5.2) continue;
      if (nodes.every(function (n) { return n.distanceTo(p) > 0.52; })) nodes.push(p);
    }
    var made = {};
    nodes.forEach(function (n, a) {
      nodes.map(function (m, c) { return [n.distanceTo(m), c]; }).sort(function (x, y) { return x[0] - y[0]; }).slice(1, 4).forEach(function (e) {
        var key = Math.min(a, e[1]) + '_' + Math.max(a, e[1]), m = nodes[e[1]]; if (made[key] || e[0] > 1.6) return; made[key] = 1;
        b.tube([n, n.clone().lerp(m, 0.33).add(rnd.dir().multiplyScalar(0.1)), n.clone().lerp(m, 0.67).add(rnd.dir().multiplyScalar(0.1)), m], function (v) { return 0.072 + 0.055 * Math.pow(Math.abs(v * 2 - 1), 3); }, light ? 9 : 12, light ? 7 : 9, COL.ser);
      });
      b.ball(n, 0.145, COL.ser, 0.05, 10);
    });
    solid('ser', b, { bump: 0.25, scale: 6, wet: 0.75 });
    anchor('ser', V(4.7, 0.1, -4.4), 2.5, 0.5, 0.7);
    [[4.6, -0.6, -4.7, 2.3], [2, -0.6, -6, 1.6], [6.3, -0.6, -3.6, 1.4]].forEach(function (s) { taken.push([V(s[0], s[1], s[2]), s[3]]); });

    /* ------------------------------------------------------------ Golgi apparatus */
    rnd = S.Random(105);
    b = new B(); var ax = V(0.86, 0.12, 0.42).normalize(), up = V(0, 1, 0).addScaledVector(ax, -ax.y).normalize(), side = up.clone().cross(ax).normalize(), buds = [];
    for (k = 0; k < 7; k++) (function (k) {
      var size = [1.5, 1.85, 2.0, 2.0, 1.9, 1.7, 1.35][k];
      var put = b.sac(light ? 90 : 130, light ? 12 : 18, function (x, y) {
        var d2 = x * x + y * y, wob = 0.07 * noise(x * 2.5 + 3, y * 2.5, 2) + 0.05 * noise(x * 4, y * 4, k * 3);
        return GC.clone().addScaledVector(side, x * size).addScaledVector(up, y * size * 0.62).addScaledVector(ax, (k - 3) * 0.235 + 0.55 * (d2 - 0.4) * (1 - k * 0.03) + wob);
      }, function (d) { return (0.045 + 0.06 * Math.pow(d, 7)) * Math.sqrt(Math.max(0, 1 - Math.pow(d, 16))); },
      function (a) { return 0.95 + 0.08 * noise(Math.cos(a) * 3, Math.sin(a) * 3, k * 2.1) + 0.03 * noise(Math.cos(a) * 9, Math.sin(a) * 9, k); }, mix(COL.golgi[0], COL.golgi[1], k / 6));
      for (var n = 0; n < 17; n++) { var s = put(rnd() * 6.283185, 1, 1), o = s.p.clone().sub(GC); o.addScaledVector(ax, -o.dot(ax)).normalize(); buds.push({ p: s.p.addScaledVector(o, rnd() < 0.45 ? 0.05 : rnd.span(0.15, 0.55)).addScaledVector(ax, rnd.span(-0.1, 0.1)), s: rnd.span(0.085, 0.13), col: vary(mix(COL.golgi[0], COL.golgi[1], k / 6), 0.05) }); }
    })(k);
    solid('golgi', b, { bump: 0.25, scale: 5, wet: 0.8 });
    many('golgi', round, buds, { bump: 0, wet: 0.8 });
    anchor('golgi', GC, 2.5, 0.05, 0.72); taken.push([GC, 2.35]);

    /* ------------------------------------------------------------ centrosome */
    rnd = S.Random(106);
    b = new B(); var c1 = V(0.35, 0.75, 0.55).normalize(), c2 = V(0.9, -0.1, -0.42), triple;
    c2.addScaledVector(c1, -c2.dot(c1)).normalize();
    [[CC, c1], [CC.clone().addScaledVector(c2, 0.62).addScaledVector(c1, -0.12), c2]].forEach(function (c) {
      var x = V(0.3, 0.2, 1).cross(c[1]).normalize(), y = c[1].clone().cross(x);
      for (i = 0; i < 9; i++) for (triple = 0; triple < 3; triple++) {
        var a = i / 9 * 6.283185 + triple * 0.24, r = 0.19 + triple * 0.042; p = c[0].clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r);
        b.tube([p.clone().addScaledVector(c[1], -0.36), p, p.clone().addScaledVector(c[1], 0.36)], 0.03, 3, 7, vary(COL.centriole, 0.05));
      }
    });
    solid('centrosome', b, { bump: 0.4, scale: 14, wet: 0.5 });
    list = []; for (i = 0; i < 170; i++) { d = rnd.dir().multiplyScalar(rnd.span(0.5, 0.9)); list.push({ p: CC.clone().addScaledVector(c2, 0.25).add(d), s: rnd.span(0.014, 0.028), col: vary(rgb(0x9fa67a), 0.06) }); }
    many('centrosome', grain, list, { bump: 0, wet: 0.2 });
    anchor('centrosome', CC.clone().addScaledVector(c2, 0.25), 1.0, 0.75, 0.95); taken.push([CC, 1.0]);

    /* ------------------------------------------------------------ mitochondria, some of them cut open */
    rnd = S.Random(107);
    function free(p, r) {
      if (!inCell(p, r + 0.55)) return false;
      var q = p.clone().sub(NC), a = Math.atan2(q.z, q.x), l = q.length(); if (a < 0) a += 6.283185;
      if (l < 6.75 + r && a > 2.1 && a < 5.1 && Math.abs(q.y) < 2.1 + r) return false;
      return taken.every(function (t) { return t[0].distanceTo(p) > t[1] + r; });
    }
    function spot(r, lo, hi) { for (var n = 0; n < 900; n++) { var p = V(rnd.span(-9.5, 9.5), rnd.span(lo, hi), rnd.span(-8.5, 8.5)); if (free(p, r)) return p; } return null; }
    b = new B(); var inner = new B();
    function mito(c, dir, len, rad, bend, open) {
      var up = V(0.15, 0.85, 0.5), side = dir.clone().cross(up).normalize(), top = side.clone().cross(dir).normalize(); if (top.y < 0) top.negate();
      var mid = function (s) { return c.clone().addScaledVector(dir, s * len / 2).addScaledVector(side, bend * (s * s - 0.4)); };
      var prof = function (s) { return rad * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 5)), 0.5) * (1 + 0.07 * noise(s * 3 + c.x, c.z, 0)); };
      var gap = open ? 0.95 : 0, tan = function (s) { return mid(s + 0.01).sub(mid(s - 0.01)).normalize(); };
      function at(a, s, k) { var t = tan(s), x = t.clone().cross(top).normalize(), y = x.clone().cross(t), r = prof(s) * k; return mid(s * (1 - (1 - k) * 0.35)).addScaledVector(y, Math.cos(a) * r).addScaledVector(x, Math.sin(a) * r); }
      var ang = function (u) { return gap + u * (6.283185 - 2 * gap); }, along = function (v) { return Math.sin((v - 0.5) * Math.PI); }, tone = vary(COL.mito, 0.05);
      b.grid(30, 40, function (u, v) { return at(ang(u), along(v), 1); }, tone, !open);
      if (!open) return;
      inner.grid(30, 40, function (u, v) { return at(ang(u), along(v), 0.86); }, COL.mitoIn);
      [gap, 6.283185 - gap].forEach(function (a) { b.grid(4, 40, function (u, v) { return at(a, along(v), 0.86 + 0.14 * u); }, mix(tone, COL.heads, 0.5)); });
      var n = Math.round(len / 0.21), m;
      for (m = 0; m < n; m++) (function (m) {
        var s = -0.86 + 1.72 * (m + 0.5) / n, t = tan(s), x = t.clone().cross(top).normalize(), y = x.clone().cross(t), r = prof(s) * 0.84, off = (m % 2 ? 1 : -1) * r * 0.1;
        inner.sac(light ? 22 : 34, light ? 5 : 7, function (px, py) {
          return mid(s).addScaledVector(x, px * r * 0.9 + off).addScaledVector(y, py * r * 0.86 - r * 0.1).addScaledVector(t, 0.075 * noise(px * 1.7 + m, py * 1.7, c.x) + 0.05 * Math.sin(px * 3 + m));
        }, function (d) { return 0.036 * Math.sqrt(Math.max(0, 1 - Math.pow(d, 8))); }, function () { return 1; }, COL.crista);
      })(m);
    }
    taken.push([NC.clone().add(V(-0.4, -1.0, 4.4)), 1.0]);                 // and in front of the pore that the messenger RNA leaves through
    taken.push([V(0.4, 1.0, 7.0), 0.4]);                                  // room for the ribosomes that the camera goes to
    var star = V(-1.7, 0.75, 5.6); mito(star, V(0.94, 0.05, 0.12).normalize(), 3.4, 0.66, -0.35, true);
    [-1, 0, 1].forEach(function (s) { taken.push([star.clone().add(V(s * 1.1, 0, 0)), 0.85]); });
    anchor('mito', star, 1.85, 0.15, 0.62);
    for (i = 0, k = 0; i < 400 && k < 17; i++) {
      var rad = rnd.span(0.38, 0.5), len = rnd.span(1.7, 3), dir = V(rnd.span(-1, 1), rnd.span(-0.25, 0.25), rnd.span(-1, 1)).normalize(); p = spot(rad, k < 11 ? -0.9 : -4, k < 11 ? 0.7 : -1);
      if (!p) break; var ends = [-1, 0, 1].map(function (s) { return p.clone().addScaledVector(dir, s * (len / 2 - rad)); });
      if (!ends.every(function (e) { return free(e, rad + 0.08); })) continue;
      mito(p, dir, len, rad, rnd.span(-0.35, 0.35), k % 4 === 1); ends.forEach(function (e) { taken.push([e, rad + 0.1]); }); k++;
    }
    solid('mito', b, { bump: 0.5, scale: 5, wet: 0.7 }); solid('mito', inner, { bump: 0.35, scale: 8, wet: 0.6 });

    /* ------------------------------------------------------------ round organelles */
    rnd = S.Random(108);
    function rounds(id, n, r0, r1, first, make) {
      for (var m = 0; m < n; m++) { var r = rnd.span(r0, r1), p = m === 0 && first ? first : spot(r, m < n * 0.75 ? -0.6 : -3.5, 1.0); if (!p) continue; taken.push([p, r + 0.08]); make(p, r, m); if (m === 0) anchor(id, p, r * 2.7, 0.2, 0.75); }
    }
    b = new B(); var junk = [], halo = new B();
    rounds('lysosome', 10, 0.42, 0.6, V(2.3, 0.75, 5.7), function (p, r) {
      halo.ball(p, r, COL.lyso, 0.06, 30);
      for (var n = 0; n < 26; n++) junk.push({ p: p.clone().add(rnd.dir().multiplyScalar(r * 0.8 * Math.cbrt(rnd()))), s: rnd.span(0.07, 0.17) * r * 2, col: vary([rgb(0x6c7d35), rgb(0x8f6f3a), rgb(0xa9b86a)][n % 3], 0.06) });
    });
    many('lysosome', S.pebble(light ? 1 : 2, 0.3), junk, { bump: 0.4, scale: 9, wet: 0.4 }); solid('lysosome', halo, { glass: 0.34, bump: 0.3, scale: 5, wet: 0.9 }, { late: true });
    b = new B(); rounds('peroxisome', 11, 0.24, 0.34, V(4.6, 0.8, 5.2), function (p, r) { b.ball(p, r, vary(COL.pero, 0.04), 0.07, 24); });
    solid('peroxisome', b, { bump: 0.9, scale: 9, wet: 0.5 });
    halo = new B(); junk = [];
    rounds('endosome', 7, 0.36, 0.52, V(7.6, 0.6, 1.6), function (p, r) {
      halo.ball(p, r, COL.endo, 0.13, 28); for (var n = 0; n < 9; n++) junk.push({ p: p.clone().add(rnd.dir().multiplyScalar(r * 0.68 * Math.cbrt(rnd()))), s: r * rnd.span(0.13, 0.2), col: vary(rgb(0xb8cdec), 0.05) });
    });
    many('endosome', round, junk, { bump: 0, wet: 0.6 }); solid('endosome', halo, { glass: 0.36, bump: 0.25, scale: 5, wet: 0.9 }, { late: true });
    b = new B(); rounds('lipid', 8, 0.3, 0.55, V(-5.4, 0.7, 4.3), function (p, r) { b.ball(p, r, vary(COL.lipid, 0.03), 0.01, 30); });
    solid('lipid', b, { bump: 0.03, scale: 3, wet: 1.6 });
    list = []; for (i = 0; i < 120; i++) { q = rnd.span(0.09, 0.15); p = spot(q, -2.5, 1.0); if (p) { list.push({ p: p, s: q, col: vary(COL.ves, 0.06) }); taken.push([p, q]); } }
    for (i = 0; i < 26; i++) { q = rnd.span(0.09, 0.14); p = V(6.6, 0.3, 3.6).add(rnd.dir().multiply(V(1.4, 0.6, 1.6))); if (inCell(p, 0.6)) list.push({ p: p, s: q, col: vary(COL.ves, 0.06) }); }
    many('vesicle', round, list, { bump: 0.2, scale: 9, wet: 0.8 });
    anchor('vesicle', V(6.7, 0.4, 3.5), 1.4, 0.55, 0.75);

    /* ------------------------------------------------------------ cytoskeleton */
    rnd = S.Random(109);
    /* threads that would run through the nucleus or across its opening are left out */
    function crosses(pts) { return new T.CatmullRomCurve3(pts).getPoints(80).some(function (p) { var l = p.distanceTo(NC); return l < 3.5 || (l < 6.5 && inBite(p, 0.3)); }); }
    function around(p) { var q = p.clone().sub(NC), l = q.length(); return l < 3.95 ? NC.clone().add(q.setLength(3.95)) : p; }
    b = new B();
    for (i = 0; i < 60; i++) {
      var a1 = i / 60 * 6.283185 + rnd.span(-0.06, 0.06), end = skin(polar(a1, rnd.span(1.42, 1.95)), -0.65), start = CC.clone().add(end.clone().sub(CC).setLength(0.62)), pts2 = [];
      if (end.y > 0.9) end.y = 0.9;
      for (j = 0; j <= 7; j++) { p = start.clone().lerp(end, j / 7); if (j && j < 7) p.add(V(noise(i, j * 0.7, 0), 0.6 * noise(i, j * 0.7, 5), noise(i, j * 0.7, 9)).multiplyScalar(0.42)); pts2.push(around(p)); }
      if (crosses(pts2)) continue;
      b.tube(pts2, 0.029, 60, 6, vary(COL.mt, 0.04)); if (i % 3 === 0) out.tracks.push(new T.CatmullRomCurve3(pts2));
    }
    solid('microtubule', b, { bump: 0.5, scale: 16, wet: 0.4 });
    anchor('microtubule', CC.clone().add(V(1.6, -0.2, 1.0)), 2.6, 0.4, 0.55);
    b = new B();
    for (i = 0; i < 420 * few; i++) {
      var a2 = rnd() * 6.283185, t2 = rim(rimI, a2 / 6.283185) + 0.04 + rnd() * 0.75, da = rnd.span(-0.2, 0.2), dt = rnd.span(-0.14, 0.14), arc = [];
      for (j = 0; j < 5; j++) { p = skin(polar(a2 + da * j / 4, Math.max(t2 + dt * j / 4, 0)), -WALL - 0.07 - 0.13 * (i % 4) / 4); if (p.y > CUT - 0.05) p.y = CUT - 0.05; arc.push(p); }
      b.tube(arc, 0.017, 9, 4, vary(COL.actin, 0.06));
    }
    solid('actin', b, { bump: 0, wet: 0.4 });
    anchor('actin', skin(polar(4.95, 1.62), -0.4), 2.0, 0, 0.8);
    b = new B();
    for (i = 0; i < 46; i++) {
      q = polar(rnd() * 6.283185, rnd.span(1.1, 2.0)); var tip = skin(q, -0.5), s0 = NC.clone().addScaledVector(q, 3.55), pts3 = []; if (tip.y > 1) tip.y = 1;
      for (j = 0; j <= 8; j++) { p = s0.clone().lerp(tip, j / 8); if (j) p.add(V(noise(i * 2, j * 0.9, 1), 0.6 * noise(i * 2, j * 0.9, 6), noise(i * 2, j * 0.9, 11)).multiplyScalar(0.75)); pts3.push(p); }
      if (crosses(pts3)) continue;
      b.tube(pts3, 0.02, 60, 5, vary(COL.fil, 0.05));
    }
    solid('filament', b, { bump: 0.5, scale: 20, wet: 0.4 });
    anchor('filament', V(-1.4, -0.2, 4.0), 2.0, 0.1, 0.6);

    /* ------------------------------------------------------------ free ribosomes, and the crowd of molecules in the cytosol */
    rnd = S.Random(110);
    list = []; b = new B(); var chains = [];
    function loose(n, make) { for (var m = 0; m < n; m++) { var p = V(rnd.span(-9.6, 9.6), 1.15 - 5 * Math.pow(rnd(), 1.6), rnd.span(-8.6, 8.6)); if (inCell(p, 0.5) && p.distanceTo(NC) > 3.75) make(p); } }
    loose(1300 * few, function (p) { list.push({ p: p, s: rnd.span(0.04, 0.05), up: rnd.dir(), col: vary(COL.ribo, 0.06) }); });
    for (i = 0; i < 46; i++) { p = i ? spot(0.2, -1, 1) : V(0.4, 0.95, 7.0); if (!p) continue; d = rnd.dir(); q = rnd.dir().cross(d).normalize(); var th = [], turnTo = function (j) { return p.clone().addScaledVector(d, Math.sin(j * 0.75) * 0.17 + j * 0.02).addScaledVector(q, Math.cos(j * 0.75) * 0.17 + j * 0.03); }; for (j = -1; j < 9; j++) th.push(turnTo(j)); b.tube(th, 0.011, 40, 5, rgb(0xc7748c)); for (j = 0; j < 8; j++) chains.push({ p: turnTo(j), s: 0.05, up: rnd.dir(), col: vary(COL.ribo, 0.04) }); if (!i) anchor('ribosome', p, 0.75, 0.1, 0.8); }
    many('ribosome', stone, list, { bump: 0, wet: 0.4 }); solid('ribosome', b, { bump: 0, wet: 0.4 }); many('ribosome', S.pebble(light ? 1 : 2, 0.22), chains, { bump: 0, wet: 0.4 });
    list = []; var tints = [0x9c8f86, 0x7f98a0, 0xa9827c, 0x8a93ad, 0xb7a27c].map(rgb);
    loose(5200 * few, function (p) { list.push({ p: p, s: rnd.span(0.014, 0.032), up: rnd.dir(), col: vary(tints[Math.floor(rnd() * 5)], 0.05) }); });
    many('cytosol', grain, list, { bump: 0, wet: 0.2 });
    anchor('cytosol', V(5.3, 0.4, 4.6), 1.3, 0.35, 0.7);

    /* vesicles that ride along the microtubules */
    list = out.tracks.map(function () { return { p: V(0, 0, 0), s: rnd.span(0.11, 0.15), col: vary(COL.ves, 0.05) }; });
    out.riders = many('vesicle', round, list, { bump: 0.2, scale: 9, wet: 0.8 }, { moving: true });
    out.place = function (time) {
      var M = new T.Matrix4(), m = out.riders;
      out.tracks.forEach(function (c, i) { var s = (time * 0.018 * (0.7 + (i % 4) * 0.2) + i * 0.37) % 1; if (i % 2) s = 1 - s; var p = c.getPointAt(0.04 + s * 0.92), k = list[i].s * Math.min(1, 12 * s, 12 * (1 - s)); p.y += list[i].s; m.setMatrixAt(i, M.makeScale(k, k, k).setPosition(p)); });
      m.instanceMatrix.needsUpdate = true;
    };
    out.place(0);
    return out;
  }

  root.Anatomy = { NUCLEUS: NC, LOOK: LOOK, TURN: NQ, INNER: NIN, nucAt: nucAt, build: build, IDS: IDS, CUT: CUT, SIZE: R };
})(typeof self !== 'undefined' ? self : this);
