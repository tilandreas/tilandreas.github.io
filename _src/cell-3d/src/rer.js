/* The cell in 3D: what the rough endoplasmic reticulum does, as a short film. The messenger RNA meets a ribosome, the first piece of
   the protein sends the ribosome to the ER, and the protein is threaded inside and folds as it comes. Two more ribosomes follow on
   the same message (a polysome), the chains of the first two (a disome) pair up while they grow, and a finished pair is left.
   The stage is a piece of the ER, enlarged and cut open, over the real one. Everything follows from the time t alone.

   One clock drives all three ribosomes: m, the number of links that the first one has made. The ribosomes stand still on their
   channels and the message slides through all of them, so the second is always GAP links behind the first, and the third behind it.
   Simplified: sizes and speed, a short protein of two domains, three ribosomes, and the signal enters first and straight on.
   The pairing is drawn in the ER. It has been shown for proteins of the cytosol and nucleus; for the ER it is a proposal, and the
   text behind "Read more" says so. Sources: SOURCES in words.js. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, mix = S.mix, PI2 = 6.283185;
  var COL = { er: rgb(0x5a9fb4), inside: rgb(0x2f6678), heads: rgb(0xcfe6ea), tails: rgb(0x3f7484), large: rgb(0x3f72cf), small: rgb(0xe08a3c), message: rgb(0xf2b13c), tail: rgb(0xf7dfa0), cap: rgb(0xe8574a),
    signal: rgb(0xf0566a), chain: [rgb(0x7fd08a), rgb(0x4fb57f)], srp: rgb(0x9a4fe0), channel: rgb(0xf0a45c), help: rgb(0xd8b04a), trna: rgb(0x9fc3dd) };
  var EARLY = { sac: 0.3, channel: 0.2 }, STEPS = [
    { at: 0, still: 4.7, text: 'The messenger RNA meets a ribosome.', lit: EARLY },
    { at: 5.2, still: 8.9, text: 'The first piece of the new protein is a signal: go to the ER.', lit: { sac: 0.3, channel: 0.2, message: 0.5 } },
    { at: 9.5, still: 12.2, text: 'The ribosome docks on a channel in the membrane.', lit: { message: 0.5 } },
    { at: 12.7, still: 18.4, text: 'The protein is threaded in and folds as it comes.', lit: { message: 0.3, second: 0.15, third: 0.1 }, near: [0.55, -0.12, 1.02], more: {
      text: ['Most proteins begin to fold while they are still being made. This is called cotranslational folding.', 'In the ER, the first part of an antibody light chain closes its disulfide bond as soon as it has come through the membrane. Helper proteins, the chaperones, can already bind the growing chain.'], from: ['mitsikosta', 'bergman', 'chen'] } },
    { at: 19.6, still: 23.6, text: 'More ribosomes follow on the same RNA: a polysome.', more: {
      text: ['Several ribosomes read the same messenger RNA, one behind the other. Each makes its own copy of the protein, so one RNA gives many.', 'Polysomes have been seen directly on the ER membrane, with their ribosomes sitting on the channels.'], from: ['warner', 'gemmer'] } },
    { at: 25.2, still: 30.4, text: 'Two neighbours are a disome. Their chains can pair up as they grow.', lit: { third: 0.12, message: 0.5 }, near: [0.35, -0.16, 1.02], more: {
      text: ['In human cells, hundreds of proteins start to pair while both copies are still being made. The two chains can help each other to fold: chains of the protein lamin that meet too late can get stuck in a wrong shape.', 'This was shown for proteins of the cytosol and the nucleus. The same may happen in the ER, but the study could not prove it. What is known there: antibody heavy chains can join a finished partner while they are still being made.', 'The word disome is also used for two ribosomes that have collided. That is something else.'], from: ['bertolini', 'wruck', 'bergman', 'zhao'] } },
    { at: 31.4, still: 36.6, text: 'The pair is finished and folded.', lit: { third: 0.12, message: 0.2, second: 0.3, channel: 0.4 }, near: [0.35, -0.16, 1.02] }
  ], LONG = 39.5;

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
    /* the channels in the upper membrane, also cut in half */
    var PLACE = [0.75, -0.05, -0.85];
    st.part('channel'); b = new S.Builder(); PLACE.forEach(function (x) { [-1, 1].forEach(function (s) { b.tube([V(x + s * 0.115, MID + H + 0.05, -0.01), V(x + s * 0.085, MID + H - 0.055, 0), V(x + s * 0.115, MID + H - 0.16, -0.01)], 0.055, 10, 12, COL.channel); }); b.ball(V(x, MID + H - 0.055, -0.08), 0.1, COL.channel, 0.1, 16); });
    sac.push(st.add(new T.Mesh(b.geometry(), st.skin({ wet: 0.6 }))));
    sac.forEach(function (m) { m.quaternion.copy(st.face); });

    /* ---------------------------------------------------------------- ribosomes, message, carriers and proteins */
    var NAMES = ['ribosome', 'second', 'third'], GAP = 14, NP = 48, SIG = 8, DP = 0.062, TUNNEL = 0.36, TOP = MID + H, GREENS = [COL.chain, [rgb(0xd9e27a), rgb(0xa8c653)], COL.chain];
    var team = NAMES.map(function (n, r) {
      st.part(n); var o = { r: r, a: PLACE[r], b: 0, c: 0, made: 0, pos: [], hub: [V(0, 0, 0), V(0, 0, 0)] }, i;
      o.large = st.blob(COL.large, [[0, -0.14, 0, 0.23], [-0.16, -0.06, 0.02, 0.15], [0.17, -0.07, 0, 0.15], [0.02, -0.27, 0, 0.13]], 0.85, 5); o.small = st.blob(COL.small, [[-0.1, 0.16, 0, 0.14], [0.1, 0.17, 0, 0.14], [0.01, 0.25, -0.02, 0.12]], 0.9, 6);
      o.carrier = st.balls(6, COL.trna, 1, 0.1); o.gift = st.balls(2, GREENS[r][0], 1, 0); st.part(r === 0 ? 'protein' : r === 1 ? 'partner' : 'third');
      o.beads = st.balls(NP, function (i) { return i < SIG ? COL.signal : GREENS[r][i < 26 ? 0 : 1]; }, 2, 0.04); o.thread = st.rods(NP - 1, function (i) { return i < SIG ? COL.signal : GREENS[r][i < 26 ? 0 : 1]; }, 0.5); for (i = 0; i < NP; i++) o.pos.push(V(0, 0, 0)); return o;
    });
    st.part('srp'); var srp = st.blob(COL.srp, [[-0.06, 0, 0, 0.1], [0.07, 0.03, 0, 0.09], [0.01, -0.08, 0.01, 0.08]], 0.9, 7); st.part('help'); var help = st.blob(COL.help, [[-0.12, 0.05, 0, 0.17], [0.1, 0.09, 0, 0.15], [0, -0.12, 0, 0.16]], 0.6, 8);
    var NM = 72, DM = 0.06; st.part('message'); var rna = st.rods(NM - 1, function (i) { return i > NM - 13 ? COL.tail : COL.message; }, 0.7), cap = st.balls(1, COL.cap, 2, 0.05), node = [], knot = [], tmp = V(0, 0, 0), focus = V(0, 0, 0), clock = 0, x2 = [0, 0, 0];
    for (i = 0; i < NM; i++) node.push(V(0, 0, 0));
    /* where a link sits in its folded domain: links 8 to 25 are the first domain, the rest the second */
    for (i = 0; i < NP; i++) { var n0 = i < 26 ? SIG : 26, len = i < 26 ? 18 : 22, f = (i - n0 + 0.5) / len, z = 1 - 2 * f, q = Math.sqrt(Math.max(0, 1 - z * z)), rad = i < 26 ? 0.092 : 0.1; knot.push([rad * q * Math.cos(f * 17), rad * z, rad * q * Math.sin(f * 17)]); }

    function put(m, a, y, c, s) { at(a, y, c, m.position); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, s)); }
    /* the way of a chain that has come e past the end of the tunnel: through the membrane, down, and then to one side */
    function inside(o, e, side) { var x = Math.max(0, e - 0.17); x2[0] = o.a + side * Math.max(0, x - 0.2) * 0.9; x2[1] = e < 0.17 ? o.b - TUNNEL - Math.max(0, e) : TOP - 0.13 - Math.min(0.37, x * 1.1); x2[2] = 0.07 + 0.05 * Math.min(1, x * 3); return x2; }
    function links(t) { return 17 * Math.max(0, Math.min(1, (t - 5.4) / 3)) + 17 * Math.max(0, Math.min(1, (t - 12.7) / 6.9)) + 10 * Math.max(0, Math.min(1, (t - 19.6) / 5.6)) + 9 * Math.max(0, Math.min(1, (t - 25.2) / 6.2)) + 13 * Math.max(0, Math.min(1, (t - 31.4) / 4)); }

    function set(t, time) {
      var show = ramp(0, 0.8, t) * (1 - ramp(LONG - 0.8, LONG, t)), dock = ramp(9.7, 11.8, t), m = links(t), come = 1 - ramp(0.4, 2.6, t), join = 1 - ramp(3.0, 4.5, t), inn = ramp(11.7, 12.7, t), sway = 0.02 * Math.sin(time * 1.3), DOCK = TOP + 0.40;
      var pair = ramp(43, 48, m), done = ramp(60, 64, m), k, x, u, e, s, w, d, g, a, y, c, n; clock = m;
      sac.forEach(function (o) { o.position.copy(st.mid); o.scale.setScalar(Math.max(1e-3, show)); });

      /* the ribosomes: the first comes with the message, the others join behind it; each leaves when its protein is finished */
      team.forEach(function (o) {
        var here = o.r ? ramp(17.1 + 14 * (o.r - 1), 20.5 + 14 * (o.r - 1), m) : 1, off = o.r < 2 ? ramp(NP + 1 + GAP * o.r - o.r, NP + 5 + GAP * o.r - 2 * o.r, m) : 0; o.made = Math.max(0, Math.min(NP, m - GAP * o.r)) * (o.r && here === 0 ? 0 : 1); o.off = off; o.here = here;
        if (!o.r) { o.a = PLACE[0] - 0.25 * (1 - dock); o.b = 0.98 + (DOCK - 0.98) * dock + sway * (1 - dock); o.c = 0.30 - 0.22 * dock; } else { o.b = DOCK + 0.55 * (1 - here); o.c = 0.08; }
        var first = o.r ? 0 : 1, sc = show * (o.r ? ramp(0, 0.3, here) : 1) * (1 - ramp(0.55, 1, off));
        put(o.small, o.a + 0.35 * off - 0.45 * (1 - here), o.b + 0.75 * off + 0.35 * (1 - here), o.c, sc * (first ? ramp(0.6, 1.6, t) : 1));
        put(o.large, o.a - 1.1 * join * first - 0.3 * off, o.b - 0.12 * join * first + 0.6 * off, o.c + 0.1 * join * first, sc * (first ? ramp(2.4, 3.2, t) : 1));
      });

      /* the message: level over the ribosomes, and curled up at both ends */
      var level = 0.8 * ramp(16.5, 20, m) + 0.8 * ramp(30.5, 34, m), R = team[0];
      for (k = 0; k < NM; k++) {
        x = k * DM - 0.3 - m * 0.0571; u = x < 0 ? Math.max(0, -x - level) : x; e = u * 0.85; w = Math.min(1, u * 2.2); y = (1 - Math.cos(Math.min(e, 2.6))) / 0.85; a = Math.sin(Math.min(e, 2.6)) / 0.85;
        at(R.a + (x < 0 ? -Math.min(-x, level) - a : a) + 1.7 * come, R.b + 0.045 + y + w * 0.05 * Math.sin(3.4 * x + time * 0.8) + 0.45 * come + 0.012 * Math.sin(5 * x + time) * (x < 0 ? 1 : 0), R.c - 0.22 * y + w * 0.06 * Math.sin(2.6 * x + 1 + time * 0.6), node[k]);
        if (k) rna.rod(k - 1, node[k - 1], node[k], 0.034 * show);
      }
      rna.done(); cap.ball(0, node[0], 0.066 * show); cap.done();

      team.forEach(function (o) {
        /* carriers bring the links, one after the other */
        var busy = o.made > 0.2 && o.made < NP && !(t > 8.5 && t < 12.6) && o.here > 0.95 ? 1 : 0, side = o.r === 1 ? 1 : -1, cut = ramp(18, 22.5, o.made), hubE, j;
        for (n = 0; n < 2; n++) {
          d = ((t - 5.2) / 1.1 + n / 2 + o.r * 0.3) % 1; if (d < 0) d += 1; g = 1 - ramp(0, 0.42, d); s = ramp(0.62, 1, d); w = 0.055 * show * busy * ramp(0, 0.12, d) * (1 - ramp(0.88, 1, d)); a = o.a + 0.05 + 0.4 * g - 0.42 * s; y = o.b + 0.03 + 0.28 * g + 0.3 * s; c = o.c + 0.13 + 0.35 * g + 0.3 * s;
          o.carrier.ball(n * 3, at(a, y + 0.055, c, tmp), w); o.carrier.ball(n * 3 + 1, at(a, y, c, tmp), w * 0.85); o.carrier.ball(n * 3 + 2, at(a + 0.05, y + 0.03, c, tmp), w * 0.8); o.gift.ball(n, at(a, y - 0.06, c, tmp), d < 0.55 ? w * 0.75 : 0);
        }
        o.carrier.done(); o.gift.done();

        /* the middle of each folded domain: it hangs under the channel while it grows, and moves on when the next part comes */
        var free = 0.3 * ramp(0, 0.6, o.off), H2 = [];
        [25, NP - 1].forEach(function (lastLink, j) {
          e = (o.made - lastLink) * DP - TUNNEL + 0.1; hubE = Math.min(Math.max(0.34, e), j ? 0.34 : 0.68); inside(o, hubE + free, side); a = x2[0]; y = x2[1]; c = 0.13;
          if (o.r < 2) {                                                  // the first two find each other; at the end both domains stand together
            var hold = j ? done * (o.r ? 1 : 1) : pair, near = j ? Math.max(done, o.r ? 0 : ramp(0.2, 1, o.off)) : hold, mx = 0.35 - side * 0.108, my = j ? -0.42 : -0.64;
            a += (mx - a) * near; y += (my + 0.008 * Math.sin(time * 1.2) - y) * near; c += ((j ? 0.13 : 0.16) - c) * near;
          }
          H2.push([a, y, c]); at(a, y, c, o.hub[j]);
        });
        for (k = 0; k < NP; k++) {
          j = k < 26 ? 0 : 1; d = (Math.min(o.made, k < SIG ? 19 : 99) - k) * DP + (k < SIG ? 0 : 0.85 * ramp(0, 0.6, o.off)); e = d - TUNNEL; a = o.a; y = o.b - Math.max(0, d); c = o.c - 0.02; s = 0.037;
          if (e > 0) {
            inside(o, e, side); g = o.r ? 1 : inn;                        // the first chain comes out into the cytosol until its ribosome has docked
            a = o.a - 0.42 * e + 0.05 * Math.min(1, e * 5) * Math.sin(8 * e + time * 1.2); y = o.b - TUNNEL - 0.42 * e; c = o.c + 0.06 * Math.min(1, e * 5) * Math.cos(8 * e + time);
            a += (x2[0] + 0.02 * Math.sin(9 * e + time) - a) * g; y += (x2[1] - y) * g; c += (x2[2] - c) * g;
          }
          if (k < SIG) { a += side * 0.55 * cut; y -= 0.12 * cut; s *= 1 - ramp(20, 23.5, o.made); }
          else { w = ramp(0.2, 0.42, e) * (o.r ? 1 : inn); a += (H2[j][0] + knot[k][0] - a) * w; y += (H2[j][1] + knot[k][1] - y) * w; c += (H2[j][2] + knot[k][2] - c) * w; s += 0.011 * w; }
          at(a, y, c, o.pos[k]); w = show * Math.max(0, Math.min(1, o.made - k)) * (o.r ? ramp(0.4, 0.9, o.here) : 1); o.beads.ball(k, o.pos[k], s * w);
          if (k) o.thread.rod(k - 1, o.pos[k - 1], o.pos[k], k === SIG && cut > 0.02 ? 0 : 0.016 * w * (k < SIG ? 1 - ramp(20, 23.5, o.made) : 1));
        }
        o.beads.done(); o.thread.done();
      });

      /* the particle that found the signal brings the ribosome to the membrane, lets go and stays outside */
      w = ramp(7.3, 8.4, t) * (1 - ramp(11.7, 12.7, t)); srp.position.copy(R.pos[4]).addScaledVector(right, -0.05 - 0.6 * (1 - w)).addScaledVector(up, 0.25 * (1 - w)).addScaledVector(front, 0.05).lerp(at(-0.5, 0.62, 0.35, tmp), ramp(10.3, 11.5, t)); srp.quaternion.copy(st.face); srp.scale.setScalar(Math.max(1e-3, w * show * 1.15));
      /* a chaperone holds the growing chain for a while */
      w = ramp(22, 26, m) * (1 - ramp(33, 36, m)); put(help, PLACE[0] + 0.27 + 0.4 * (1 - w), -0.62, 0.1, show * Math.max(0.001, w) * 0.8);
      if (t < STEPS[1].at) at(R.a, R.b, R.c, focus); else if (t < STEPS[2].at) focus.copy(R.pos[3]); else if (t < STEPS[3].at) at(R.a, R.b - 0.2, 0, focus); else if (t < STEPS[4].at) focus.copy(R.hub[0]); else if (t < STEPS[5].at) at(0, DOCK, 0, focus); else at(0.35, -0.55, 0, focus);
    }
    STEPS.forEach(function (s) { if (s.near) s.view = { p: at(s.near[0], s.near[1], 0), r: s.near[2] }; });
    return { next: { id: 'golgi', text: 'Continue to the Golgi' }, steps: STEPS, long: LONG, objects: st.objects, fixed: [], view: { p: at(0, 0.12, 0), r: 1.62, turn: turn, tilt: tilt }, set: set, focus: focus, top: at(0, 1.52, 0), side: at(1.78, 0, 0),
      /* for the tests: heights on the stage, compared with the two faces of the upper membrane */
      state: function () {
        function h(p) { return p.clone().sub(st.mid).dot(up); } var A = team[0], B = team[1], all = A.pos.concat(B.pos, team[2].pos, node), first = A.pos.slice(SIG, 26);
        return { message: Math.min.apply(null, node.map(h)), first: h(A.pos[SIG]), above: TOP, below: TOP - THICK, made: team.map(function (o) { return o.made; }), here: team.map(function (o) { return o.here * (1 - o.off); }), srp: srp.scale.x > 0.01 ? h(srp.position) : 9,
          size: Math.max.apply(null, first.map(function (p) { return p.distanceTo(first[9]); })), apart: A.hub[0].distanceTo(B.hub[0]), lowest: Math.min.apply(null, all.map(h)), bad: all.some(function (n) { return !isFinite(n.x + n.y + n.z); }) };
      } };
  };
})(typeof self !== 'undefined' ? self : this);
