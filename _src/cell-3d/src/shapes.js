/* The cell in 3D: the shape tools. Noise, surfaces from a formula, tubes, flat sacs and scattered copies.
   Everything is seeded, so the cell is the same on every visit. */
(function (root) {
  'use strict';
  var T = root.THREE;

  function Random(seed) {
    var s = seed >>> 0;
    var r = function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.span = function (a, b) { return a + (b - a) * r(); };
    r.dir = function () { var z = r.span(-1, 1), a = r() * 6.283185, q = Math.sqrt(1 - z * z); return new T.Vector3(q * Math.cos(a), z, q * Math.sin(a)); };
    return r;
  }

  /* smooth noise between -1 and 1 */
  var perm = (function () {
    var r = Random(7), p = [], i, j, t; for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = p[i]; p[i] = p[j]; p[j] = t; }
    return p.concat(p);
  })();
  function noise(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z;
    X &= 255; Y &= 255; Z &= 255; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
    function h(i, j, k) { return perm[perm[perm[(X + i) & 255] + ((Y + j) & 255)] + ((Z + k) & 255)] / 127.5 - 1; }
    function l(p, q, t) { return p + (q - p) * t; }
    return l(l(l(h(0, 0, 0), h(1, 0, 0), a), l(h(0, 1, 0), h(1, 1, 0), a), b), l(l(h(0, 0, 1), h(1, 0, 1), a), l(h(0, 1, 1), h(1, 1, 1), a), b), c);
  }
  function rgb(hex) { return [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* collects many shapes in one geometry, so that one element is one draw call */
  function Builder() { this.p = []; this.n = []; this.c = []; this.i = []; }
  /* a surface from a formula: f(u, v) gives a point for u and v between 0 and 1. wrap joins the two ends of u. */
  Builder.prototype.grid = function (nu, nv, f, col, wrap) {
    var P = [], base = this.p.length / 3, i, j, q, c, W = nu + 1, a = new T.Vector3(), b = new T.Vector3(), N = [], last = null, me = this;
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) P.push(f(wrap && i === nu ? 0 : i / nu, j / nv));
    function at(i, j) { return P[j * W + (wrap ? (i + nu) % nu : Math.max(0, Math.min(nu, i)))]; }
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      a.subVectors(at(i + 1, j), at(i - 1, j)); b.subVectors(at(i, Math.min(nv, j + 1)), at(i, Math.max(0, j - 1)));
      q = new T.Vector3().crossVectors(a, b); N.push(q.lengthSq() > 1e-14 ? q.normalize() : null);
    }
    /* the points where a surface closes have no direction of their own: take it from the ring next to them */
    [[0, 1], [nv, nv - 1]].forEach(function (e) {
      var sum = new T.Vector3(), k, bad = false;
      for (k = 0; k <= nu; k++) { if (!N[e[0] * W + k]) bad = true; if (N[e[1] * W + k]) sum.add(N[e[1] * W + k]); }
      if (bad) { sum.normalize(); for (k = 0; k <= nu; k++) N[e[0] * W + k] = sum; }
    });
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      q = P[j * W + i]; last = N[j * W + i] || last || new T.Vector3(0, 1, 0); c = typeof col === 'function' ? col(i / nu, j / nv, q) : col;
      me.p.push(q.x, q.y, q.z); me.n.push(last.x, last.y, last.z); me.c.push(c[0], c[1], c[2]);
    }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      q = base + j * W + i; this.i.push(q, q + 1, q + W, q + 1, q + W + 1, q + W);
    }
    return this;
  };
  Builder.prototype.ball = function (c, r, col, rough, n) {
    n = n || 12; rough = rough || 0;
    return this.grid(n, Math.ceil(n * 0.7), function (u, v) {
      var a = u * 6.283185, t = v * Math.PI, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a);
      var k = r * (1 + rough * noise(x * 2.2 + c.x * 3, y * 2.2 + c.y * 3, z * 2.2 + c.z * 3));
      return new T.Vector3(c.x + x * k, c.y + y * k, c.z + z * k);
    }, col, true);
  };
  Builder.prototype.tube = function (pts, r, seg, sides, col) {
    var curve = new T.CatmullRomCurve3(pts), F = curve.computeFrenetFrames(seg, false), C = [], i;
    for (i = 0; i <= seg; i++) C.push(curve.getPointAt(i / seg));
    return this.grid(sides, seg, function (u, v) {
      var k = Math.round(v * seg), a = u * 6.283185, q = typeof r === 'function' ? r(v) : r;
      return C[k].clone().addScaledVector(F.normals[k], Math.cos(a) * q).addScaledVector(F.binormals[k], Math.sin(a) * q);
    }, typeof col === 'function' ? function (u, v) { return col(v); } : col, true);
  };
  /* A flat closed sac. mid(x, y) is its middle surface for a point of the unit disc, thick(d) half its height at distance d
     from the centre, edge(a) how far the outline reaches in direction a. Returns a function that finds a point on it. */
  Builder.prototype.sac = function (nu, nv, mid, thick, edge, col) {
    function normal(x, y) {
      var e = 0.004, a = mid(x + e, y).sub(mid(x - e, y)), b = mid(x, y + e).sub(mid(x, y - e)); return a.cross(b).normalize();
    }
    function point(a, d, side) {
      var k = d * edge(a), x = Math.cos(a) * k, y = Math.sin(a) * k, n = normal(x, y);
      return { p: mid(x, y).addScaledVector(n, side * thick(d)), n: n.multiplyScalar(side) };
    }
    this.grid(nu, nv * 2, function (u, v) {
      var w = v * 2 - 1, d = 1 - Math.pow(Math.abs(w), 2.2);         // rows gather at the rim, where the sac curves
      return point(u * 6.283185, d, w < 0 ? 1 : -1).p;
    }, col, true);
    return point;
  };
  Builder.prototype.geometry = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  };

  /* many copies of one small shape: list of { p, s (number or [x, y, z]), up, col } */
  function copies(geo, mat, list) {
    var m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
    m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(list.length * 3), 3);
    list.forEach(function (o, i) {
      if (o.up) q.setFromUnitVectors(Y, o.up); else q.identity();
      if (o.s.length) s.set(o.s[0], o.s[1], o.s[2]); else s.set(o.s, o.s, o.s);
      m.setMatrixAt(i, M.compose(o.p, q, s)); m.instanceColor.setXYZ(i, o.col[0], o.col[1], o.col[2]);
    });
    m.frustumCulled = false; return m;
  }
  function pebble(detail, rough) {
    var g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = g.attributes.normal, i, x, y, z, k, l;
    for (i = 0; i < p.count; i++) {
      x = p.getX(i); y = p.getY(i); z = p.getZ(i); l = Math.sqrt(x * x + y * y + z * z); k = 1 + rough * noise(x * 1.9 + 9, y * 1.9, z * 1.9);
      n.setXYZ(i, x / l, y / l, z / l); p.setXYZ(i, x * k, y * k, z * k);
    }
    return g;
  }

  root.Shapes = { Random: Random, noise: noise, rgb: rgb, mix: mix, Builder: Builder, copies: copies, pebble: pebble };
})(typeof self !== 'undefined' ? self : this);
