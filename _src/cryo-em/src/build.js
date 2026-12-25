/* Model building. The map of one copy with the chain drawn as a tube, and a close look at one helix: sticks for the
   atoms, a net for the map. Atoms, map and scores come from the published structure 7A4M, by tools/model.py. */
(function (root) {
  'use strict';
  /* o: { T, parent, data, geometry (map of one copy), turns, run, calm } */
  function Builder(o) {
    var T = o.T, self = this, D = o.data, ball = new T.Group(), up = new T.Vector3(0, 1, 0);
    o.parent.add(ball); this.ball = ball; this.free = 0;
    function lin(c) { return new T.Color(c).convertSRGBToLinear(); }
    function v(a, i, s) { return new T.Vector3(a[i * 3] * s, a[i * 3 + 1] * s, a[i * 3 + 2] * s); }

    /* ---------- one copy: its map, and the chain as a tube, helices in gold ---------- */
    var copy = new T.Group(), n = D.trace.length / 3, line = []; ball.add(copy); for (var i = 0; i < n; i++) line.push(v(D.trace, i, 0.1));
    var seg = n * 4, sides = 7, tube = new T.TubeGeometry(new T.CatmullRomCurve3(line, false, 'centripetal'), seg, 0.1, sides, false), tint = new Float32Array(tube.attributes.position.count * 3), gold = lin(0xf2b52e), pale = lin(0xe8eef0);
    for (i = 0; i <= seg; i++) for (var j = 0; j <= sides; j++) { var c = D.helix[Math.min(n - 1, Math.round(i / seg * (n - 1)))] === '1' ? gold : pale; tint.set([c.r, c.g, c.b], (i * (sides + 1) + j) * 3); }
    tube.setAttribute('color', new T.BufferAttribute(tint, 3));
    var skin = new T.MeshStandardMaterial({ color: lin(0x6fc6dc), transparent: true, opacity: 0.34, roughness: 0.6, side: T.DoubleSide, depthWrite: false, envMapIntensity: 0.4 }), chain = new T.Mesh(tube, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, envMapIntensity: 0.5 })), cover = new T.Mesh(o.geometry, skin), middle = new T.Vector3();
    line.forEach(function (p) { middle.add(p); }); middle.divideScalar(n); var inner = new T.Group(); inner.position.copy(middle).negate(); inner.add(cover); var loose = new T.Group(); inner.add(loose); chain.position.copy(middle).negate(); loose.position.copy(middle); loose.add(chain); copy.add(inner); copy.scale.setScalar(2);
    /* the long helices upright, the outside towards us */
    var axis = line[70].clone().sub(line[45]).normalize(), out = middle.clone().normalize(), side = new T.Vector3().crossVectors(axis, out).normalize(); out.crossVectors(side, axis); copy.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, axis, out)).invert();
    var AWAY = { p: new T.Vector3().copy(side).multiplyScalar(2.1).addScaledVector(axis, 0.7), q: new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0.6, 0.3).normalize(), 1.5) };
    function away(k) { loose.position.copy(middle).addScaledVector(AWAY.p, k); loose.quaternion.identity().slerp(AWAY.q, k); }

    /* ---------- the whole shell ---------- */
    var shell = new T.Group(), many = new T.InstancedMesh(tube, new T.MeshStandardMaterial({ roughness: 0.45, envMapIntensity: 0.5 }), 24), m4 = new T.Matrix4(), hues = [0x5fb9d0, 0xf0b429, 0x7fd6a4, 0xff9d86, 0x9db7f5, 0xe8eef0]; many.frustumCulled = false;
    o.turns.forEach(function (r, k) { m4.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1); many.setMatrixAt(k, m4); many.setColorAt(k, lin(hues[k % 6])); }); shell.add(many); ball.add(shell);

    /* ---------- one helix, atom by atom ---------- */
    var zoom = new T.Group(), Z = 0.66, INK = { C: lin(0xf2b52e), N: lin(0x4b7bec), O: lin(0xe8553f), S: lin(0xd6e34a) }, net = new T.BufferGeometry(); ball.add(zoom);
    net.setAttribute('position', new T.BufferAttribute(new Float32Array(D.net).map(function (x) { return x * Z; }), 3)); net.setIndex(D.lines); zoom.add(new T.LineSegments(net, new T.LineBasicMaterial({ color: lin(0x6db4ff), transparent: true, opacity: 0.42, depthWrite: false })));
    var most = Math.max.apply(null, D.zoom.map(function (z) { return z.bonds.length; })), matt = new T.MeshStandardMaterial({ roughness: 0.4, envMapIntensity: 0.5 }), rods = new T.InstancedMesh(new T.CylinderGeometry(0.105, 0.105, 1, 8), matt, most * 2), knobs = new T.InstancedMesh(new T.SphereGeometry(0.135, 12, 9), matt, most + 20); rods.frustumCulled = knobs.frustumCulled = false; zoom.add(rods, knobs);
    var now = null, red = lin(0xff6a55), q = new T.Quaternion(), s = new T.Vector3(), d = new T.Vector3(), mid = new T.Vector3();
    function points(k) { var z = D.zoom[k], a = []; for (var i = 0; i < z.el.length; i++) a.push(v(z.xyz, i, Z)); return a; }
    /* the wrong side chain, turned by a part of its angle about its first bond */
    function turned(a, z, deg) {
      var k = D.turn[0], ca, cb, i; for (i = 0; i < a.length; i++) if (z.who[i] === k) { if (z.names[i] === 'CA') ca = a[i]; if (z.names[i] === 'CB') cb = a[i]; }
      var r = new T.Quaternion().setFromAxisAngle(cb.clone().sub(ca).normalize(), deg * Math.PI / 180);
      return a.map(function (p, i) { return z.who[i] === k && ['N', 'CA', 'C', 'O', 'CB'].indexOf(z.names[i]) < 0 ? p.clone().sub(cb).applyQuaternion(r).add(cb) : p; });
    }
    function rough(a, k) { return a.map(function (p, i) { return new T.Vector3(p.x + Math.sin(i * 12.9) * 0.42 * k, p.y + Math.sin(i * 78.2 + 1) * 0.42 * k, p.z + Math.sin(i * 37.7 + 2) * 0.42 * k); }); }
    function draw(k, a, mark) {
      var z = D.zoom[k], n = 0; now = k;
      z.bonds.forEach(function (b) { [[b[0], b[1]], [b[1], b[0]]].forEach(function (e) { var p = a[e[0]], w = a[e[1]]; mid.copy(p).add(w).multiplyScalar(0.5); d.copy(mid).sub(p); var l = d.length(); q.setFromUnitVectors(up, d.normalize()); s.set(1, l, 1); mid.add(p).multiplyScalar(0.5); m4.compose(mid, q, s); rods.setMatrixAt(n, m4); rods.setColorAt(n++, ink(z, e[0], mark)); }); });
      rods.count = n; a.forEach(function (p, i) { m4.makeTranslation(p.x, p.y, p.z); knobs.setMatrixAt(i, m4); knobs.setColorAt(i, ink(z, i, mark)); }); knobs.count = a.length;
      rods.instanceMatrix.needsUpdate = knobs.instanceMatrix.needsUpdate = rods.instanceColor.needsUpdate = knobs.instanceColor.needsUpdate = true;
    }
    function ink(z, i, mark) { return mark && z.who[i] === D.turn[0] && ['N', 'CA', 'C', 'O'].indexOf(z.names[i]) < 0 ? red : INK[z.el[i]]; }

    /* the view on the helix: the side chain that will be turned, and its place in the net, stand up at the top */
    var view = new T.Quaternion(); (function () { var z = D.zoom[0], a = points(0), t = turned(a, z, D.turn[1]), e = new T.Vector3(), c = new T.Vector3(); a.forEach(function (p, i) { if (z.who[i] === D.turn[0]) { if (z.names[i] === 'CA') c.copy(p); if (z.names[i] === 'OH' || z.names[i] === 'CZ') e.add(p).add(t[i]); } }); e.multiplyScalar(0.25).sub(c); view.setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2 - Math.atan2(e.z, e.y) - Math.PI / 2 - 0.25); })();
    this.view = view;
    var shows = '';
    function pick(name) { shows = name; copy.visible = name === 'copy'; zoom.visible = name === 'zoom'; shell.visible = name === 'shell'; }
    pick('');
    /* s: { show: 'copy' | 'zoom' | 'shell', chain: 'none' | 'away' | 'in', slip: 0..2, turn: true, rough: true } */
    this.put = function (s) {
      s = s || {}; if (s.show !== shows) { if (s.show === 'zoom') ball.quaternion.copy(view); else ball.quaternion.set(0, 0, 0, 1); self.free = s.show === 'zoom' ? 1e9 : 2; } pick(s.show || '');
      if (s.show === 'copy') { loose.visible = s.chain !== 'none'; away(s.chain === 'away' ? 1 : 0); }
      if (s.show === 'zoom') { var k = s.slip || 0, a = points(k); draw(k, s.turn ? turned(a, D.zoom[k], D.turn[1]) : s.rough ? rough(a, 1) : a, s.turn); }
    };
    this.shows = function () { return shows; };
    this.tick = function (dt) { if (self.free > 0) self.free -= dt; else if (!o.calm() && shows) ball.rotateOnWorldAxis(up, dt * 0.25); };
    this.turn = function (dx, dy) { self.free = shows === 'zoom' ? 1e9 : 4; ball.rotateOnWorldAxis(up, dx * 0.009); ball.rotateOnWorldAxis(new T.Vector3(1, 0, 0), dy * 0.009); };
    this.fit = function (then) { self.free = 4; o.run(3, function (k) { away(1 - k); }, then); };
    this.slip = function (k, then) { o.run(0.35, function (t) { rods.scale.setScalar(1 - 0.06 * t); knobs.scale.copy(rods.scale); }, function () { draw(k, points(k)); o.run(0.45, function (t) { rods.scale.setScalar(0.94 + 0.06 * t); knobs.scale.copy(rods.scale); }, then); }); };
    this.rotamer = function (then) { var a = points(0); o.run(2.2, function (t) { draw(0, turned(a, D.zoom[0], D.turn[1] * (1 - t)), t < 1); }, then); };
    this.refine = function (then) { var a = points(0); o.run(2.4, function (t) { draw(0, rough(a, 1 - t)); }, then); };
  }
  root.Builder = Builder;
})(this);
