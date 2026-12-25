/* The cell in 3D: what the nucleus does, as a short film in the opening of the nucleus. A gene opens, RNA polymerase copies it,
   the introns are cut out, and the messenger RNA leaves through a pore.
   Everything is worked out from the time t alone, so the film can be stopped, repeated and entered at any step.
   Simplified: the sizes, the speed, the few nucleosomes and the short gene. The first intron is cut out while the RNA is still being made,
   as is common in human cells, and the second just after. The export proteins sit near the cap, which goes first. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, A = root.Anatomy, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, PI2 = 6.283185;
  var COL = { back: [rgb(0xe9eef7), rgb(0xaec3ea)], base: [0xe0a24f, 0x5fae8c, 0xc9637f, 0x6f8fd6].map(rgb), histone: [rgb(0xd48a6a), rgb(0xe0b06d)], pol: rgb(0x58b3a4), exon: rgb(0xf2b13c), intron: rgb(0x8d97ad),
    tail: rgb(0xf7dfa0), cap: rgb(0xe8574a), splice: rgb(0xb98ae0), guide: rgb(0x7fc46a), pore: rgb(0xb9bfe6) };

  var STEPS = [
    { at: 0, still: 3.3, text: 'A gene opens up.', lit: { chromatin: 0.6 }, more: {
      text: ['DNA is wound around histone proteins, like thread on spools. Each chromosome keeps mostly to a region of its own; here every one has its own colour.', 'To open a gene, the cell can change the histones, move them or take them off. Enzymes such as SWI/SNF do this with energy from ATP, mostly at the start of a gene. Further in, the DNA often comes loose only for a moment and wraps around them again.', 'Look around, too: a mesh of filaments, the lamina, lies under the membrane, with dense chromatin along the edge. The yellow speckles are rich in splicing factors. In the big round nucleolus, ribosomes are put together.'], from: ['luger', 'cremer', 'liworkman', 'he', 'sahu', 'bai', 'filipovski', 'turgay', 'penagos', 'spector', 'king'] } },
    { at: 3.7, still: 7.4, text: 'RNA polymerase II copies the gene into RNA.', lit: { histone: 0.3 }, more: {
      text: ['The polymerase opens a short stretch of the double helix and builds the RNA inside itself.', 'The red ball is the cap. The capping enzyme starts on it when the RNA is only about 22 links long. The cap is needed for splicing, for export and for making protein.'], from: ['bernecky', 'garg', 'ghosh'] } },
    { at: 8.0, still: 9.3, text: 'Introns are cut out, often while the RNA is still being made.', lit: { dna: 0.5, histone: 0.1 }, more: {
      text: ['The spliceosome, a machine of RNA and protein, cuts out each intron as a loop with a tail and joins the pieces on both sides. At the end, poly(A) polymerase adds a pale tail that makes the RNA more stable.', 'The pieces can be joined in different ways. This happens in more than nine out of ten human genes, so one gene can give several RNAs, and sometimes several proteins.'], from: ['galej', 'fica', 'tilgner', 'darnell', 'schonemann', 'liutail', 'wang', 'tress'] } },
    { at: 15.4, still: 18.3, text: 'The messenger RNA leaves through a pore.', lit: { dna: 0.2, histone: 0.1, pore: 1, nucleus: 0.3 }, more: {
      text: ['Export proteins such as NXF1 load onto the RNA and take it through the pore. On the other side, DDX19 takes them off again, so that the RNA cannot slide back.', 'The end with the cap probably goes first: this has been seen in an insect, and in human cells the evidence points the same way.', 'The pore is a ring of about a thousand proteins with eightfold symmetry, a basket on the inside and filaments on the outside. Most RNAs get out only when they are finished, but there are exceptions. A real messenger RNA is also packed in proteins on its way.'], from: ['xie', 'cheng', 'mehlin', 'petrovic', 'ashkenazy', 'demagistris', 'rekosh'] } }
  ], LONG = 22.5;

  function make(mat) {
    var front = A.LOOK, st = F.stage(mat, 'nucleus', front, A.NUCLEUS.clone().addScaledVector(front, 1.55)), right = st.right, up = st.up, mid = st.mid, at = st.at, rods = st.rods, balls = st.balls, blob = st.blob, objects = st.objects;

    /* ---------------------------------------------------------------- the pore, cut in half by the opening. It is always there. */
    var P = null; [[V(0, 1, 1), V(1, 0, 0)], [V(1, 0, 1), V(0, 1, 0)], [V(1, 1, 0), V(0, 0, 1)]].forEach(function (e) {
      var d = e[0].normalize(), w = d.clone().applyQuaternion(A.TURN); if (!P || w.dot(up) < P.out.dot(up)) P = { d: d, out: w, face: e[1].applyQuaternion(A.TURN) };
    });
    P.at = A.nucAt(P.d, (1 + A.INNER) / 2).addScaledVector(P.face, 0.035);
    var fixed = [], pb = new S.Builder(), along = P.out.clone().cross(P.face).normalize(), H = 3.5 * (1 - A.INNER) / 2 + 0.03;
    [[-H, 0.2, 0.05], [H, 0.2, 0.05]].forEach(function (r) {
      pb.grid(40, 9, function (u, v) {
        var a = u * PI2, w = v * PI2, q = r[1] + Math.cos(w) * r[2] * (1 + 0.25 * Math.cos(a * 8)); return P.at.clone().addScaledVector(P.out, r[0] + Math.sin(w) * r[2]).addScaledVector(along, Math.cos(a) * q).addScaledVector(P.face, Math.sin(a) * q);
      }, COL.pore, true);
    });
    pb.grid(2, 2, function (u, v) { return P.at.clone().addScaledVector(P.face, -0.03).addScaledVector(along, (u - 0.5) * 0.36).addScaledVector(P.out, (v - 0.5) * H * 2.05); }, rgb(0x1b1c40));
    /* its basket towards the inside, and its filaments towards the cytosol */
    (function () { var i, a, w, q = function (o, r, a) { return P.at.clone().addScaledVector(P.out, o).addScaledVector(along, Math.cos(a) * r).addScaledVector(P.face, Math.sin(a) * r); }, tip = [];
      for (i = 0; i < 8; i++) { a = (i + 0.5) / 8 * PI2; pb.tube([q(-H, 0.2, a), q(-H - 0.16, 0.17, a), q(-H - 0.34, 0.10, a)], 0.014, 8, 6, rgb(0xd2d6f2)); tip.push(q(-H - 0.34, 0.10, a)); pb.tube([q(H, 0.21, a), q(H + 0.12, 0.26, a + 0.12), q(H + 0.23, 0.25, a + 0.3)], 0.013, 8, 6, rgb(0xd2d6f2)); }
      for (i = 0; i < 8; i++) pb.tube([tip[i], tip[i].clone().lerp(tip[(i + 1) % 8], 0.5), tip[(i + 1) % 8]], 0.014, 3, 6, rgb(0xd2d6f2)); })();
    fixed.push(new T.Mesh(pb.geometry(), mat('pore', { bump: 0, wet: 0.5 }))); fixed[0].userData.id = 'pore'; fixed[0].frustumCulled = false;

    /* ---------------------------------------------------------------- DNA: 6 nucleosomes, the two in the middle let go */
    var NN = 6, WR = 0.17, WL = 1.62 * PI2 * WR, LINK = 0.44, LT = NN * (WL + LINK) + LINK, ND = 430, du = LT / (ND - 1), HR = 0.058, k; st.part('dna');
    var strand = [rods(ND - 1, COL.back[0]), rods(ND - 1, COL.back[1])], NB = Math.floor(ND / 2), rung = rods(NB * 2, function (i) { var b = Math.floor(S.Random(Math.floor(i / 2) + 5)() * 4); return COL.base[i % 2 ? b ^ 1 : b]; }, 0.3);
    st.part('histone'); var core = balls(NN * 8, function (i) { return COL.histone[Math.floor(i / 2) % 2]; }, 1, 0.18);
    var axis = [], s0 = [], s1 = [], bow = []; for (k = 0; k < ND; k++) { axis.push(V(0, 0, 0)); s0.push(V(0, 0, 0)); s1.push(V(0, 0, 0)); bow.push(0); }
    function fibre(x, off, ph, time, out) {                             // a point at x along the gene, off away from its middle line
      var l = Math.abs(x), a = x, c = 0, e = l - 1.35, g; if (e > 0) { g = Math.min(e / 0.9, Math.PI / 2); a = (x < 0 ? -1 : 1) * (1.35 + 0.9 * Math.sin(g)); c = -0.9 * (1 - Math.cos(g)) - Math.max(0, e - 0.9 * Math.PI / 2); }
      return at(a, 0.38 + 0.07 * Math.sin(x * 1.6 + time * 0.4) + Math.cos(ph) * off, c + 0.06 * Math.sin(x * 1.2 + time * 0.3) + Math.sin(ph) * off, out);
    }
    var tan = V(0, 0, 0), nor = V(0, 0, 0), bin = V(0, 0, 0), tmp = V(0, 0, 0), xs = new Float32Array(ND), hub = [];
    for (k = 0; k < NN; k++) hub.push({ x: 0, ph: 0, p: V(0, 0, 0) });
    function dna(t, time, size, polX, polOn) {
      var x = 0, ph = 0, i, n, u, W, loose, f, half, gone = [], c, off, r, q;
      for (n = 0; n < NN; n++) gone.push(n === 2 || n === 3 ? ramp(0.5 + (n - 2) * 0.7, 2.6 + (n - 2) * 0.7, t) * (1 - ramp(17.2 + (n - 2) * 0.6, 20 + (n - 2) * 0.6, t)) : 0);
      for (i = 0; i < ND; i++) {
        u = i * du; n = Math.floor((u - LINK) / (WL + LINK)); W = 0;
        if (n >= 0 && n < NN) { f = u - LINK - n * (WL + LINK); W = f < WL ? ramp(0, 0.12, f) * (1 - ramp(WL - 0.12, WL, f)) * (1 - gone[n]) : 0; if (Math.abs(f - WL / 2) <= du / 2 + 1e-6) hub[n].x = x; }
        xs[i] = x; bow[i] = W; axis[i].x = ph; x += du * (1 - 0.88 * W); ph += W * du / WR;
      }
      half = (xs[Math.floor(ND / 2) - 1] + xs[Math.floor(ND / 2)]) / 2; for (i = 0; i < ND; i++) xs[i] -= half;
      for (i = 0; i < ND; i++) fibre(xs[i], WR * bow[i], axis[i].x, time, axis[i]);
      nor.copy(up);
      for (i = 0; i < ND; i++) {
        tan.subVectors(axis[Math.min(ND - 1, i + 1)], axis[Math.max(0, i - 1)]).normalize(); nor.addScaledVector(tan, -nor.dot(tan)).normalize(); bin.crossVectors(tan, nor);
        c = i * du / 0.45 * PI2; q = xs[i] - polX; off = HR * (1 + 1.5 * polOn * Math.exp(-q * q * 40));
        s0[i].copy(axis[i]).addScaledVector(nor, Math.cos(c) * off).addScaledVector(bin, Math.sin(c) * off); s1[i].copy(axis[i]).addScaledVector(nor, Math.cos(c + 2.5) * off).addScaledVector(bin, Math.sin(c + 2.5) * off);
        if (i) { strand[0].rod(i - 1, s0[i - 1], s0[i], 0.021 * size); strand[1].rod(i - 1, s1[i - 1], s1[i], 0.021 * size); }
        if (i % 2 === 0 && i / 2 < NB) { r = 0.012 * size; f = polOn * Math.exp(-q * q * 60); tmp.lerpVectors(s0[i], s1[i], 0.5 - 0.27 * f); rung.rod(i, s0[i], tmp, r); tmp.lerpVectors(s0[i], s1[i], 0.5 + 0.27 * f); rung.rod(i + 1, tmp, s1[i], r); }
      }
      for (n = 0; n < NN; n++) fibre(hub[n].x - half, 0, 0, time, hub[n].p);
      for (n = 0; n < NN; n++) for (i = 0; i < 8; i++) {                   // eight histones make one core; a core that is let go floats up and waits
        c = i / 4 * PI2 + (i > 3 ? 0.4 : 0); fibre(hub[n].x - half + (i > 3 ? 0.055 : -0.055), 0.075, c, time, tmp); r = gone[n];
        if (r) tmp.addScaledVector(up, 0.62 * r + 0.03 * Math.sin(time + n)).addScaledVector(right, (n === 2 ? -0.35 : 0.35) * r).addScaledVector(front, -0.35 * r);
        core.ball(n * 8 + i, tmp, 0.078 * size);
      }
      strand[0].done(); strand[1].done(); rung.done(); core.done();
    }

    /* ---------------------------------------------------------------- the polymerase */
    st.part('pol'); var pol = blob(COL.pol, [[-0.1, 0.12, -0.05, 0.2], [0.13, 0.1, -0.04, 0.19], [0.02, -0.13, -0.05, 0.21], [-0.17, -0.06, -0.08, 0.14], [0.19, -0.07, -0.06, 0.13]], 0.52, 3), polAt = V(0, 0, 0);

    /* ---------------------------------------------------------------- RNA: links from the first to the last. kind 0 exon, 1 and 2 introns, 3 tail */
    var kind = [], DS = 0.047; st.part('rna'); [[15, 0], [18, 1], [13, 0], [18, 2], [15, 0], [13, 3]].forEach(function (e) { for (var i = 0; i < e[0]; i++) kind.push(e[1]); });
    var NRNA = kind.length, MADE = NRNA - 13, first = [0, kind.indexOf(1), kind.indexOf(2)], rna = rods(NRNA + 2, function (i) { return i >= NRNA ? COL.exon : [COL.exon, COL.intron, COL.intron, COL.tail][kind[i]]; }, 0.7);
    var node = kind.map(function () { return V(0, 0, 0); }), far = new Float32Array(NRNA), cap = balls(1, COL.cap, 2, 0.05), guide = balls(3, COL.guide, 2, 0.25), knife = [1, 2].map(function (n) { return blob(COL.splice, [[-0.07, 0.02, 0, 0.13], [0.08, 0.03, 0.02, 0.12], [0, -0.08, 0, 0.12]], 0.5, 20 + n); });
    /* the way out: over the stage, through the pore, and off into the cytosol */
    function stage(p) { var q = p.clone().sub(mid); return [q.dot(right), q.dot(up), q.dot(front)]; }
    function off(o, f, s) { return P.at.clone().addScaledVector(P.out, o).addScaledVector(P.face, f).addScaledVector(right, s); }
    var way = new T.CatmullRomCurve3([at(-0.5, -0.75, 0.45), off(-1.15, 0.6, -0.15), off(-0.5, 0.1, 0), off(-0.2, 0.0, 0), off(0.2, 0.0, 0), off(0.5, 0.14, -0.06), off(0.75, 0.42, -0.45), off(0.7, 0.62, -1.15), off(0.55, 0.75, -2.0), off(0.5, 0.85, -3.2)], false, 'centripetal'), WAY = way.getLength(), start = way.getPointAt(0), gate = 0;
    way.arcLengthDivisions = 400; (function () { var i, d, m = 9; for (i = 0; i <= 200; i++) { d = way.getPointAt(i / 200).distanceTo(P.at); if (d < m) { m = d; gate = i / 200 * WAY; } } })();
    var E = V(0, 0, 0), lead = V(0, 0, 0);
    function hang(l, time, out) {                                      // the loose coil that hangs from the end E, l away from it
      var g = Math.min(1, l * 3.5), a = l * 6.2; out.copy(E).addScaledVector(right, -0.31 * l + 0.05 * g * Math.sin(2.3 * l + time * 0.6)).addScaledVector(up, -0.13 * l + g * (0.135 * Math.cos(a) - 0.10 + 0.07 * Math.sin(1.7 * l + time * 0.5))).addScaledVector(front, 0.05 * l + g * 0.135 * Math.sin(a)); return out;
    }
    var qv = V(0, 0, 0);
    function message(t, time, size) {
      var made = ramp(4.5, 10.9, t) * 0.35 + 0.65 * Math.max(0, Math.min(1, (t - 4.5) / 6.4)), count = made * MADE, tail = ramp(13.6, 14.9, t) * 13, cut = [0, ramp(8.5, 9.8, t), ramp(12.0, 13.2, t)], i, L = 0, n, l, r, f, h, s, w, z, g;
      h = 6.3 * Math.pow(Math.max(0, Math.min(1, (t - 15.3) / 5.6)), 1.25); size *= 1 - ramp(20.9, 21.8, t);
      g = ramp(10.7, 11.9, t); tmp.copy(polAt).addScaledVector(up, -0.2).addScaledVector(front, 0.12); at(0.62, -0.42, 0.45, qv); E.lerpVectors(tmp, qv, g);
      for (i = NRNA - 1; i >= 0; i--) { far[i] = L; n = kind[i]; if (n === 3) L += DS * Math.max(0, Math.min(1, tail - (i - MADE))); else L += DS * Math.max(0, Math.min(1, count - i)) * (n ? 1 - cut[n] : 1); }
      hang(L, time, lead);
      for (i = 0; i < NRNA; i++) {
        l = far[i] + h; n = kind[i];
        if (l <= L || !h) hang(l, time, node[i]);
        else { s = Math.min(l - L, WAY); way.getPointAt(s / WAY, node[i]); f = Math.exp(-s * 3); w = 1 - Math.exp(-Math.pow((s - gate) / 0.55, 2)); node[i].addScaledVector(lead, f).addScaledVector(start, -f).addScaledVector(up, w * 0.09 * Math.cos(l * 6.2) * (1 - f)).addScaledVector(front, w * 0.09 * Math.sin(l * 6.2) * (1 - f)); }
        if (n === 1 || n === 2) {                                         // an intron bends into a loop, is cut out, floats away and is taken apart
          z = n === 1 ? ramp(9.9, 12.4, t) : ramp(13.3, 15.6, t); r = 0.135 * cut[n]; w = n === 1 ? -1 : 1; k = i - first[n]; f = Math.min(1, k / 13) * PI2; k = Math.max(0, k - 13) * 0.042 * z;      // the last links are the tail of the loop
          node[i].addScaledVector(right, Math.sin(f) * r + w * (0.55 * z + k * 0.8)).addScaledVector(up, -(1 - Math.cos(f)) * r - 0.35 * z + k * 0.7).addScaledVector(front, 0.35 * z);
        }
      }
      for (i = 0; i < NRNA - 1; i++) {
        n = kind[i]; r = (n === 3 ? i - MADE < tail - 1 : i < count - 1) || (i < MADE && t > 11) ? 0.036 : 0; if (i === MADE - 1 && tail < 1) r = 0;
        if (n === 1 || n === 2) r *= 1 - (n === 1 ? ramp(11.6, 12.7, t) : ramp(14.9, 16.0, t)) ; f = kind[i + 1]; if (n !== f && n !== 3 && f !== 3 && cut[n || f] > 0.995) r = 0;
        rna.rod(i, node[i], node[i + 1], r * size);
      }
      [1, 2].forEach(function (n) { rna.rod(NRNA + n - 1, node[first[n] - 1], node[first[n] + 18], cut[n] > 0.9 ? 0.036 * size : 0); });
      rna.rod(NRNA - 1, node[0], node[0], 0); rna.done();
      cap.ball(0, node[0], 0.07 * size * ramp(5.2, 5.8, t)); cap.done();
      [2, 8, 40].forEach(function (i, k) { f = ramp(14.7, 15.5, t); tmp.copy(node[i]).addScaledVector(up, 0.055).addScaledVector(front, 0.03 + 0.4 * (1 - f)); l = far[i] + h - L - gate; guide.ball(k, tmp, 0.075 * size * f * (1 - ramp(0.45, 1.0, l))); }); guide.done();
      knife.forEach(function (m, k) { var b = k ? ramp(11.5, 12.0, t) * (1 - ramp(13.3, 13.9, t)) : ramp(8.0, 8.5, t) * (1 - ramp(9.9, 10.5, t)); m.position.copy(node[first[k + 1] - 1]).addScaledVector(up, 0.02 + 0.3 * (1 - b)); m.quaternion.copy(face); m.scale.setScalar(Math.max(1e-3, b * 0.95)); });
      return h;
    }
    var face = st.face, spin = new T.Quaternion(), Z = V(0, 0, 1);

    /* ---------------------------------------------------------------- the other enzymes, and the names that follow them all */
    st.part('enzyme');
    var remodeller = st.blob(rgb(0xe07a4a), [[-0.12, 0.1, 0, 0.14], [0.11, 0.12, 0, 0.13], [0.17, -0.05, 0.02, 0.11], [-0.18, -0.06, 0.02, 0.11]], 0.7, 41), capper = st.blob(rgb(0x4aa8e0), [[-0.05, 0.03, 0, 0.085], [0.06, 0, 0, 0.08]], 0.7, 42), tailer = st.blob(rgb(0xe0c04a), [[-0.07, 0.03, 0, 0.1], [0.07, 0.04, 0, 0.09], [0, -0.07, 0, 0.09]], 0.7, 43), stripper = st.blob(rgb(0xe0604a), [[-0.06, 0, 0, 0.09], [0.07, 0.02, 0, 0.085]], 0.7, 44), hand = V(0, 0, 0);
    var names = ['SWI/SNF', 'RNA polymerase II', 'Capping enzyme', 'Spliceosome', 'Poly(A) polymerase', 'NXF1', 'DDX19'].map(function (n) { return { text: n, p: V(0, 0, 0), on: false }; });
    function name(i, from, drop, on) { names[i].p.copy(from).addScaledVector(up, drop); names[i].on = on; }
    function enzymes(t) {
      function show(m, s) { m.quaternion.copy(face); m.scale.setScalar(Math.max(1e-3, s)); }
      var w = ramp(0.3, 0.9, t) * (1 - ramp(3.0, 3.7, t)); hand.lerpVectors(hub[2].p, hub[3].p, ramp(1.3, 2.0, t)); remodeller.position.copy(hand).addScaledVector(up, 0.03 + 0.35 * (1 - w)).addScaledVector(front, 0.08); show(remodeller, w * 0.95); name(0, remodeller.position, 0.44, w > 0.5);
      name(1, pol.position, 0.46, t > 4.0 && t < 11.0);
      w = ramp(4.95, 5.4, t) * (1 - ramp(6.5, 7.0, t)); capper.position.copy(node[0]).addScaledVector(right, -0.06 - 0.3 * (1 - w)).addScaledVector(front, 0.05); show(capper, w); name(2, capper.position, -0.13, w > 0.5);
      knife.forEach(function (m) { if (m.scale.x > 0.5) hand.copy(m.position); }); name(3, hand, -0.3, knife.some(function (m) { return m.scale.x > 0.5; }));
      w = ramp(13.1, 13.6, t) * (1 - ramp(14.9, 15.4, t)); hand.copy(node[MADE - 1 + Math.round(ramp(13.6, 14.9, t) * 12)]); tailer.position.copy(hand).addScaledVector(right, 0.05 + 0.3 * (1 - w)).addScaledVector(front, 0.05); show(tailer, w); name(4, tailer.position, 0.3, w > 0.5);
      guide.at(0, hand); name(5, hand, 0.24, t > 15.0 && t < 17.3);
      w = ramp(16.2, 16.9, t) * (1 - ramp(20.2, 20.9, t)); stripper.position.copy(P.at).addScaledVector(P.out, 0.33).addScaledVector(right, 0.15).addScaledVector(front, 0.1); show(stripper, w); name(6, stripper.position, -0.12, w > 0.5);
    }

    var focus = V(0, 0, 0), head = 0;
    return {
      next: { id: 'rer', text: 'Continue to the ER' }, steps: STEPS, long: LONG, objects: objects, fixed: fixed, view: { p: at(0, -0.78, 0.5), r: 2.05, turn: Math.atan2(front.x, front.z), tilt: Math.acos(front.y) },
      /* the picture at the time t; time only makes loose things sway */
      set: function (t, time) {
        var size = ramp(0, 0.7, t) * (1 - ramp(LONG - 0.7, LONG, t)), on = ramp(3.5, 4.4, t) * (1 - ramp(10.9, 12, t)), x = -1.15 + 2.2 * Math.max(0, Math.min(1, (t - 4.5) / 6.4));
        fibre(x, 0, 0, time, polAt); dna(t, time, size, x, ramp(4.1, 4.7, t) * (1 - ramp(10.8, 11.3, t)));
        pol.position.copy(polAt).addScaledVector(up, 0.75 * (1 - on)).addScaledVector(right, t > 8 ? 0.4 * (1 - on) : -0.3 * (1 - on)); pol.quaternion.copy(face).multiply(spin.setFromAxisAngle(Z, 0.08 * Math.sin(time * 2.1))); pol.scale.setScalar(Math.max(1e-3, on));
        head = message(t, time, size); enzymes(t);
        if (t < STEPS[1].at) at(0, 0.38, 0, focus); else if (t < STEPS[2].at) focus.copy(polAt); else if (t < STEPS[3].at) focus.copy(node[t < 11.4 ? first[1] - 1 : first[2] - 1]); else focus.copy(P.at);
      },
      names: names, focus: focus, top: at(0, 1.0, 0), side: at(1.75, 0, 0),
      /* for the tests */
      state: function () { return { size: rna.mesh.count, inside: node[0].distanceTo(A.NUCLEUS), gate: Math.min.apply(null, node.map(function (n) { return n.distanceTo(P.at); })), end: node[NRNA - 1].distanceTo(A.NUCLEUS), bad: node.some(function (n) { return !isFinite(n.x + n.y + n.z); }) }; }
    };
  }
  root.Stories.nucleus = make;
})(typeof self !== 'undefined' ? self : this);
