/* The cell in 3D: what the Golgi apparatus does, as a short film. A vesicle brings the protein from the ER, the protein moves up
   through the stack, its sugars are trimmed and rebuilt, and it is sorted and sent on: out of the cell, or by way of an endosome to a lysosome.
   The stage is a stack of sacs, enlarged and cut open, over the real one. Everything follows from the time t alone.
   Simplified: sizes and speed, four sacs, and the cell surface and the endosome stand close by. The sacs themselves move up here
   and carry the protein (cisternal maturation, the picture most often used today); vesicles between the sacs also play a part.
   The sugars have the usual colours: blue N-acetylglucosamine, green mannose, yellow galactose, purple sialic acid. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, mix = S.mix, PI2 = 6.283185;
  var COL = { near: rgb(0xf0c06a), far: rgb(0xd9695a), er: rgb(0x4fa3bd), protein: [rgb(0x7fd08a), rgb(0x4fb57f)], other: [rgb(0x9b7fe0), rgb(0x7a5fd0)], heads: rgb(0xf0c3a4), tails: rgb(0x9a5a50), lyso: rgb(0x7fa6dc), junk: rgb(0x9dbbe2) };
  var BLUE = rgb(0x2f7be0), GREEN = rgb(0x35b04a), YELLOW = rgb(0xffd21f), PURPLE = rgb(0xa437b8);
  /* a sugar tree next to its protein: right, up, colour, and when it comes and goes */
  var TREE = [[0.125, 0, BLUE, -1, 99], [0.165, 0, BLUE, -1, 99], [0.207, 0, GREEN, -1, 99], [0.238, 0.034, GREEN, -1, 99], [0.238, -0.034, GREEN, -1, 99],
    [0.28, 0.018, GREEN, -1, 10.6], [0.28, 0.056, GREEN, -1, 10.9], [0.28, -0.018, GREEN, -1, 11.2], [0.28, -0.056, GREEN, -1, 11.5], [0.32, 0.036, GREEN, -1, 10.3], [0.32, -0.036, GREEN, -1, 10.4],
    [0.277, 0.046, BLUE, 12.0, 99], [0.277, -0.046, BLUE, 12.3, 99], [0.317, 0.054, YELLOW, 13.0, 99], [0.317, -0.054, YELLOW, 13.3, 99], [0.357, 0.06, PURPLE, 14.0, 99], [0.357, -0.06, PURPLE, 14.3, 99]];
  var LONG = 27; F.TREE = TREE;                                         // the next film shows the finished tree

  root.Stories.golgi = function (mat) {
    var turn = 0.3, tilt = 0.86, front = V(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)), st = F.stage(mat, 'golgi', front, V(5.1, 3.1, 1.7)), at = st.at, i, k, b, tmp = V(0, 0, 0), focus = V(0, 0, 0);
    function put(m, a, y, c, s) { at(a, y, c, m.position); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, s)); }

    /* ---------------------------------------------------------------- the stack: one shape, used for every sac */
    var W = 1.12, H = 0.135, D = 0.6, THICK = 0.032, SLOT = 0.4, LOW = -0.78;
    function edge(u, o, v) {                                            // around, outside (1) or inside (0), backwards
      var a = u * PI2, c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2), w = v * Math.PI / 2, m = Math.pow(Math.max(0, Math.cos(w)), 0.45), n = THICK * (1 - o), x = c * q * (W - n) * m;
      return V(x, s * q * (H * (0.86 + 0.3 * Math.pow(Math.abs(x) / W, 5)) - n) * m + 0.11 * x * x / (W * W) + 0.012 * Math.sin(x * 6), -(D - n) * Math.sin(w));
    }
    b = new S.Builder(); b.grid(110, 16, function (u, v) { return edge(u, 1, v); }, [1, 1, 1], true); b.grid(110, 16, function (u, v) { return edge(u, 0, v); }, [0.5, 0.42, 0.42], true); b.grid(160, 2, function (u, v) { return edge(u, v, 0); }, [1, 0.97, 0.92], true);
    var shape = b.geometry(), sacs = []; st.part('stack');
    for (k = -3; k <= 3; k++) sacs.push({ k: k, m: st.add(new T.Mesh(shape, st.skin({ bump: 0.2, scale: 5, wet: 0.7 }))) });
    /* small vesicles that carry enzymes back down */
    st.part('back'); var back = st.balls(8, function (i) { return mix(COL.near, COL.far, i / 8); }, 2, 0.05);

    /* ---------------------------------------------------------------- cargo: two proteins for the outside, two for the lysosome */
    function ball(col, name) {
      var g = F.globe(col);
      st.part(name); return [0, 1].map(function () { return st.add(new T.Mesh(g, st.skin({ wet: 0.6 }))); });
    }
    var ours = ball(COL.protein, 'protein'), others = ball(COL.other, 'other'); st.part('sugar'); var sugar = st.balls(TREE.length * 2, function (i) { return TREE[i % TREE.length][2]; }, 2, 0);
    st.part('vesicle'); function bubble(col, glass, seed) { return st.blob(col, [[0, 0, 0, 1]], glass, seed); }
    var inn = [bubble(COL.er, 0.5, 1), bubble(COL.er, 0.5, 2)], out = [bubble(COL.far, 0.5, 3), bubble(COL.far, 0.5, 4)];

    /* ---------------------------------------------------------------- where they go: the plasma membrane and a lysosome */
    var MB = 1.3, GAP = 0.09, AX = -0.5, NA = 84, NC = 5, lx = 0.98, ly = 1.0; st.part('surface');
    var heads = st.balls(NA * NC * 2, COL.heads, 0, 0), tails = st.rods(NA * NC, COL.tails, 0.3); st.part('lysosome');
    var lyso = bubble(COL.lyso, 0.55, 5), junk = st.balls(9, COL.junk, 1, 0.3), p = V(0, 0, 0), q = V(0, 0, 0);

    var STEPS = [
      { at: 0, still: 2.4, text: 'A vesicle brings the protein from the ER.', lit: { stack: 0.35, back: 0.1, surface: 0, lysosome: 0, other: 0.4 }, more: {
        text: ['Proteins leave the ER in membrane carriers. Here they are two round vesicles. In human cells they are often a network of tubes, and they pass a station between the ER and the Golgi.'], from: ['weigel', 'appenzeller'] } },
      { at: 5.2, still: 7.0, text: 'The protein moves up through the stack.', lit: { back: 0.3, surface: 0, lysosome: 0, other: 0.4 }, more: {
        text: ['Here each sac moves up with its proteins, while small vesicles with a coat called COPI bring some of the enzymes back down. In yeast this has been filmed, and in animal cells large collagen molecules cross the Golgi without leaving the sacs.', 'The question is not settled. Small proteins may also travel in vesicles, between sacs that stay where they are.'], from: ['losev', 'bonfanti', 'liucopi', 'glick', 'pellett'] } },
      { at: 9.4, still: 14.8, text: 'On the way, its sugars are trimmed and rebuilt.', lit: { stack: 0.3, back: 0, surface: 0, lysosome: 0, other: 0.1 }, more: {
        text: ['The sugar tree is trimmed first and then rebuilt. Blue is N-acetylglucosamine, green is mannose, yellow is galactose and purple is sialic acid. Enzymes in the wall of the sacs do the work, one after the other, and trimming and adding overlap.', 'Not every protein gets the full tree; some keep a simpler one. The sugars can protect a protein from being cut, keep it in solution, and help other molecules to recognise it.'], from: ['moremen', 'chengnt', 'khoder', 'welch', 'varki'] }, view: { p: at(0.0, 0.02, 0), r: 0.92 } },
      { at: 16, still: 18.6, text: 'At the top, proteins are sorted into vesicles.', lit: { back: 0, surface: 0, lysosome: 0 }, more: {
        text: ['On this side, proteins are packed into different carriers for different addresses. Most enzymes for the lysosome carry a label, mannose 6-phosphate. A receptor in the membrane, the M6P receptor, holds on to it.', 'Not all proteins go on. Proteins that belong in the ER, but came along, are sent back.'], from: ['guo', 'braulke', 'leborgne', 'brauer'] } },
      { at: 20.2, still: 23.6, text: 'Each vesicle goes to its own address.', lit: { stack: 0.2, back: 0 }, more: {
        text: ['The green proteins leave the cell. The purple ones are enzymes for the lysosome. They come to an endosome first, drawn in blue, and reach the lysosome from there. The receptor that brought them returns to the Golgi.'], from: ['braulke', 'canuel'] } }
    ];
    /* the enzymes that work on the sugar tree sit in the wall of the sac, one after the other */
    st.part('enzyme'); var TEAM = [['Mannosidase', 0x3aa35a, 9.9, 11.9], ['GlcNAc transferase', 0x3f86e0, 11.7, 12.9], ['Galactosyltransferase', 0xe0b92a, 12.7, 13.9], ['Sialyltransferase', 0xa94fc0, 13.7, 15.2]], tools = TEAM.map(function (e, n) { return st.blob(rgb(e[1]), [[-0.045, 0, 0, 0.062], [0.045, 0.01, 0, 0.058]], 0.75, 50 + n); });
    st.part('receptor'); var holder = [0, 1].map(function (n) { return st.blob(rgb(0xf08a3a), [[0, 0, 0, 0.045], [-0.05, 0.01, 0, 0.032]], 0.95, 60 + n); }), names = F.names(st.up, TEAM.map(function (e) { return e[0]; }).concat(['COPI vesicles', 'M6P receptor']));
    var up1 = 0, sac0 = 0, open = 0, freed = 0;
    function set(t, time) {
      var show = ramp(0, 0.8, t) * (1 - ramp(LONG - 0.8, LONG, t)), lift = -0.6 + 0.6 * ramp(3, 4.7, t) + ramp(5.6, 8.2, t) + ramp(9.8, 12, t) + ramp(12.9, 15.4, t), y0, j, s, w, a, y, c, z, d, g;
      sacs.forEach(function (o) {
        var at0 = o.k + lift, size = ramp(-0.6, -0.02, at0) * (1 - ramp(3.15, 3.8, at0)); if (o.k === 0) size *= 1 - ramp(18.6, 20.4, t);
        put(o.m, 0, LOW + SLOT * at0 + 0.008 * Math.sin(time + o.k), 0, show * size); mixTo(o.m.material.uniforms.uTint.value, Math.max(0, Math.min(1, at0 / 3)));
      });
      y0 = LOW + SLOT * lift + 0.008 * Math.sin(time); up1 = lift; sac0 = y0;
      for (j = 0; j < 8; j++) { d = (time * 0.06 + j / 8) % 1; a = (j % 2 ? 1 : -1) * (1.3 + 0.06 * Math.sin(j * 3 + time * 0.5)); back.ball(j, at(a, 0.55 - 1.4 * d, -0.1 - 0.05 * (j % 3), tmp), 0.062 * show * ramp(0, 0.1, d) * (1 - ramp(0.9, 1, d))); } back.done();

      /* in with two vesicles from below, out with two others at the top */
      var come = [ramp(0.3, 3.1, t), ramp(0.9, 3.4, t)], melt = ramp(3.1, 4.7, t), bud = ramp(16.4, 18.2, t), go = ramp(20.3, 22.2, t), merge = ramp(22.3, 23.6, t), V0 = [[-1.0 + 0.62 * come[0], -1.75 + 0.93 * come[0]], [1.2 - 0.72 * come[1], -1.8 + 0.97 * come[1]]];
      open = Math.sin(Math.PI * ramp(22.2, 25.4, t)); freed = ramp(22.7, 24.6, t);
      inn.forEach(function (m, n) { put(m, V0[n][0], V0[n][1], 0.1, show * 0.215 * (1 - melt)); });
      var top = LOW + SLOT * 3 + H + 0.14, O = [[-0.42 + (AX + 0.42) * go, top + 0.13 * bud + (MB - 0.2 - top - 0.13) * go], [0.5 + (lx - 0.66) * 0.55 * go, top + 0.13 * bud + (ly - top - 0.16) * go]];
      put(out[0], O[0][0], O[0][1], 0.12, show * 0.205 * bud * (1 - merge)); put(out[1], O[1][0] + 0.2 * merge, O[1][1], 0.12, show * 0.205 * bud * (1 - merge));
      [ours, others].forEach(function (pair, n) {
        pair.forEach(function (m, j) {
          var side = j ? 1 : -1; a = V0[n][0] + (n ? 0.075 : -0.045) * 1 + side * 0.04 + (n ? -0.06 : 0) ; y = V0[n][1] + side * 0.085; c = 0.13;
          a += ((n ? [0.55, 0.82][j] : [-0.78, -0.2][j]) - a) * melt; y += (y0 + 0.11 * a * a / (W * W) + 0.006 * Math.sin(time * 1.4 + j) - y) * melt; c += (0.05 - c) * melt;
          w = ramp(16.6 + j * 0.3, 18.0 + j * 0.3, t); a += (O[n][0] - (n ? 0 : 0.06) + side * 0.02 - a) * w; y += (O[n][1] + side * 0.085 - y) * w; c += (0.14 - c) * w;
          if (n) { a += (lx + side * 0.09 - a) * merge; y += (ly + side * 0.05 - y) * merge; }
          else { a += side * 0.36 * freed; y += (MB + 0.33 + 0.04 * j - y) * freed; c += 0.1 * freed; }
          put(m, a, y, c, show); m.rotateZ(0.12 * Math.sin(time * 0.9 + j + n)); m.userData.h = y;
          if (!n) for (k = 0; k < TREE.length; k++) { g = TREE[k]; s = ramp(g[3], g[3] + 0.4, t) * (1 - ramp(g[4], g[4] + 0.5, t)); z = ramp(g[4], g[4] + 0.5, t); sugar.ball(j * TREE.length + k, at(a + g[0] + 0.07 * z, y + g[1] + 0.05 * z * (g[1] < 0 ? -1 : 1), c + 0.03 + 0.05 * z, tmp), 0.0205 * show * s); }
        });
      }); sugar.done();
      tools.forEach(function (m, n) {
        w = ramp(TEAM[n][2], TEAM[n][2] + 0.35, t) * (1 - ramp(TEAM[n][3] - 0.35, TEAM[n][3], t)); m.position.copy(ours[1].position).addScaledVector(st.right, [0.27, 0.27, 0.31, 0.35][n]).addScaledVector(st.up, 0.085).addScaledVector(front, 0.06 + 0.15 * (1 - w)); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, show * w)); names.set(n, m.position, 0.16, w > 0.5);
      });
      holder.forEach(function (m, n) { w = ramp(16.8, 18, t) * (1 - ramp(22.4, 23.2, t)); m.position.copy(others[n].position).addScaledVector(st.right, -0.105).addScaledVector(front, 0.02); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, show * w)); });
      names.set(5, holder[0].position, -0.2, t > 17.6 && t < 20.1); names.set(4, at(1.32, 0.0, 0, tmp), 0, t > 5.6 && t < 9.2);

      /* the membrane opens where the vesicle joins it */
      for (i = 0; i < NA; i++) for (j = 0; j < NC; j++) {
        a = (i + 0.5) / NA * 3.3 - 1.65; d = a - AX; w = Math.exp(-j * j * 0.12) * 0.23 * open; a += (d < 0 ? -1 : 1) * w * Math.exp(-Math.abs(d) * 3.2); y = MB + 0.02 * Math.sin(a * 3 + time * 0.5) - 0.13 * open * Math.exp(-Math.pow((Math.abs(a - AX) - 0.22) * 7, 2)) * Math.exp(-j * 0.3); c = -j * 0.062; k = i * NC + j;
        at(a, y, c, p); at(a, y + GAP, c, q); heads.ball(k * 2, p, 0.024 * show); heads.ball(k * 2 + 1, q, 0.024 * show); tails.rod(k, p, q, 0.012 * show);
      }
      heads.done(); tails.done();
      /* an endosome receives them, and in time it turns into a lysosome */
      w = ramp(24, 26, t); [lyso, junk.mesh].forEach(function (m) { m.material.uniforms.uTint.value.setRGB(1 + 0.35 * w, 1 + 0.18 * w, 1 - 0.6 * w); });
      put(lyso, lx, ly, 0, show * (0.25 + 0.035 * merge)); for (i = 0; i < 9; i++) junk.ball(i, at(lx + 0.13 * Math.cos(i * 2.4 + time * 0.1) * (0.5 + i / 18), ly + 0.13 * Math.sin(i * 2.4 + time * 0.1) * (0.5 + i / 18), -0.06 + 0.05 * Math.sin(i * 5), tmp), 0.042 * show); junk.done();
      if (t >= STEPS[4].at) at(0.3, 1.0, 0, focus); else focus.copy(ours[0].position);
    }
    function mixTo(c, f) { var m = mix(COL.near, COL.far, f); c.setRGB(m[0], m[1], m[2]); }

    return { names: names.all, next: { id: 'membrane', text: 'Continue to the cell surface' }, steps: STEPS, long: LONG, objects: st.objects, fixed: [], view: { p: at(0, 0.2, 0), r: 1.72, turn: turn, tilt: tilt }, set: set, focus: focus, top: at(0, 1.72, 0), side: at(1.75, 0, 0),
      /* for the tests: heights on the stage */
      state: function () { return { bad: ours.concat(others).some(function (m) { return !isFinite(m.position.x + m.position.y + m.position.z); }), protein: ours[0].userData.h, other: others[0].position.distanceTo(lyso.position), sac: sac0, high: H, slot: up1, surface: MB + GAP, open: open, freed: freed }; } };
  };
})(typeof self !== 'undefined' ? self : this);
