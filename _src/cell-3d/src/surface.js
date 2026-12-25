/* The cell in 3D: what happens after the Golgi, as a short film at the plasma membrane. A motor carries the vesicle along a microtubule,
   the vesicle joins the membrane and lets its proteins out, and one protein stays in the membrane. Then three examples of jobs, each in a
   scene of its own: a growth factor that signals to another cell (modelled on EGF: one for each
   receptor, and the two receptors hold each other by their own arms), antibodies that hold a virus, and collagen that builds a fibre.
   These are possible jobs, not one route: every protein has its own. Outside the cell is always up.
   Everything follows from the time t alone. Simplified: sizes and speed, one motor, few molecules, and the neighbours stand close by. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, mix = S.mix, PI2 = 6.283185;
  var COL = { heads: rgb(0xf0c3a4), tails: rgb(0xa35f52), tube: [rgb(0x9fd3b0), rgb(0x6fb08c)], motor: rgb(0xe0a03c), vesicle: rgb(0xd9695a), stay: rgb(0xe8843c), receptor: [rgb(0x6f8fe0), rgb(0x4f6fc8)], signal: rgb(0xffd45a), virus: [rgb(0xc65a78), rgb(0x9c3f62)],
    heavy: rgb(0x58b3c9), light: rgb(0xbfe3ea), collagen: [rgb(0xe9d9b0), rgb(0xd9b98a), rgb(0xc99a72)], pin: rgb(0x8a6cc4) };
  var ONE = 'One possible job', CUTS = [0, 16.2, 24.2, 32.2], LONG = 40;

  root.Stories.membrane = function (mat) {
    /* the camera stands low, so that the open water is behind what happens outside, and the cell behind what happens inside */
    var turn = -0.3, tilt = 1.3, front = V(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)), st = F.stage(mat, 'membrane', front, V(4.2, 2.75, 5.6)), at = st.at, i, k, b, tmp = V(0, 0, 0), p = V(0, 0, 0), q = V(0, 0, 0), focus = V(0, 0, 0);
    function put(m, a, y, c, s, spin) { at(a, y, c, m.position); m.quaternion.copy(st.face); if (spin) m.rotateZ(spin); m.scale.setScalar(Math.max(1e-3, s)); }
    function body(build, o) { var g = new S.Builder(); build(g); return st.add(new T.Mesh(g.geometry(), st.skin(o || { wet: 0.6 }))); }

    /* ---------------------------------------------------------------- the membrane: rows of lipids that can move apart */
    var NA = 88, NC = 6, GAP = 0.13, WIDE = 3.9; st.part('surface');
    var heads = st.balls(NA * NC * 2, COL.heads, 1, 0), tails = st.rods(NA * NC, COL.tails, 0.3);
    function membrane(y0, open, x0, time, show, tint) {
      var i, j, a, d, w, y, c; for (i = 0; i < NA; i++) for (j = 0; j < NC; j++) {
        a = (i + 0.5) / NA * WIDE - WIDE / 2; d = a - x0; w = Math.exp(-j * j * 0.1) * 0.3 * open; a += (d < 0 ? -1 : 1) * w * Math.exp(-Math.abs(d) * 2.6); y = y0 + 0.018 * Math.sin(a * 3 + time * 0.5) - 0.16 * open * Math.exp(-Math.pow((Math.abs(a - x0) - 0.29) * 6, 2)) * Math.exp(-j * 0.3); c = -j * 0.075 - (i % 2) * 0.02;
        at(a, y, c, p); at(a, y + GAP, c, q); heads.ball((i * NC + j) * 2, p, 0.027 * show); heads.ball((i * NC + j) * 2 + 1, q, 0.027 * show); tails.rod(i * NC + j, p, q, 0.013 * show);
      }
      heads.done(); tails.done(); heads.mesh.material.uniforms.uTint.value.setRGB(tint[0], tint[1], tint[2]); tails.mesh.material.uniforms.uTint.value.setRGB(tint[0], tint[1], tint[2]);
    }

    /* ---------------------------------------------------------------- scene 1: the way to the surface */
    var FROM = [-1.75, -1.5], TO = [0.35, -0.52], DIR = Math.atan2(TO[1] - FROM[1], TO[0] - FROM[0]), PORT = -0.3; st.part('road');
    var road = body(function (g) { var a, l, n = 58; for (l = 0; l < n; l++) for (a = 0; a < 9; a++) { var w = a / 9 * PI2, x = l * 0.043 - 0.1 + a * 0.0045; g.ball(V(x, 0.062 * Math.cos(w), 0.062 * Math.sin(w)), 0.027, COL.tube[l % 2], 0, 6); } }, { wet: 0.4 });
    st.part('motor'); var feet = st.balls(2, COL.motor, 2, 0.15), stalk = st.rods(3, COL.motor, 0.6);
    st.part('vesicle'); var bag = st.blob(COL.vesicle, [[0, 0, 0, 1]], 0.5, 3); st.part('pins'); var pins = st.rods(8, function (i) { return i < 4 ? COL.pin : COL.signal; }, 0.5);
    st.part('stays'); var stays = body(function (g) { g.ball(V(0, 0.2, 0), 0.085, COL.stay, 0.2, 18); g.ball(V(0.05, 0.31, 0), 0.07, COL.stay, 0.2, 16); g.tube([V(0, 0.16, 0), V(0, 0, 0), V(0, -0.16, 0)], 0.03, 6, 10, COL.stay); g.ball(V(0, -0.2, 0), 0.065, mix(COL.stay, [0.4, 0.2, 0.1], 0.3), 0.2, 16); });
    st.part('protein'); var globes = [0, 1, 2].map(function () { return st.add(new T.Mesh(F.globe([rgb(0x7fd08a), rgb(0x4fb57f)]), st.skin({ wet: 0.6 }))); }); st.part('sugar');
    var tree = F.TREE.filter(function (g) { return g[4] === 99; }), sugar = st.balls(tree.length * 3, function (i) { return tree[i % tree.length][2]; }, 2, 0);
    function globe(j, a, y, c, s, spin, bare) { put(globes[j], a, y, c, s, spin); tree.forEach(function (g, k) { var x = g[0] * s, z = g[1] * s, cs = Math.cos(spin), sn = Math.sin(spin); sugar.ball(j * tree.length + k, at(a + x * cs - z * sn, y + x * sn + z * cs, c + 0.03 * s, tmp), s > 0.02 && !bare ? 0.0205 * s : 0); }); }

    /* ---------------------------------------------------------------- scene 2: a growth factor and its receptors */
    st.part('receptor'); var halves = [-1, 1].map(function (s) { return body(function (g) { var c = COL.receptor[s < 0 ? 0 : 1]; g.ball(V(0, 0.25, 0), 0.105, c, 0.2, 20); g.ball(V(s * 0.03, 0.47, 0), 0.115, c, 0.2, 20); g.ball(V(s * 0.17, 0.33, -0.02), 0.075, c, 0.2, 16); g.tube([V(0, 0.2, 0), V(0, 0.05, 0), V(0, -0.14, 0)], 0.034, 6, 10, c); g.ball(V(0, -0.24, 0), 0.115, c, 0.22, 20); }); });
    /* the arms with which two receptors hold each other; they come out when the growth factor has bound */
    var arms = [-1, 1].map(function (s) { return body(function (g) { g.tube([V(0, 0, 0), V(-s * 0.08, 0.012, 0.01), V(-s * 0.155, -0.005, 0.02)], 0.036, 6, 10, mix(COL.receptor[1], COL.signal, 0.55)); g.ball(V(-s * 0.155, -0.005, 0.02), 0.045, mix(COL.receptor[1], COL.signal, 0.55), 0.1, 12); }); });
    st.part('signal'); var sparks = st.balls(22, COL.signal, 2, 0);

    /* ---------------------------------------------------------------- scene 3: a virus and antibodies */
    st.part('virus'); var virus = body(function (g) { g.ball(V(0, 0, 0), 0.32, COL.virus[1], 0.02, 30); for (var i = 0; i < 92; i++) { var h = 1 - 2 * (i + 0.5) / 92, a = i * 2.399963, r = Math.sqrt(1 - h * h); g.ball(V(r * Math.cos(a) * 0.335, h * 0.335, r * Math.sin(a) * 0.335), 0.055, COL.virus[i % 3 ? 0 : 1], 0.15, 9); } });
    st.part('antibody'); var ANTI = [0.35, 1.45, 2.5, 3.55, 4.6, 5.65], bodies = ANTI.map(function () { return body(function (g) {
      /* the tips of both arms stand at the origin, the stem points away */
      [-1, 1].forEach(function (s) { g.ball(V(s * 0.135, 0.04, 0), 0.052, COL.light, 0.15, 12); g.ball(V(s * 0.095, 0.035, 0.05), 0.05, COL.heavy, 0.15, 12); g.ball(V(s * 0.09, 0.13, 0), 0.052, COL.light, 0.15, 12); g.ball(V(s * 0.055, 0.125, 0.045), 0.05, COL.heavy, 0.15, 12); g.tube([V(s * 0.06, 0.15, 0.02), V(s * 0.03, 0.2, 0.02), V(s * 0.03, 0.25, 0.01)], 0.015, 6, 7, COL.heavy); g.ball(V(s * 0.038, 0.29, 0.01), 0.05, COL.heavy, 0.15, 12); g.ball(V(s * 0.04, 0.38, 0.01), 0.053, COL.heavy, 0.15, 12); });
    }); });

    /* ---------------------------------------------------------------- scene 4: collagen */
    var NF = 9, NS = 34; st.part('collagen'); var ropes = st.rods(NF * 3 * (NS - 1), function (i) { return COL.collagen[Math.floor(i / (NS - 1)) % 3]; }, 0.6), last = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];

    var STEPS = [
      { at: 0, still: 3.4, text: 'A motor protein pulls the vesicle along a microtubule.', lit: { surface: 0.35, sugar: 0.6 }, more: {
        text: ['Carriers from the Golgi travel along microtubules, pulled by motor proteins such as kinesins. KIF5B is an important one in human cells. Many are not small round vesicles, as drawn here, but larger, tube-like pieces of membrane.'], from: ['hirschberg', 'fourriere', 'serra'] } },
      { at: 5.6, still: 9.2, text: 'It joins the membrane and lets the proteins out.', lit: { road: 0.15, motor: 0.15 }, more: {
        text: ['Proteins called SNAREs, drawn as small pins, drive the two membranes to become one.', 'Some proteins are sent out as fast as they are made. Others are stored until a signal comes: insulin, for example, is released when glucose rises. One cell can do both.'], from: ['weber', 'jahn', 'kelly', 'kuliawat'] } },
      { at: 12, still: 14.2, text: 'Some proteins stay in the membrane and work there.', lit: { road: 0.1, motor: 0.1, protein: 0.3, sugar: 0.2, surface: 0.6 }, more: {
        text: ['What sits in the membrane of the carrier becomes part of the membrane of the cell. The receptor that takes up LDL reaches the surface in this way.', 'Not every protein goes to the surface. Many enzymes for the lysosome get a label, mannose 6-phosphate, that leads them there. Many other proteins stay inside the cell.'], from: ['schmoranzer', 'staudt', 'uhlen'] } },
      { at: 16.2, still: 22.8, tag: ONE, text: 'Others carry a message: a growth factor finds its receptor.', lit: { surface: 0.6 }, more: {
        text: ['This scene follows the growth factor EGF, a small protein that is cut out of a much larger one in the membrane. When it binds, the receptor on another cell changes shape and puts out an arm. Two receptors then hold each other by these arms, and the signal goes on inside the cell.', 'Other receptors work in other ways. The insulin receptor, for example, is a pair even before insulin comes.'], from: ['bell', 'lemmon', 'li'] } },
      { at: 24.2, still: 30.2, tag: ONE, text: 'Others defend: antibodies hold on to a virus.', lit: { surface: 0.35 }, more: {
        text: ['Antibodies can keep a virus from attaching to a cell, stop it from getting in, or clump many virus particles together.', 'An antibody has two arms. On some viruses both arms can hold the same particle, as drawn here. On HIV it is probably only one in most cases.'], from: ['reading', 'smith', 'galimidi'] } },
      { at: 32.2, still: 38, tag: ONE, text: 'Others give support: collagen builds fibres between the cells.', lit: { surface: 0.35 }, more: {
        text: ['One collagen molecule is three chains wound around each other: a triple helix. Outside the cell, many of these molecules line up and form long fibrils.'], from: ['shoulders', 'kadler'] } }
    ];
    var names = F.names(st.up, ['Kinesin', 'SNAREs', 'LDL receptor', 'EGF', 'EGF receptor']);
    var info = {}, turnV = new T.Quaternion(), axis = V(0, 0, 1);
    function set(t, time) {
      var scene = 0, stay = ramp(0, 0.8, t) * (1 - ramp(LONG - 0.8, LONG, t)), show, on, a, y, c, d, w, j, s, r, ang; for (k = 1; k < 4; k++) if (t >= CUTS[k]) scene = k;
      show = stay * (scene ? ramp(CUTS[scene], CUTS[scene] + 0.7, t) : 1) * (scene < 3 ? 1 - ramp(CUTS[scene + 1] - 0.6, CUTS[scene + 1], t) : 1);
      var y0 = scene ? -0.62 : 0, tint = [[1, 1, 1], [0.72, 0.9, 1.25], [0.85, 1, 1.05], [1, 1, 1]][scene], open = scene ? 0 : ramp(7.2, 8.4, t) * (1 - ramp(10.2, 11.8, t)); on = [0, 1, 2, 3].map(function (n) { return n === scene ? show : 0; });
      membrane(y0, open, PORT, time, stay * (scene ? ramp(CUTS[scene], CUTS[scene] + 0.7, t) : 1) * (scene < 3 ? 1 - ramp(CUTS[scene + 1] - 0.6, CUTS[scene + 1], t) : 1), tint);

      /* 1 */
      var ride = ramp(0.4, 5.4, t) * 0.6 + 0.4 * Math.max(0, Math.min(1, (t - 0.4) / 5)), lift = ramp(5.6, 7.2, t), melt = ramp(8.0, 9.8, t), walk = 0.25 + ride * 1.28, fx = FROM[0] + Math.cos(DIR) * walk, fy = FROM[1] + Math.sin(DIR) * walk, nx = -Math.sin(DIR), ny = Math.cos(DIR);
      put(road, FROM[0], FROM[1], -0.12, on[0], DIR);
      var step = ride * 15, foot = [Math.floor((step + 1) / 2) * 2 - 1, Math.floor(step / 2) * 2], part = step % 1, up = Math.sin(part * Math.PI) * 0.05, who = Math.floor(step) % 2, vx = fx + nx * 0.52, vy = fy + ny * 0.52; vx += (PORT - vx) * lift; vy += (-0.31 - vy) * lift;
      for (j = 0; j < 2; j++) { d = ((j ? 1 : -1) * (who ? 1 - 2 * part : 2 * part - 1)) * 0.055; a = fx + Math.cos(DIR) * d + nx * (0.095 + (j === who ? 0 : up)); y = fy + Math.sin(DIR) * d + ny * (0.095 + (j === who ? 0 : up)); at(a, y, -0.1, j ? q : p); feet.ball(j, j ? q : p, 0.05 * on[0]); }
      at(fx + nx * 0.17, fy + ny * 0.17, -0.1, tmp); stalk.rod(0, p, tmp, 0.016 * on[0]); stalk.rod(1, q, tmp, 0.016 * on[0]); at(fx + nx * 0.27, fy + ny * 0.27, -0.09, p); stalk.rod(2, tmp, p, 0.02 * on[0]); feet.done(); stalk.done();
      put(bag, vx, vy, 0.08, on[0] * 0.27 * (1 - melt));
      for (j = 0; j < 4; j++) { s = j < 2 ? -1 : 1; w = on[0] * ramp(5.8, 6.8, t) * (1 - ramp(8.6, 9.6, t)); a = PORT + s * (0.13 + 0.05 * (j % 2) + 0.1 * open); at(a, -0.13, 0.05, p); at(a - s * 0.03, 0.02, 0.05, q); pins.rod(j, p, q, 0.012 * w); at(a + s * 0.02, -0.13, 0.05, p); at(a + s * 0.01, 0.02, 0.05, q); pins.rod(j + 4, p, q, 0.012 * w); } pins.done();
      /* the one that stays: it sits in the vesicle's own skin, looking inwards, and so it looks outwards once the skin has joined */
      var hx = vx - 0.265 * Math.cos(0.5), hy = vy + 0.265 * Math.sin(0.5), into = ramp(8.0, 10.6, t); a = hx + (-0.95 - hx) * into; y = hy + (GAP / 2 - hy) * into; put(stays, a, y, 0.07, on[0] * (0.62 + 0.55 * into), (-Math.PI / 2 - 0.5) * (1 - into) + 0.05 * Math.sin(time));
      if (scene === 0) for (j = 0; j < 3; j++) {
        w = ramp(8.1 + j * 0.45, 11.2 + j * 0.45, t); a = vx + [-0.10, 0.03, 0.0][j] + 0.012 * Math.sin(time + j * 2); y = vy + [0.05, -0.11, 0.12][j]; a += ([PORT - 0.05, PORT + 0.45, PORT + 1.05][j] - a) * w * w; y += ([0.95, 0.62, 0.85][j] + 0.03 * Math.sin(time * 0.8 + j) - y) * w; globe(j, a, y, 0.12, on[0] * (0.85 + 0.35 * w), 0.4 * Math.sin(time * 0.4 + j * 2) * w);
      }

      /* 2 */
      var come = [ramp(16.5, 18.6, t), ramp(16.9, 19.0, t)], reach = ramp(18.9, 19.7, t), grip = ramp(19.6, 20.9, t);
      halves.forEach(function (m, n) {
        s = n ? 1 : -1; a = s * (0.56 - 0.375 * grip) + 0.02 * Math.sin(time * 0.7 + n * 2) * (1 - grip); ang = -s * 0.24 * (1 - reach); put(m, a, y0 + GAP / 2, 0.06, on[1] * 1.15, ang);
        w = 0.33 * 1.15; put(arms[n], a - Math.sin(ang) * w - s * 0.09, y0 + GAP / 2 + Math.cos(ang) * w, 0.1, on[1] * 1.15 * reach);
        if (scene === 1) { var ga = a + s * 0.33, gy = y0 + GAP / 2 + 0.55, c1 = come[n]; globe(n, s * 1.35 + (ga - s * 1.35) * c1, 1.2 + (gy - 1.2) * c1 + 0.02 * Math.sin(time * 1.2 + n) * (1 - c1), 0.1, on[1] * 0.95, n ? 0.5 + 0.2 * (1 - c1) : 2.64 - 0.3 * (1 - c1), true); }
      });
      if (scene === 1) globe(2, 0.1 + 0.03 * Math.sin(time), 1.15 + 0.03 * Math.sin(time * 0.8), -0.2, on[1] * 0.95, 1.2, true);
      if (scene > 1) for (j = 0; j < 3; j++) globe(j, 0, 0, 0, 0, 0);
      for (j = 0; j < 22; j++) { d = ((t - 20.8) * 0.42 - j / 22) ; w = d > 0 ? d % 1 : 0; ang = -Math.PI / 2 + (((j * 7) % 22) / 21 - 0.5) * 2.5; r = 0.1 + 0.85 * w; sparks.ball(j, at(Math.cos(ang) * r * 1.35, y0 - 0.22 + Math.sin(ang) * r * 0.62, 0.1, tmp), d > 0 ? 0.03 * on[1] * ramp(0, 0.12, w) * (1 - ramp(0.7, 1, w)) : 0); } sparks.done();

      /* 3: the virus comes down to the cell, is held, and gets no further */
      var fall = ramp(24.4, 26.8, t), away = ramp(29.0, 32, t), vX = -0.75 + 0.75 * fall + 0.12 * away, vY = 1.4 - 1.02 * fall + 0.35 * away + 0.02 * Math.sin(time); put(virus, vX, vY, 0, on[2], 0.25 * Math.sin(time * 0.3)); info.virus = vY - 0.39; info.held = 0;
      bodies.forEach(function (m, n) { w = ramp(25.2 + n * 0.38, 27.2 + n * 0.38, t); info.held += w > 0.99 ? 1 : 0; ang = ANTI[n]; r = 0.375 + 1.3 * (1 - w); c = [0.16, 0.12, 0.2, 0.14, 0.2, 0.12][n]; put(m, vX + Math.cos(ang) * r, vY + Math.sin(ang) * r, c * (1 - 0.2 * w) + 0.05, on[2] * ramp(0, 0.2, w) * 1.05); turnV.setFromAxisAngle(axis, ang - Math.PI / 2 + (1 - w) * (n % 2 ? 1.6 : -1.6) + 0.05 * Math.sin(time * 1.1 + n)); m.quaternion.multiply(turnV); });

      /* 4: ropes of three chains come together, each a little further along than the next */
      for (j = 0; j < NF; j++) {
        w = ramp(32.8 + j * 0.32, 35.2 + j * 0.32, t); ang = j ? (j - 1) / (NF - 1) * PI2 : 0; r = j ? 0.115 : 0; var tiltA = ((j * 5) % 9 - 4) * 0.11 * (1 - w), cx = (((j * 4) % 9) - 4) * 0.24 * (1 - w) + ((j % 3) - 1) * 0.16 * w, cy = 0.35 + (0.28 + (((j * 7) % 9) - 4) * 0.12) * (1 - w) + Math.sin(ang) * r * w, cz = Math.cos(ang) * r * w + (((j * 2) % 9) - 4) * 0.05 * (1 - w); info.spread = j ? Math.max(info.spread, Math.abs(cy - 0.35)) : 0;
        for (k = 0; k < NS; k++) for (s = 0; s < 3; s++) {
          d = (k / (NS - 1) - 0.5) * 2.5; a = k * 0.62 + s * PI2 / 3 + j; y = 0.03 * Math.sin(d * 3 + time * 0.6 + j) * (1 - w) + Math.cos(a) * 0.03; at(cx + d * Math.cos(tiltA) - y * Math.sin(tiltA), cy + d * Math.sin(tiltA) + y * Math.cos(tiltA), cz + 0.1 + Math.sin(a) * 0.03, tmp);
          if (k) ropes.rod((j * 3 + s) * (NS - 1) + k - 1, last[s], tmp, 0.021 * on[3]); last[s].copy(tmp);
        }
      } ropes.done(); sugar.done();

      names.set(0, at(fx + nx * 0.12 + 0.3, fy + ny * 0.12 - 0.02, 0, tmp), 0, scene === 0 && t > 0.8 && t < 6.2); names.set(1, at(PORT + 0.5, -0.12, 0, tmp), 0, scene === 0 && t > 6.3 && t < 8.7); names.set(2, stays.position, -0.42, scene === 0 && t > 11.6 && t < 15.7);
      w = scene === 1 && t > 16.9 && t < 23.7; names.set(3, globes[1].position, 0.2, w); names.set(4, halves[0].position, -0.5, w);
      info.scene = scene; info.inside = globes[0].position.clone().sub(st.mid).dot(st.up); info.open = open; info.grip = grip; info.stays = stays.position.clone().sub(st.mid).dot(st.up);
      if (scene === 0) { if (t < STEPS[1].at) at(vx, vy, 0, focus); else if (t < STEPS[2].at) at(PORT, 0.2, 0, focus); else focus.copy(stays.position); } else at(0, [0, 0.1, 0.2, 0.35][scene], 0, focus);
    }
    return { names: names.all, steps: STEPS, long: LONG, objects: st.objects, fixed: [], view: { p: at(0, -0.02, 0), r: 1.62, turn: turn, tilt: tilt }, set: set, focus: focus, top: at(0, 1.45, 0), side: at(1.72, 0, 0),
      state: function () { return { scene: info.scene, inside: info.inside, stays: info.stays, open: info.open, grip: info.grip, virus: info.virus, held: info.held, spread: info.spread, bad: st.objects.some(function (m) { return !isFinite(m.position.x + m.position.y + m.position.z); }) }; } };
  };
})(typeof self !== 'undefined' ? self : this);
