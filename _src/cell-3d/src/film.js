/* The cell in 3D: what the short films have in common. A stage with its own right, up and front, things that move on it, and the
   list of films (Stories), one for each part that has one. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes;
  function V(x, y, z) { return new T.Vector3(x, y, z); }
  function ramp(a, b, t) { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); }

  /* many rods or balls whose places change with every picture */
  function Rods(n, geo, mat, col) {
    var list = [], i; for (i = 0; i < n; i++) list.push({ p: V(0, 0, 0), s: 1e-4, col: typeof col === 'function' ? col(i) : col });
    var m = S.copies(geo, mat, list), a = m.instanceMatrix.array; this.mesh = m; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.rod = function (i, p, q, r) {
      var dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, k = i * 16; r = Math.max(r, 1e-4);
      var ux = dx / l, uy = dy / l, uz = dz / l, ax, ay, az, n; if (Math.abs(uy) < 0.9) { ax = uz; ay = 0; az = -ux; } else { ax = 0; ay = -uz; az = uy; }
      n = Math.sqrt(ax * ax + ay * ay + az * az); ax /= n; ay /= n; az /= n; var bx = ay * uz - az * uy, by = az * ux - ax * uz, bz = ax * uy - ay * ux, h = r > 2e-4 ? l * 1.18 : 1e-4;                      // a hidden rod must not stay as a hairline
      a[k] = ax * r; a[k + 1] = ay * r; a[k + 2] = az * r; a[k + 4] = dx / l * h; a[k + 5] = dy / l * h; a[k + 6] = dz / l * h; a[k + 8] = bx * r; a[k + 9] = by * r; a[k + 10] = bz * r;
      a[k + 12] = (p.x + q.x) / 2; a[k + 13] = (p.y + q.y) / 2; a[k + 14] = (p.z + q.z) / 2;
    };
    this.ball = function (i, p, r) { var k = i * 16; r = Math.max(r, 1e-4); a[k] = a[k + 5] = a[k + 10] = r; a[k + 1] = a[k + 2] = a[k + 4] = a[k + 6] = a[k + 8] = a[k + 9] = 0; a[k + 12] = p.x; a[k + 13] = p.y; a[k + 14] = p.z; };
    this.at = function (i, out) { var k = i * 16; return out.set(a[k + 12], a[k + 13], a[k + 14]); };
    this.done = function () { m.instanceMatrix.needsUpdate = true; };
  }

  /* front points from the stage to the visitor, mid is its middle, id is the part that the film belongs to */
  function stage(mat, id, front, mid) {
    var right = V(0, 1, 0).cross(front).normalize(), up = front.clone().cross(right), objects = [], name = '';
    function at(a, b, c, out) { return (out || V(0, 0, 0)).set(mid.x + right.x * a + up.x * b + front.x * c, mid.y + right.y * a + up.y * b + front.y * c, mid.z + right.z * a + up.z * b + front.z * c); }
    function add(m, late) { m.frustumCulled = false; m.visible = false; if (late) m.renderOrder = 2; objects.push(m); return m; }
    function part(n) { name = n; }                                       // what is made after this belongs to the part n
    function skin(o) { o.show = true; o.part = name; o.bump = o.bump || 0; return mat(id, o); }
    function rods(n, col, wet) { var r = new Rods(n, new T.CylinderGeometry(1, 1, 1, 7, 1, true), skin({ copies: true, wet: wet || 0.5 }), col); add(r.mesh); return r; }
    function balls(n, col, detail, rough) { var r = new Rods(n, S.pebble(detail, rough), skin({ copies: true, wet: 0.6 }), col); add(r.mesh); return r; }
    /* a protein from a few round lumps, each [right, up, front, size]; glass makes it see-through */
    function blob(col, lumps, glass, seed) {
      var b = new S.Builder(), rnd = S.Random(seed); lumps.forEach(function (l) { b.ball(V(l[0], l[1], l[2]), l[3], S.mix(col, [1, 1, 1], rnd() * 0.18), 0.2, 22); });
      return add(new T.Mesh(b.geometry(), skin(glass ? { glass: glass, wet: 0.9 } : { wet: 0.6 })), !!glass);
    }
    return { right: right, up: up, front: front, mid: mid, at: at, add: add, part: part, skin: skin, rods: rods, balls: balls, blob: blob, objects: objects, face: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, front)) };
  }
  /* the steps of a film: { at, still, text, lit, view }. lit says how bright things are in that step, from 0 to 1. On the stage
     everything is bright unless lit says less; in the rest of the cell everything is dim unless lit says more. */
  /* a small folded protein, as it leaves the ER: the same one in the films after that */
  function globe(col) { var g = new S.Builder(), j, z, q, n = 40; for (j = 0; j < n; j++) { z = 1 - 2 * (j + 0.5) / n; q = Math.sqrt(1 - z * z); g.ball(V(0.068 * q * Math.cos(j * 0.6), 0.07 * z, 0.064 * q * Math.sin(j * 0.6)), 0.025, col[Math.floor(j / 5) % 2], 0, 8); } return g.geometry(); }
  /* names that follow the molecules: list them once, then say for every picture where each one is and whether it shows */
  function names(up, list) {
    var all = list.map(function (n) { return { text: n, p: V(0, 0, 0), on: false }; });
    return { all: all, set: function (i, from, lift, on) { all[i].p.copy(from).addScaledVector(up, lift); all[i].on = !!on; } };
  }
  root.Film = { names: names, globe: globe, V: V, ramp: ramp, stage: stage }; root.Stories = {};
})(typeof self !== 'undefined' ? self : this);
