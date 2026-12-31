/* The finished plasmid, in 3D: what the student faces at the cloning bench. pov.js puts it above the bench.
   The DNA is built once, as a straight stick, and the graphics card bends it into a ring (BEND below). So opening, closing, lighting up
   and shrinking are a handful of numbers, and nothing is built or thrown away while the picture moves. */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2, TOP = 0.92, HIGH = 1.55;   // the bench top, and the middle of the ring
  var R = 0.335, TURNS = 12, LOOSE = 0.0215;         // the radius of the ring, the turns of its helix, and the share of it that is a loose end
  var COPIES = [[-0.51, 0.28, 0.04, 0.19], [0.455, 0.36, -0.05, 0.13], [0.545, 0.08, 0.06, 0.18], [-0.565, 0, -0.1, 0.13]];   // place and size, seen from the ring
  var REST = { x: -0.085, z: 0.3 }, BIG = 1.18;     // where the tube comes to stand, in the gap between the two racks, and its size

  /* What the graphics card does with every point of the stick. position: x runs from 0 to 1 along the ring, y points away from its middle,
     z to the student. more: when it lights up (0 to 1), how light it is as a plan and as gold, how far out it is on a loose end. */
  var HEAD = 'attribute vec3 more; uniform float gap, roll, lit, seal, wave, gold, fat, part; uniform vec3 steel, raw, golden; varying float vGlow;\n';
  var BEND = [
    'float first = step(position.x, 0.0) * more.z, side = more.z - 2.0 * first;',   // the loose end of the first part stops winding, so that it faces the other one
    'float a = (position.x + side * gap * 0.012) * (6.283185 - 0.42 * gap), w = roll + first * gap * WIND, ca = cos(a), sa = sin(a), cw = cos(w), sw = sin(w);',
    'vec2 q = vec2(cw * position.y - sw * position.z, sw * position.y + cw * position.z) + vec2(0.03, 0.02) * side * more.z * gap;',
    'vec3 n = vec3(normal.x, cw * normal.y - sw * normal.z, sw * normal.y + cw * normal.z), objectNormal = vec3(n.x * ca + n.y * sa, n.y * ca - n.x * sa, n.z);',
    'float mine = 1.0 - step(0.04, abs(more.x - part)), on = max(mine, clamp((lit - more.x) * 6.0, 0.0, 1.0)), off = (abs(position.x - floor(position.x + 0.5)) - wave) * 14.0, hump = max(sin(on * 3.14159) + exp(-off * off), mine * 0.75);',
    'vec3 bent = vec3(sa * (RADIUS + q.x), ca * (RADIUS + q.x), q.y) + objectNormal * (fat + hump * 0.008 - (1.0 - on) * (0.007 - 0.005 * step(0.001, more.z) * (1.0 - seal)));',   // the plan is a thin wire; a part that lights up fills out, and swells for a moment
    'vColor = mix(mix(mix(steel * more.y, vColor, on), raw * more.y, step(0.001, more.z) * (1.0 - seal)), golden * (0.22 + 0.62 * more.y), gold) * (0.9 + q.y * 3.4);',   // what is in front is lighter; gold is held back, because with more light it turns lemon yellow
    'vGlow = 0.22 * on + 0.5 * hump + 0.35 * gold + 2.5 * gold * (1.0 - gold);'
  ].join('\n').replace(/RADIUS/g, R.toFixed(3)).replace('WIND', (TAU * TURNS * LOOSE).toFixed(3));

  function way(a, b, v) { return Math.max(0, Math.min(1, (v - a) / (b - a))); }   // how much of the way from a to b is done
  function ease(a, b, v) { v = way(a, b, v); return v * v * (3 - 2 * v); }
  function pop(a, b, v) { v = way(a, b, v) - 1; return 1 + 2.4 * v * v * v + 1.4 * v * v; }   // goes a little too far and comes back
  function hill(a, b, v) { return Math.sin(way(a, b, v) * Math.PI); }

  function make(s) {
    var T = s.T, g = new T.Group(), k, since = { designed: null, joined: null, prepared: null }, fresh = true, back = true;   // fresh: nothing was drawn yet; back: the first picture of a visit

    /* ---------- the DNA ---------- */
    function dna(parts, turns, out, thick, steps, sides, pairs) {   // out: from the axis to a strand; steps and pairs: points and base pairs in one turn
      var P = [], N = [], C = [], M = [], I = [], L = TAU * R, W = TAU * turns, all = 0, at = 0, geo = new T.BufferGeometry();
      var GROOVE = 2.5, F = 0.8;   // the strands are not opposite each other, which gives a wide and a narrow groove; F puts the loose ends one above the other
      parts.forEach(function (p) { all += p.w; });
      function sum(p, u, v, e) { return u * p.u[e] + v * p.v[e] + p.tip * p.t[e]; }
      function sweep(path, r, sides, tint, when, dull, loose) {   // a circle that travels along a path: u and v span it, t is the way it goes
        var start = P.length / 3;
        path.forEach(function (p, i) {
          for (var j = 0; j < sides; j++) {
            var b = j / sides * TAU, u = Math.cos(b) * p.wide, v = Math.sin(b) * p.wide, x = sum(p, u, v, 0), y = sum(p, u, v, 1), z = sum(p, u, v, 2);
            var here = start + i * sides + j, next = start + i * sides + (j + 1) % sides;
            P.push(p.x + x * r / L, p.y + y * r, p.z + z * r); N.push(x, y, z); C.push(tint.r, tint.g, tint.b); M.push(when, dull, loose ? Math.max(0.01, loose(p.x)) : 0);
            if (i) I.push(here - sides, next - sides, next, here - sides, next, here);
          }
        });
      }
      function strand(x0, x1, f, tint, when, dull, loose, round0, round1) {   // f: where on its way round the axis the strand is at twelve o'clock
        var n = Math.ceil((x1 - x0) * turns * steps), path = [], i, l = Math.sqrt(L * L + out * out * W * W), tx = L / l, tt = out * W / l;
        function point(x, turn) {
          var a = W * x + f, c = Math.cos(a), d = Math.sin(a);
          path.push({ x: x, y: c * out, z: d * out, u: [0, c, d], v: [-tt, -tx * d, tx * c], t: [tx, -tt * d, tt * c], wide: Math.cos(turn), tip: Math.sin(turn) });
        }
        for (i = round0 ? -3 : 0; i <= n + (round1 ? 3 : 0); i++) point(i < 0 ? x0 : i < n ? x0 + (x1 - x0) * i / n : x1, (i < 0 ? i : i > n ? i - n : 0) * TAU / 12);   // three more steps make a round end
        sweep(path, thick, sides, tint, when, dull, loose);
      }
      function base(x, from, to, tint, when, dull, loose) {   // half a rung: from its strand to the middle
        var y = to[0] - from[0], z = to[1] - from[1], l = Math.sqrt(y * y + z * z);
        function end(p, turn) { return { x: x, y: p[0], z: p[1], u: [1, 0, 0], v: [0, z / l, -y / l], t: [0, y / l, z / l], wide: Math.cos(turn), tip: Math.sin(turn) }; }
        sweep(loose ? [end(from, 0), end(to, 0), end(to, 0.8), end(to, 1.57)] : [end(from, 0), end(to, 0)], thick * 0.62, sides - 2, tint, when, dull, loose);
      }
      function pale(p, q) {   // lighter in the same hue: mixed with white, the dark colours turn grey
        var o = new T.Color(p.colour), h = o.getHSL({}); return s.col('#' + o.setHSL(h.h, h.s, h.l + (1 - h.l) * q).getHexString());
      }
      function left(x) { return (x - 1 + LOOSE) / LOOSE; } function right(x) { return -x / LOOSE; }   // how far out on a loose end: of the last part, and of the first
      parts.forEach(function (p, i) {   // each part is a piece of its own, so that its colour ends sharply
        var c = s.col(p.colour), x0 = at / all, x1 = (at + p.w) / all, last = i === parts.length - 1, end = last ? 1 - LOOSE : x1, when = i / parts.length, n = Math.round(turns * pairs); at += p.w;
        strand(x0, end, F, c, when, 0.92, null, !i, false); strand(x0, end, F + GROOVE, pale(p, 0.3), when, 1.5, null, false, last);
        if (last) { strand(end, 1, F, c, when, 0.92, left, false, true); strand(-LOOSE, 0, F + GROOVE, pale(p, 0.3), when, 1.2, right, true, false); }
        for (var j = Math.ceil(x0 * n - 0.5); j < x1 * n - 0.5; j++) {
          var x = (j + 0.5) / n, a = W * x + F, b = a + GROOVE, free = x > 1 - LOOSE;
          var A = [Math.cos(a) * out, Math.sin(a) * out], B = [Math.cos(b) * out, Math.sin(b) * out], mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
          base(x, A, mid, pale(p, 0.62), when, free ? 1.4 : 2, free && left); base(free ? x - 1 : x, B, mid, pale(p, 0.76), when, free ? 1.5 : 2.2, free && right);
        }
      });
      [['position', P], ['normal', N], ['color', C], ['more', M]].forEach(function (q) { geo.setAttribute(q[0], new T.Float32BufferAttribute(q[1], 3)); }); geo.setIndex(I);
      return geo;
    }
    var dials = { steel: { value: s.col('#778c9a') }, raw: { value: s.col('#b94459') }, golden: { value: s.col('#eaa94a') } };   // the numbers and colours BEND follows
    ['gap', 'roll', 'lit', 'seal', 'wave', 'gold', 'fat', 'part'].forEach(function (name) { dials[name] = { value: 0 }; });
    function bend() {
      var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: T.DoubleSide });   // both sides: beside a thinner neighbour one looks into the end of a part
      m.onBeforeCompile = function (sh) {
        for (var name in dials) sh.uniforms[name] = dials[name];
        sh.vertexShader = HEAD + sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n' + BEND).replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', 'vec3 transformed = bent;');
        sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor * vGlow;');
      };
      return m;
    }
    var ring = new T.Mesh(new T.BufferGeometry(), bend()), copies = new T.InstancedMesh(new T.BufferGeometry(), bend(), COPIES.length), one = new T.Object3D(); g.add(ring, copies);

    /* ---------- light and shade: three small pictures on flat sheets ---------- */
    function fade(c, r, stops) { var q = c.createRadialGradient(r, r, 0, r, r, r); stops.forEach(function (p) { q.addColorStop(p[0], 'rgba(' + p[1] + ')'); }); c.fillStyle = q; }   // from the middle to the edge
    var soft = s.picture(128, 128, function (c) { fade(c, 64, [[0, '255,255,255,1'], [0.25, '255,255,255,.93'], [0.5, '255,255,255,.62'], [0.75, '255,255,255,.2'], [1, '255,255,255,0']]); c.fillRect(0, 0, 128, 128); });
    var star = s.picture(256, 256, function (c) {   // a flash: every ray is painted four times, wider and wider, so that its edge is soft
      fade(c, 128, [[0, '255,255,255,1'], [0.12, '255,248,226,.9'], [0.3, '253,216,132,.42'], [0.65, '244,190,92,.1'], [1, '240,180,80,0']]); c.fillRect(0, 0, 256, 256);
      fade(c, 128, [[0, '255,250,235,.4'], [0.4, '252,212,124,.26'], [1, '240,180,80,0']]);
      for (var i = 0; i < 48; i++) {
        var x = Math.cos(i * TAU / 12), y = Math.sin(i * TAU / 12), l = i % 3 ? 84 : 128, w = 4 + 4 * Math.floor(i / 12);
        c.beginPath(); c.moveTo(128 - y * w, 128 + x * w); c.lineTo(128 + x * l, 128 + y * l); c.lineTo(128 + y * w, 128 - x * w); c.fill();
      }
    });
    var spark = s.picture(64, 64, function (c) {
      function to(a, r) { return [32 + Math.cos(a) * r, 32 + Math.sin(a) * r]; }
      c.fillStyle = 'rgba(255,255,255,.004)'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(63, 32);   // without the trace of white all over, its edge goes dark
      for (var i = 1; i < 5; i++) { var a = to((i - 0.5) * TAU / 4, 5), b = to(i * TAU / 4, 31); c.quadraticCurveTo(a[0], a[1], b[0], b[1]); } c.fill();
    });
    function sheet(map, colour, order, flat) {
      var m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: map, color: s.col(colour), transparent: true, depthWrite: false }));
      m.renderOrder = order; if (flat) m.rotation.x = -Math.PI / 2; g.add(m); return m;
    }
    var COOL = s.col('#fbfefe'), WARM = s.col('#ffedc4'), NAVY = s.col('#17323e'), BROWN = s.col('#4a3312');
    var veil = sheet(soft, '#ffffff', 2.5), pool = sheet(soft, '#ffdd90', 2.6, true), shade = sheet(soft, '#ffffff', 2.7, true), under = sheet(soft, '#17323e', 2.7, true), flash = sheet(star, '#ffffff', 2.8);
    flash.material.blending = T.AdditiveBlending;   // the flash only adds light; the veil quietens the room behind the ring, so that the ring stands out
    var dots = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: spark, vertexColors: true, transparent: true, depthWrite: false })); dots.renderOrder = 6; g.add(dots);
    var where = [], tint = [], i, a, r, c;   // the sparks: a fixed pattern, the golden ones first
    for (i = 0; i < 30; i++) {
      a = i * 2.39996; r = 0.55 + 0.45 * ((i * 7) % 10) / 10; c = s.col(['#eaa94a', '#ffd98a', '#eaa94a', '#64ced1', '#ffffff', '#ef8949'][i % (i < 12 ? 3 : 6)]);
      where.push(Math.cos(a) * r, Math.sin(a) * r, ((i * 3) % 5) / 10 - 0.2); tint.push(c.r, c.g, c.b);
    }
    dots.geometry.setAttribute('position', new T.Float32BufferAttribute(where, 3)); dots.geometry.setAttribute('color', new T.Float32BufferAttribute(tint, 3));

    /* ---------- the plate with colonies, and the student's tube ---------- */
    function plastic(kit, shine) {   // clear plastic: hardly there in the middle, seen at the edges, with one long reflection of this strength
      var q = kit.done(false), m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: s.col(shine), opacity: 0.1, transparent: true, depthWrite: false, side: T.DoubleSide });
      m.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= smoothstep(0.11, 0.05, abs(normal.x + 0.74)) * step(0.0, normal.z);\n' +
          'diffuseColor.a += 0.8 * pow(saturate(1.0 - abs(dot(normal, normalize(vViewPosition)))), 1.5) + 0.5 * totalEmissiveRadiance.g;');
      };
      q.children.forEach(function (p) { if (p.material === s.mats.glass) { p.material = m; p.renderOrder = 3; } });
      return q;
    }
    var dish = new T.Group(), tube = new T.Group(), colonies, body, lid, juice, TEAL = '#397484'; g.add(dish, tube); tube.rotation.set(0, -0.7, 0, 'ZYX');   // the hinge is behind, out of the way of the hoop, and the tab of the lid shows in the outline
    k = s.kit(); k.cyl(0.152, 0.152, 0.02, 0, 0.004, 0, '#e3d3b8', { seg: 40 });
    k.lathe([[0, 0.002], [0.16, 0.002], [0.163, 0.006], [0.163, 0.042], [0.158, 0.042], [0.158, 0.008]], 0, 0, 0, '#9ccbd6', { m: 'glass' }); dish.add(plastic(k, '#7f8a8c'));
    k = s.kit(); [[-0.07, 0.05, 1], [0.03, 0.075, 0.8], [0.085, 0.01, 1.1], [-0.015, 0, 0.9], [-0.095, -0.035, 0.8], [0.02, -0.08, 1], [0.1, -0.055, 0.75]].forEach(colony); colonies = k.done(false); dish.add(colonies);
    function colony(q) { k.ball(0.021 * q[2], q[0], 0.024, q[1], '#fffaf0', { sy: 0.6 }); }
    dish.position.set(0.44, TOP, 0.24); under.position.set(0.44, TOP + 0.002, 0.25); under.scale.set(0.46, 0.4, 1);
    k = s.kit(); k.lathe([[0, 0], [0.012, 0.001], [0.02, 0.008], [0.057, 0.135], [0.059, 0.262], [0.068, 0.263], [0.068, 0.272], [0.058, 0.272]], 0, 0, 0, '#86bfcc', { m: 'glass' }); body = plastic(k, '#ffffff'); tube.add(body);
    k = s.kit(); k.lathe([[0, 0], [0.064, 0], [0.069, 0.004], [0.069, 0.015], [0.063, 0.021], [0, 0.022]], 0.068, 0, 0, TEAL); k.cyl(0.052, 0.05, 0.02, 0.068, -0.02, 0, TEAL);
    k.ball(0.026, 0.141, 0.007, 0, TEAL, { sy: 0.32, sz: 1.1 }); k.ball(0.02, 0, 0.001, 0, TEAL, { sy: 0.45, sz: 1.2 });
    lid = k.done(false); lid.position.set(-0.068, 0.273, 0); tube.add(lid);   // it turns about its hinge
    k = s.kit(); k.lathe([[0.0545, 0.222], [0.052, 0.132]], 0, 0, 0, '#c57d12'); k.lathe([[0.052, 0.132], [0.017, 0.011], [0.012, 0.005], [0, 0.004]], 0, 0, 0, '#b66c0b');   // inside out: one sees the far wall, and the ring in front of it
    k.cyl(0.0545, 0.0545, 0.002, 0, 0.221, 0, '#f5b551');
    juice = k.done(false); juice.children[0].material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: s.col('#7a4704') }); tube.add(juice);
    g.traverse(function (m) { m.frustumCulled = false; });   // from the points of the stick, three.js cannot tell where the ring is

    /* ---------- what happens ---------- */
    function age(name, on, t, calm) {   // seconds since a job was finished: -1 if it is not, many if it was so from the start or nothing may move
      if (!on) { since[name] = null; return -1; }
      if (since[name] === null) since[name] = back ? -99 : t;
      return calm ? 99 : Math.max(0, t - since[name]);
    }
    function light(x, y, z, size, opacity, turn) {
      flash.visible = opacity > 0; flash.position.set(x, y, z); flash.scale.set(size, size, 1); flash.rotation.z = turn; flash.material.opacity = opacity;
    }
    function sparks(x, y, z, wide, size, opacity, n, turn) {
      dots.visible = opacity > 0; dots.position.set(x, y, z); dots.scale.set(wide, wide, wide); dots.rotation.z = turn; dots.material.size = size; dots.material.opacity = opacity; dots.geometry.setDrawRange(0, n);
    }

    function update(pose, t, calm) {
      if (fresh) { ring.geometry = dna(pose.parts, TURNS, 0.049, 0.0198, 30, 10, 6); copies.geometry = dna(pose.parts, 7, 0.06, 0.04, 10, 6, 4); }
      var d = age('designed', pose.designed, t, calm), j = age('joined', pose.joined, t, calm), p = age('prepared', pose.prepared, t, calm);
      var f = pose.t == null ? (pose.caught ? 99 : -1) : calm ? 99 : pose.t, size, v, i;   // f: seconds since the throw began, and many once it is over
      if (calm) t = 0;
      var y = HIGH + Math.sin(t * 0.8) * 0.012, sway = calm ? -0.2 : Math.sin(t * 0.45) * 0.3, gone = ease(0.62, 0.98, f);   // gone: how far the ring is into the tube

      dials.part.value = pose.part == null || f >= 0 ? -1 : pose.part / pose.parts.length;   // the part the student is reading about
      dials.lit.value = d < 0 ? 0 : Math.min(1.2, Math.max(d / 1.1, f * 2)); dials.gap.value = j < 0 ? 1 : 1 - ease(0, 0.6, j); dials.seal.value = ease(0.6, 0.9, j);   // all parts are lit when the tube arrives, whichever job was the last
      dials.wave.value = p >= 0 && p < 0.75 ? p * 1.3 - 0.25 : j < 0 ? -1 : (j - 0.6) * 0.75;   // light that runs from twelve o'clock down both sides
      dials.roll.value = Math.sin(t * 0.9) * 0.08 * dials.gap.value + Math.max(0, j) * 0.12;   // the loose ends feel for each other; the closed ring winds on, very slowly
      dials.gold.value = ease(0.6, 0.78, f); dials.fat.value = 0.021 * gone;

      /* the tube: it is thrown, meets the ring at 0.62, closes at 1.05, falls, rocks three times and stands */
      var go = way(0, 0.62, f), back = 1 - go, fall = way(1.04, 1.3, f), rock = way(1.32, 2.1, f), turn = Math.sin(rock * 3 * Math.PI) * 0.3 * (1 - rock) - back * back * 5.2;
      var half = 0.14 * BIG, mx = -back * (0.95 * back + 1.24 * go), my = back * back * 0.72 + back * go * 3.9 + go * go * 1.365, mz = 0.5 * back + 0.14 * go;   // its middle, which it turns about in the air
      mx += (REST.x - mx) * fall; my += (TOP + half - my) * fall * fall; mz += (REST.z - mz) * fall; v = half * (1 - fall);
      tube.position.set(mx + Math.sin(turn) * v, my - half + (1 - Math.cos(turn)) * v, mz); tube.rotation.z = turn;
      v = hill(1.29, 1.42, f) * 0.14; size = f < 0 ? 0 : BIG; tube.visible = f >= 0; tube.scale.set(size * (1 + v * 0.6), size * (1 - v), size * (1 + v * 0.6));   // it gives a little as it lands
      lid.rotation.z = 2.9 * (1 - ease(0.95, 1.05, f));
      size = ease(0.86, 1.04, f); juice.visible = size > 0; juice.scale.set(size, size, size); body.children[0].material.opacity = 0.34 - 0.24 * size;   // an empty tube is hard to see in the air

      /* the ring: above the bench, or shrunk to a golden one that stays in the tube */
      size = 1 + (0.119 * BIG - 1) * gone + hill(0.56, 0.7, f) * 0.06 + hill(0.6, 0.9, j) * 0.05; v = hill(0.62, 0.98, f); ring.scale.set(size, size, size);
      ring.position.set((tube.position.x - Math.sin(turn) * 0.165 * tube.scale.y) * gone, y + (tube.position.y + Math.cos(turn) * 0.165 * tube.scale.y - y) * gone + v * 0.16, tube.position.z * gone);
      ring.rotation.set(-1.15 * v, sway, gone < 1 ? -gone * TAU : turn);
      for (i = 0; i < COPIES.length; i++) {   // the copies come out of the ring, pass in front of its strands, drift around it, and leave with it
        var q = COPIES[i]; v = p < 0 ? 0 : pop(0.05 + i * 0.06, 0.5 + i * 0.06, p) * (1 - ease(0.62, 0.9, f));
        one.position.set(q[0] * v, y + q[1] * v + (calm ? 0 : Math.sin(t * 0.7 + i * 1.9) * 0.014), q[2] * v + 0.9 * v * (1 - v)); one.rotation.y = calm ? 0.2 : Math.sin(t * 0.5 + i * 2.1) * 0.4;
        one.scale.setScalar(q[3] * v + 0.0001); one.updateMatrix(); copies.setMatrixAt(i, one.matrix);
      }
      copies.instanceMatrix.needsUpdate = true; copies.visible = p > 0 && f < 0.9;

      /* the plate: the colonies come up out of the agar. All of this job is quick: it is mostly the last one, and the throw follows within half a second */
      size = p < 0 ? 0 : pop(0, 0.35, p); dish.visible = under.visible = size > 0; dish.scale.set(size, size, size); under.material.opacity = 0.42 * size; colonies.position.y = -0.02 * (1 - ease(0.2, 0.65, p));

      /* light and shade: they go from the ring to the tube */
      shade.position.set(REST.x * gone, TOP + 0.003, REST.z * gone + 0.01); shade.scale.set(0.98 - 0.79 * gone, 0.28 - 0.16 * gone, 1);
      shade.material.opacity = f < 1.04 ? 0.26 * (1 - gone) : 0.36 * fall; shade.material.color.copy(NAVY).lerp(BROWN, fall);
      v = ease(0.9, 1.4, f); veil.position.set(REST.x * v, HIGH - 0.27 * v, -0.3 + 0.532 * v); veil.scale.set(1.75 - 0.85 * v, 1.75 - 0.95 * v, 1); veil.material.color.copy(COOL).lerp(WARM, v); veil.material.opacity = 0.62 - 0.2 * v;
      v = ease(1.25, 2, f); pool.visible = v > 0; pool.position.set(REST.x, TOP + 0.0015, REST.z - 0.02); pool.scale.set(0.3 + 0.5 * v, 0.16 + 0.2 * v, 1); pool.material.opacity = 0.9 * v;
      if (f >= 1.25) {   // the end: rays behind the tube, sparks around it
        light(REST.x, TOP + 0.3, -0.28, 0.9 + 0.5 * v, 0.32 * v, t * 0.03); sparks(REST.x, TOP + 0.34, REST.z - 0.03, 0.12 + 0.18 * v, 0.1, v, 12, t * 0.05);
      } else if (f >= 0.56) {   // the catch
        v = way(0.56, 1, f); light(0, HIGH, -0.36, 0.5 + 1.3 * ease(0, 0.6, v), 1 - ease(0.7, 1.1, f), f); sparks(0, HIGH - 0.12 * v * v, 0.2, 0.15 + 0.5 * ease(-0.6, 0.9, v), 0.16 - 0.14 * v, 1 - v * v * v, 30, 0);
      } else {   // the ends are sealed
        v = way(0.52, 1.1, j); size = j < 0.52 ? 0 : 1 - ease(0.7, 1.2, j); light(0, y + R, 0.12, 0.12 + 0.5 * ease(0, 0.6, v), size, v); sparks(0, y + R, 0.12, 0.05 + 0.2 * v, 0.08 - 0.07 * v, size, 18, 0);
      }
      back = false;
      if (fresh) { fresh = false; copies.visible = dots.visible = tube.visible = true; }   // drawn once, too small or too faint to see: a phone has their shaders ready before they are needed
    }
    function reset() { since.designed = since.joined = since.prepared = null; back = true; }   // the student comes back: what is done is done, and is not played again
    return { group: g, update: update, reset: reset };
  }
  (root.LabStage = root.LabStage || {}).cloning = make;
})(this);
