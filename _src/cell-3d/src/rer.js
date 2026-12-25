/* The cell in 3D: what the rough endoplasmic reticulum does, as a short film. The messenger RNA meets a ribosome, the first piece of
   the protein sends the ribosome to the ER, and the protein is threaded inside and folds. The messenger RNA stays outside.
   The stage is a piece of the ER, enlarged and cut open, over the real one. Everything follows from the time t alone.
   Simplified: sizes and speed, one ribosome on the message, a short protein, the signal enters first and straight on, and the
   protein folds only when it is finished (in a cell folding begins on the way in). */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, mix = S.mix, PI2 = 6.283185;
  var COL = { er: rgb(0x5a9fb4), inside: rgb(0x2f6678), heads: rgb(0xcfe6ea), tails: rgb(0x3f7484), large: rgb(0x3f72cf), small: rgb(0xe08a3c), message: rgb(0xf2b13c), tail: rgb(0xf7dfa0), cap: rgb(0xe8574a),
    signal: rgb(0xf0566a), chain: [rgb(0x7fd08a), rgb(0x4fb57f)], srp: rgb(0x9a4fe0), channel: rgb(0xf0a45c), help: rgb(0xd8b04a), trna: rgb(0x9fc3dd) };
  var STEPS = [
    { at: 0, still: 4.7, text: 'The messenger RNA meets a ribosome.', lit: { sac: 0.3, others: 0.1, channel: 0.2 } },
    { at: 5.2, still: 8.9, text: 'The first piece of the new protein is a signal: go to the ER.', lit: { sac: 0.3, others: 0.1, channel: 0.2, message: 0.5 } },
    { at: 9.5, still: 12.2, text: 'The ribosome docks on a channel in the membrane.', lit: { others: 0.1, message: 0.5 } },
    { at: 12.7, still: 18.2, text: 'The protein is threaded into the ER. The RNA stays outside.', lit: { others: 0.1 } },
    { at: 20.4, still: 23.4, text: 'Inside, the protein folds into its shape.', lit: { others: 0.1, channel: 0.3, message: 0.2, ribosome: 0.2 } }
  ], LONG = 26;

  root.Stories.rer = function (mat) {
    var turn = -0.2, tilt = 0.86, front = V(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn)), st = F.stage(mat, 'rer', front, V(-6.7, 3.0, 0.3)), at = st.at, up = st.up, right = st.right;

    /* ---------------------------------------------------------------- the piece of ER: a flat sac without its front */
    var W = 1.62, H = 0.5, MID = -0.56, THICK = 0.11, b = new S.Builder(), heads = [], i;
    function edge(u, k, v) {                                            // u goes around, k is 1 outside and 0 inside, v goes back
      var a = u * PI2, c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2), t = v * Math.PI / 2, m = Math.pow(Math.max(0, Math.cos(t)), 0.45), wob = 0.02 * Math.sin(c * 7);
      return V((c * q * (W - THICK * (1 - k))) * m, MID + wob * m + s * q * (H - THICK * (1 - k)) * m, -(0.85 - THICK * (1 - k)) * Math.sin(t));
    }
    b.grid(120, 24, function (u, v) { return edge(u, 1, v); }, COL.er, true); b.grid(120, 24, function (u, v) { return edge(u, 0, v); }, COL.inside, true);
    b.grid(240, 6, function (u, v) { return edge(u, v, 0); }, function (u, v) { return mix(COL.tails, COL.inside, 1 - Math.abs(v * 2 - 1)); }, true);
    st.part('sac');
    /* its necks to the sheets below */
    [[-1.1, -0.3], [1.05, -0.35], [0, -0.45]].forEach(function (n) { b.tube([V(n[0], MID - H + 0.12, n[1]), V(n[0], MID - H - 0.25, n[1] - 0.1), V(n[0] * 1.1, MID - H - 0.75, n[1] - 0.35)], function (v) { return 0.15 + 0.1 * Math.pow(v * 2 - 1, 2); }, 12, 14, COL.er); });
    var sac = [st.add(new T.Mesh(b.geometry(), st.skin({ bump: 0.25, scale: 5, wet: 0.7 })))], last = null, row, p;
    for (row = 0; row < 2; row++) for (last = null, i = 0; i < 1600; i++) { p = edge(i / 1600, row, 0).setZ(0.004); if (!last || p.distanceTo(last) > 0.047) { heads.push({ p: p, s: 0.0245, col: COL.heads }); last = p; } }
    sac.push(st.add(S.copies(S.pebble(1, 0), st.skin({ copies: true, wet: 0.8 }), heads)));
    /* other ribosomes at work on it: they are what makes it rough */
    st.part('others'); b = new S.Builder(); [[-1.08, 0.18, -0.42], [1.05, 0.18, -0.46], [-0.6, 0.14, -0.62], [0.62, 0.13, -0.64]].forEach(function (r) { b.ball(V(r[0], r[1], r[2]), 0.2, mix(rgb(0x3d5f8c), COL.inside, 0.5), 0.25, 18); b.ball(V(r[0] + 0.02, r[1] + 0.22, r[2]), 0.145, mix(rgb(0x8c6a4c), COL.inside, 0.4), 0.25, 16); });
    sac.push(st.add(new T.Mesh(b.geometry(), st.skin({ bump: 0.5, scale: 9, wet: 0.4 }))));
    /* the channel in the upper membrane, also cut in half */
    st.part('channel'); b = new S.Builder(); [-1, 1].forEach(function (s) { b.tube([V(s * 0.115, MID + H + 0.05, -0.01), V(s * 0.085, MID + H - 0.055, 0), V(s * 0.115, MID + H - 0.16, -0.01)], 0.055, 10, 12, COL.channel); }); b.ball(V(0, MID + H - 0.055, -0.08), 0.1, COL.channel, 0.1, 16);
    sac.push(st.add(new T.Mesh(b.geometry(), st.skin({ wet: 0.6 }))));
    sac.forEach(function (m) { m.quaternion.copy(st.face); });

    /* ---------------------------------------------------------------- ribosome, message, carriers and protein */
    st.part('ribosome'); var large = st.blob(COL.large, [[0, -0.14, 0, 0.23], [-0.16, -0.06, 0.02, 0.15], [0.17, -0.07, 0, 0.15], [0.02, -0.27, 0, 0.13]], 0.85, 5), small = st.blob(COL.small, [[-0.1, 0.16, 0, 0.14], [0.1, 0.17, 0, 0.14], [0.01, 0.25, -0.02, 0.12]], 0.9, 6);
    st.part('srp'); var srp = st.blob(COL.srp, [[-0.06, 0, 0, 0.1], [0.07, 0.03, 0, 0.09], [0.01, -0.08, 0.01, 0.08]], 0.9, 7); st.part('help'); var help = st.blob(COL.help, [[-0.12, 0.05, 0, 0.17], [0.1, 0.09, 0, 0.15], [0, -0.12, 0, 0.16]], 0.6, 8);
    var NM = 66, DM = 0.06; st.part('message'); var rna = st.rods(NM - 1, function (i) { return i > NM - 13 ? COL.tail : COL.message; }, 0.7), cap = st.balls(1, COL.cap, 2, 0.05), node = [];
    var NP = 48, SIG = 8, DP = 0.062; st.part('protein'); var beads = st.balls(NP, function (i) { return i < SIG ? COL.signal : COL.chain[Math.floor((i - SIG) / 5) % 2]; }, 2, 0.04), pos = [], shape = []; st.part('carrier'); var carrier = st.balls(6, COL.trna, 1, 0.1), gift = st.balls(2, COL.chain[0], 1, 0);
    for (i = 0; i < NM; i++) node.push(V(0, 0, 0));
    for (i = 0; i < NP; i++) { pos.push(V(0, 0, 0)); var f = (i - SIG + 0.5) / (NP - SIG), z = 1 - 2 * f, q = Math.sqrt(Math.max(0, 1 - z * z)); shape.push([0.155 * q * Math.cos(f * 24), 0.165 * z, 0.14 * q * Math.sin(f * 24)]); }
    var R = [0, 0, 0], Rw = V(0, 0, 0), tmp = V(0, 0, 0), focus = V(0, 0, 0), home = [-0.52, -0.56, 0.14], TOP = MID + H, tunnel = 0.36, made = 0;

    function put(m, a, b2, c, s) { at(a, b2, c, m.position); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, s)); }
    function set(t, time) {
      var show = ramp(0, 0.8, t) * (1 - ramp(LONG - 0.8, LONG, t)), dock = ramp(9.7, 11.8, t), away = ramp(22.6, 24.8, t), k, x, e, g, s, d, a, bb, c, sway = 0.02 * Math.sin(time * 1.3), n, w;
      sac.forEach(function (m) { m.position.copy(st.mid); m.scale.setScalar(Math.max(1e-3, show)); });
      made = 17 * Math.max(0, Math.min(1, (t - 5.4) / 3)) + (NP - 17) * Math.max(0, Math.min(1, (t - 12.7) / 6.9));
      R = [0.12 * (1 - dock), 0.98 + (TOP + 0.40 - 0.98) * dock + sway * (1 - dock), 0.30 - 0.22 * dock];
      var come = 1 - ramp(0.4, 2.6, t), join = 1 - ramp(3.0, 4.5, t);
      put(small, R[0] + 0.5 * away, R[1] + 0.9 * come * 0 + 0.55 * away, R[2], show * ramp(0.6, 1.6, t) * (1 - ramp(24, 25, t)));
      put(large, R[0] - 1.1 * join - 0.35 * away, R[1] - 0.12 * join + 0.35 * away, R[2] + 0.1 * join, show * ramp(2.4, 3.2, t) * (1 - ramp(24, 25, t)));
      /* the message runs between the two halves and moves on by one step for each new link of the protein */
      for (k = 0; k < NM; k++) {
        x = k * DM - 0.3 - made * 0.057; e = x * 0.68; w = Math.min(1, Math.abs(x) * 2.2); bb = (1 - Math.cos(e)) / 0.68;
        at(R[0] + Math.sin(e) / 0.68 + 1.7 * come + 0.5 * away, R[1] + 0.045 + bb + w * 0.05 * Math.sin(3.4 * x + time * 0.8) + 0.45 * come + 0.75 * away, R[2] - 0.22 * bb + w * 0.06 * Math.sin(2.6 * x + 1 + time * 0.6), node[k]);
        if (k) rna.rod(k - 1, node[k - 1], node[k], 0.034 * show * (1 - ramp(24, 25, t)));
      }
      rna.done(); cap.ball(0, node[0], 0.066 * show * (1 - ramp(24, 25, t))); cap.done();
      /* carriers bring the links, one after the other */
      var busy = (t > 5.2 && t < 8.5) || (t > 12.5 && t < 19.6) ? 1 : 0;
      for (n = 0; n < 2; n++) {
        d = ((t - 5.2) / 1.1 + n / 2) % 1; if (d < 0) d += 1; g = 1 - ramp(0, 0.42, d); s = ramp(0.62, 1, d); w = 0.055 * busy * ramp(0, 0.12, d) * (1 - ramp(0.88, 1, d)); a = R[0] + 0.05 + 0.75 * g - 0.8 * s; bb = R[1] + 0.03 + 0.22 * g + 0.25 * s; c = R[2] + 0.13 + 0.3 * g + 0.25 * s;
        carrier.ball(n * 3, at(a, bb + 0.055, c, tmp), w); carrier.ball(n * 3 + 1, at(a, bb, c, tmp), w * 0.85); carrier.ball(n * 3 + 2, at(a + 0.05, bb + 0.03, c, tmp), w * 0.8); gift.ball(n, at(a, bb - 0.06, c, tmp), d < 0.55 ? w * 0.75 : 0);
      }
      carrier.done(); gift.done();
      /* the protein: from the middle of the ribosome down its tunnel, first out into the cytosol, later through the channel */
      var inn = ramp(11.7, 12.7, t), free = 0.62 * ramp(19.7, 20.7, t), fold = ramp(20.8, 22.8, t), cut = ramp(15.6, 17.4, t);
      for (k = 0; k < NP; k++) {
        d = (made - k) * DP + free; e = d - tunnel; a = R[0]; bb = R[1] - Math.max(0, d); c = R[2] - 0.02;
        if (e > 0) {
          a = R[0] - 0.42 * e + 0.05 * Math.min(1, e * 5) * Math.sin(8 * e + time * 1.2); bb = R[1] - tunnel - 0.42 * e; c = R[2] + 0.06 * Math.min(1, e * 5) * Math.cos(8 * e + time);
          x = e - 0.17; g = Math.min(1, Math.max(0, x) * 3); g = g * g * (3 - 2 * g); w = x > 0 ? TOP - 0.13 - g * (0.31 - 0.14 * Math.cos(5.6 * x + time * 0.4)) : R[1] - tunnel - e;
          a += (R[0] - 0.42 * Math.max(0, x) + 0.03 * g * Math.sin(3 * x + time) - a) * inn; bb += (w - bb) * inn; c += (0.09 + g * 0.11 * Math.sin(5.6 * x + time * 0.4) - c) * inn;
        }
        s = 0.037;
        if (k < SIG) { a -= 0.75 * cut; bb -= 0.14 * cut; s *= 1 - ramp(16.6, 17.6, t); }
        else { w = shape[k]; a += (home[0] + w[0] + 0.25 * away - a) * fold; bb += (home[1] + w[1] + 0.015 * Math.sin(time) - bb) * fold; c += (home[2] + w[2] - c) * fold; s += 0.019 * fold; }
        at(a, bb, c, pos[k]); beads.ball(k, pos[k], s * show * Math.max(0, Math.min(1, made - k)));
      }
      beads.done();
      /* the particle that found the signal brings the ribosome to the membrane, lets go and stays outside */
      w = ramp(7.3, 8.4, t) * (1 - ramp(11.7, 12.7, t)); srp.position.copy(pos[4]).addScaledVector(right, -0.05 - 0.6 * (1 - w)).addScaledVector(up, 0.25 * (1 - w)).addScaledVector(front, 0.05).lerp(at(-1.0, 0.62, 0.35, tmp), ramp(10.3, 11.5, t)); srp.quaternion.copy(st.face); srp.scale.setScalar(Math.max(1e-3, w * show * 1.15));
      w = ramp(18.8, 20.4, t) * (1 - ramp(22.8, 24, t)); put(help, home[0] - 0.65 * (1 - w), home[1] - 0.05, home[2] + 0.02, show * Math.max(0.001, w) * 1.25);
      if (t < STEPS[1].at) at(R[0], R[1], R[2], focus); else if (t < STEPS[2].at) focus.copy(pos[3]); else if (t < STEPS[3].at) at(R[0], R[1] - 0.2, 0, focus); else at(home[0] + 0.3 * (1 - fold), home[1], home[2], focus);
    }
    return { next: { id: 'golgi', text: 'Continue to the Golgi' }, steps: STEPS, long: LONG, objects: st.objects, fixed: [], view: { p: at(0, 0.12, 0), r: 1.62, turn: turn, tilt: tilt }, set: set, focus: focus, top: at(0, 1.52, 0), side: at(1.78, 0, 0),
      /* for the tests: heights on the stage, compared with the two faces of the upper membrane */
      state: function () { function h(p) { return p.clone().sub(st.mid).dot(up); } return { message: Math.min.apply(null, node.map(h)), first: h(pos[SIG]), last: h(pos[NP - 1]), above: TOP, below: TOP - THICK, made: made, srp: srp.scale.x > 0.01 ? h(srp.position) : 9,
        size: Math.max.apply(null, pos.slice(SIG).map(function (p) { return p.distanceTo(pos[SIG + 20]); })), bad: pos.concat(node).some(function (n) { return !isFinite(n.x + n.y + n.z); }) }; } };
  };
})(typeof self !== 'undefined' ? self : this);
