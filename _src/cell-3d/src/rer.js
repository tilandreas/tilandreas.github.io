/* The cell in 3D: what the rough endoplasmic reticulum does, as a short film. The messenger RNA meets a ribosome, the first piece of
   the protein sends the ribosome to the ER, and the protein is threaded inside. Its first part folds while the rest is being made. More
   ribosomes follow on the same message (a polysome). Two ribosomes whose growing chains pair up are a disome: in cis on one message,
   and in a second scene in trans on two messages. After release the last part of the protein folds too. These are
   possible paths, not one recipe: a third scene shows three different proteins side by side, one that folds during synthesis, one that
   folds after release, and one that does both. They end in three different shapes, because the path can affect the shape.
   The stage is a piece of the ER, enlarged and cut open, over the real one. Everything follows from the time t alone.

   In each scene one clock drives all ribosomes: m, the number of links that the first one has made. The ribosomes stand still on their
   channels and the message slides through them. In cis the second is always GAP links behind the first, and the third behind it.
   The signal settles in the channel with its front end towards the cytosol, and the chain behind it loops into the ER.
   Simplified: sizes and speed, a short protein of two parts, and the receptor of the signal particle is not drawn.
   Pairing in the ER is a proposal: it has been shown elsewhere in the cell. The texts behind "Read more" say so, and say what is not
   known about cis and trans, and about folding during or after synthesis. Sources: SOURCES in words.js. */
(function (root) {
  'use strict';
  var T = root.THREE, S = root.Shapes, F = root.Film, V = F.V, ramp = F.ramp, rgb = S.rgb, mix = S.mix, PI2 = 6.283185;
  var COL = { er: rgb(0x5a9fb4), inside: rgb(0x2f6678), heads: rgb(0xcfe6ea), tails: rgb(0x3f7484), large: rgb(0x3f72cf), small: rgb(0xe08a3c), message: rgb(0xf2b13c), tail: rgb(0xf7dfa0), cap: rgb(0xe8574a),
    signal: rgb(0xf0566a), chain: [rgb(0x7fd08a), rgb(0x4fb57f)], srp: rgb(0x9a4fe0), channel: rgb(0xf0a45c), help: rgb(0xd8b04a), trna: rgb(0x9fc3dd) };
  var EARLY = { sac: 0.3, channel: 0.2 }, STEPS = [
    { at: 0, still: 4.7, text: 'The messenger RNA meets a ribosome.', lit: EARLY, more: {
      text: ['The small part of the ribosome comes to the RNA first, near its front end, and slides along until it finds the start. Then the large part joins, and the first links of the protein are put together.'], from: ['brito'] } },
    { at: 5.2, still: 8.9, text: 'The first piece of the new protein is a signal: go to the ER.', lit: { sac: 0.3, channel: 0.2, message: 0.5 }, more: {
      text: ['Many proteins that will be sent out or placed in membranes begin with such a signal. A particle called SRP, drawn in purple, recognises it and slows or pauses the ribosome on the way to the ER.', 'There are other ways too. Some proteins reach the ER without SRP, and some ribosomes are at the ER even before the signal appears.'], from: ['kellogg', 'lakkaraju', 'aviram', 'jan', 'child'] } },
    { at: 9.5, still: 12.2, text: 'The ribosome docks on a channel in the membrane.', lit: { message: 0.5 }, more: {
      text: ['At the membrane, SRP finds its receptor, hands the ribosome over to the channel and lets go, to be used again. The channel is called Sec61.', 'The signal, drawn in red, settles in the wall of the channel with its front end towards the cytosol. The chain behind it loops into the ER. An enzyme, signal peptidase, usually cuts the signal off while the protein is still being made.'], from: ['hsieh', 'liaci', 'voorhees', 'gemmer', 'spc'] } },
    { at: 12.7, still: 18.6, tag: 'One possible path', text: 'A part can fold while the rest is still being made: cotranslational.', lit: { message: 0.3, second: 0.15, third: 0.1 }, near: [0.55, -0.12, 1.02], more: {
      text: ['Most proteins begin to fold while they are still being made. The newest 30 to 40 links are still hidden in the tunnel of the ribosome, so a part can fold only when it has come out.', 'In the ER, the first part of an antibody light chain closes its disulfide bond as soon as it has come through the membrane. Helper proteins, the chaperones, can already bind the growing chain. BiP is one of them.'], from: ['mitsikosta', 'liutkute', 'bergman', 'chen', 'wangbip'] } },
    { at: 19.6, still: 23.6, text: 'More ribosomes follow on the same RNA: a polysome.', more: {
      text: ['Several ribosomes read the same messenger RNA, one behind the other. Each makes its own copy of the protein, so one RNA gives many.', 'Polysomes have been seen directly on the ER membrane, with their ribosomes sitting on the channels.'], from: ['warner', 'gemmer'] } },
    { at: 25.2, still: 30.5, tag: 'One possible path', text: 'Some proteins pair up on one RNA: a disome in cis.', lit: { third: 0.12 }, near: [0.35, -0.10, 1.08], more: {
      text: ['The leading and the lagging ribosome read the same RNA, so their chains grow side by side. In human cells, hundreds of proteins start to pair while both copies are still being made. For the protein lamin the evidence points to cis. Its chains also help each other to fold: if they meet too late, they can get stuck in a wrong shape.', 'This was shown for proteins of the cytosol and the nucleus. It may be just as common in the ER, but that is not proven.', 'Two ribosomes that have collided are also called a disome. That is something else.'], from: ['bertolini', 'wruck', 'zhao'] } },
    { at: 31.4, still: 38.2, tag: 'One possible path', text: 'Others pair up across two RNAs: a disome in trans.', near: [-0.05, 0.08, 1.36], more: {
      text: ['Here two RNAs of the same kind lie close together, and the chains meet across them. This has been seen by electron microscopy for the bacterial enzyme PheA, in a study that is not yet peer reviewed. In yeast and in human cells, growing chains of two different proteins have been found to meet as well.', 'What decides between cis and trans is not known. Many ribosomes on one RNA may favour cis. RNAs that lie close together, and chains that pair early, may favour trans.'], from: ['koubek', 'panasenko', 'wu', 'bertolini'] } },
    { at: 39.2, still: 45.4, tag: 'One possible path', text: 'Some parts fold only after release: posttranslational.', lit: { message: 0.2, ribosome: 0.3, second: 0.3, channel: 0.4 }, near: [-0.05, -0.16, 1.04], more: {
      text: ['What decides when a part folds? Only some of it is known. The firmest rule: two pieces can meet only when both have come out of the ribosome, and in the ER also through the membrane. What needs the end of the chain has to wait for release. The second part of an antibody light chain is an example.', 'The size and shape of the part, the speed of translation, the surface of the ribosome and the chaperones matter as well.', 'Many proteins do both. Influenza hemagglutinin starts to fold on the ribosome and closes its long-range bonds after release. It is still hard to predict from the sequence alone.'], from: ['bergman', 'robinson', 'cassaignau', 'buhr', 'santos', 'zhaov'] } },
    { at: 48, still: 60.6, tag: 'Often a mix', text: 'Proteins take different paths, and the path can affect their shape.', near: [-0.05, -0.02, 1.52], marks: [[0.75, 'during synthesis'], [-0.05, 'after release'], [-0.85, 'a mix of both']], more: {
      text: ['There is no fixed order that all proteins follow. The scenes before this one were examples.', 'Each part of a protein can fold during its synthesis or after release. A protein can stay alone or find a partner. That partner can be growing on the same RNA, growing on another RNA, or be finished already.', 'One protein can combine several of these. An antibody is an example: parts of its chains fold during synthesis, other parts wait for release, and a growing heavy chain can join a finished partner.', 'The path can matter for the shape. A protein of the eye lens, gamma-B crystallin, reached different shapes from exactly the same amino acids when it was written with other codons, which changed the speed of translation. The three shapes here are examples.'], from: ['robinson', 'bertolini', 'shiber', 'bergman', 'buhr'] } }
  ], LONG = 65.5, CUT = 31.2, CUT2 = 47.8;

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
    var NAMES = ['ribosome', 'second', 'third'], GAP = 12, NP = 54, SIG = 8, TWO = 26, DP = 0.062, TUNNEL = 0.36, TOP = MID + H, DOCK = TOP + 0.40, CODON = 0.8 / GAP, GREENS = [COL.chain, [rgb(0xd9e27a), rgb(0xa8c653)], COL.chain], i;
    var team = NAMES.map(function (n, r) {
      st.part(n); var o = { r: r, a: PLACE[r], b: 0, c: 0, made: 0, pos: [], hub: [V(0, 0, 0), V(0, 0, 0)] }, i, col = function (i) { return i < SIG ? COL.signal : GREENS[r][i < TWO ? 0 : 1]; };
      o.large = st.blob(COL.large, [[0, -0.14, 0, 0.23], [-0.16, -0.06, 0.02, 0.15], [0.17, -0.07, 0, 0.15], [0.02, -0.27, 0, 0.13]], 0.85, 5); o.small = st.blob(COL.small, [[-0.1, 0.16, 0, 0.14], [0.1, 0.17, 0, 0.14], [0.01, 0.25, -0.02, 0.12]], 0.9, 6);
      o.carrier = st.balls(6, COL.trna, 1, 0.1); o.gift = st.balls(2, GREENS[r][0], 1, 0); st.part(r === 0 ? 'protein' : r === 1 ? 'partner' : 'third');
      o.beads = st.balls(NP, col, 2, 0.04); o.thread = st.rods(NP - 1, col, 0.5); for (i = 0; i < NP; i++) o.pos.push(V(0, 0, 0)); return o;
    });
    st.part('srp'); var srp = st.blob(COL.srp, [[-0.06, 0, 0, 0.1], [0.07, 0.03, 0, 0.09], [0.01, -0.08, 0.01, 0.08]], 0.9, 7); st.part('help'); var help = st.blob(COL.help, [[-0.12, 0.05, 0, 0.17], [0.1, 0.09, 0, 0.15], [0, -0.12, 0, 0.16]], 0.6, 8);
    st.part('peptidase'); var peptidase = st.blob(rgb(0x3fb8a0), [[-0.05, 0.02, 0, 0.085], [0.05, 0.03, 0, 0.08], [0, -0.07, 0, 0.07]], 0.75, 9);
    var names = F.names(up, ['SRP', 'Sec61', 'Signal peptidase', 'BiP', 'Leading ribosome', 'Lagging ribosome']);
    var NM = 84, DM = 0.06, knot = [], tmp = V(0, 0, 0), focus = V(0, 0, 0), x2 = [0, 0, 0], h0 = [0, 0, 0], h1 = [0, 0, 0], trans = false, mixed = false;
    /* the messages: one in cis, two of the same kind in trans, and three different ones in the last scene */
    var message = [0, 1, 2].map(function () { st.part('message'); var o = { rna: st.rods(NM - 1, function (i) { return i > NM - 13 ? COL.tail : COL.message; }, 0.7), cap: st.balls(1, COL.cap, 2, 0.05), node: [] }, i; for (i = 0; i < NM; i++) o.node.push(V(0, 0, 0)); return o; });
    /* where a link sits in its folded part: links 8 to 25 are the first part, the rest the second */
    for (i = 0; i < NP; i++) { var n0 = i < TWO ? SIG : TWO, len = i < TWO ? TWO - SIG : NP - TWO, f = (i - n0 + 0.5) / len, z = 1 - 2 * f, q = Math.sqrt(Math.max(0, 1 - z * z)), rad = i < TWO ? 0.092 : 0.108; knot.push([rad * q * Math.cos(f * 17), rad * z, rad * q * Math.sin(f * 17)]); }

    /* the last scene: each path ends in a shape of its own. The first keeps two round parts, the second becomes a barrel, and the third a
       round part with a long helix. Where link k of ribosome r belongs, from the middle of its channel. */
    function final(r, k) {
      var n, g; if (r === 1) { n = k - SIG; g = n * PI2 / 11.5; return [0.125 * Math.cos(g), -0.53 + 0.17 * (1 - 2 * n / (NP - SIG - 1)), 0.13 + 0.125 * Math.sin(g)]; }
      if (r === 2 && k >= TWO) { n = k - TWO; g = n * PI2 / 5.2; return [0.01 + n * 0.0062 + 0.052 * Math.cos(g), -0.55 + n * 0.0115, 0.13 + 0.052 * Math.sin(g)]; }
      return [knot[k][0], (k < TWO ? -0.66 : -0.42) + knot[k][1], (k < TWO ? 0.16 : 0.13) + knot[k][2]];
    }
    function put(m, a, y, c, s) { at(a, y, c, m.position); m.quaternion.copy(st.face); m.scale.setScalar(Math.max(1e-3, s)); }
    function part(a, b, t) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
    /* the way of a chain that has come e past the end of the tunnel: through the membrane, down, and then to one side */
    function inside(o, e, side) { var x = Math.max(0, e - 0.17); x2[0] = o.a + side * Math.max(0, x - 0.2) * 0.9; x2[1] = e < 0.17 ? o.b - TUNNEL - Math.max(0, e) : TOP - 0.13 - Math.min(0.37, x * 1.1); x2[2] = 0.07 + 0.05 * Math.min(1, x * 3); return x2; }
    /* the clock of each scene */
    function links(t) { return t < CUT ? 17 * part(5.4, 8.4, t) + 19 * part(12.7, 19.6, t) + 8 * part(19.6, 25.2, t) + 8.5 * part(25.2, 30.8, t) : t < CUT2 ? 36 + 17.4 * part(31.4, 38.4, t) + 8 * part(39.2, 41.6, t) : 24 + 30.4 * part(48, 56.2, t) + 6 * part(56.2, 58, t); }

    /* a message through the ribosome R: level to the left for a while, then both ends bend up. k is how tightly they bend. */
    function thread(o, R, m, level, k, most, come, time, size) {
      var i, x, u, e, w, y, a, rest; for (i = 0; i < NM; i++) {
        x = i * DM - 0.3 - m * CODON; u = x < 0 ? Math.max(0, -x - level) : x; e = Math.min(u * k, most); rest = Math.max(0, u - most / k); w = Math.min(1, u * 2.2); y = (1 - Math.cos(e)) / k + rest * Math.sin(most); a = Math.sin(e) / k + rest * Math.cos(most);
        at(R.a + (x < 0 ? -Math.min(-x, level) - a : a) + 1.7 * come, R.b + 0.045 + y + w * 0.05 * Math.sin(3.4 * x + time * 0.8) + 0.45 * come + 0.012 * Math.sin(5 * x + time) * (x < 0 ? 1 : 0), R.c - 0.22 * y + w * 0.06 * Math.sin(2.6 * x + 1 + time * 0.6), o.node[i]);
        if (i) o.rna.rod(i - 1, o.node[i - 1], o.node[i], 0.034 * size);
      }
      o.rna.done(); o.cap.ball(0, o.node[0], 0.066 * size); o.cap.done();
    }

    function set(t, time) {
      trans = t >= CUT; mixed = t >= CUT2;                               // trans: every ribosome has a message of its own
      var stay = ramp(0, 0.8, t) * (1 - ramp(LONG - 0.8, LONG, t)), show = stay * (mixed ? ramp(CUT2, CUT2 + 0.8, t) : trans ? ramp(CUT, CUT + 0.8, t) * (1 - ramp(CUT2 - 0.5, CUT2, t)) : 1 - ramp(CUT - 0.5, CUT, t)), dock = ramp(9.7, 11.8, t), m = links(t), come = 1 - ramp(0.4, 2.6, t), join = 1 - ramp(3.0, 4.5, t), inn = ramp(11.7, 12.7, t), sway = 0.02 * Math.sin(time * 1.3);
      var pair = mixed ? 0 : trans ? ramp(45, 51, m) : ramp(46, 50.5, m), last = mixed ? ramp(58, 60.4, t) : trans ? ramp(41.8, 44.6, t) : 0, middle = trans ? -0.05 : 0.35, k, e, s, w, d, g, a, y, c, n, R = team[0];
      sac.forEach(function (o) { o.position.copy(st.mid); o.scale.setScalar(Math.max(1e-3, stay)); });

      /* the ribosomes. In cis the first comes with the message and the others join behind it; in trans two stand on messages of their own */
      team.forEach(function (o) {
        var first = !trans && !o.r, behind = mixed ? 0 : trans ? 2 * o.r : GAP * o.r, sc;
        o.here = trans ? (o.r < 2 || mixed ? 1 : 0) : o.r ? ramp([0, 17.2, 32][o.r], [0, 21.5, 37.5][o.r], m) : 1; o.made = o.here ? Math.max(0, Math.min(NP, m - behind)) : 0; o.off = trans ? ramp(NP + 0.5 + behind, NP + 4.5 + behind, m) : 0;
        o.a = mixed ? PLACE[o.r] : trans ? [PLACE[0], PLACE[2], PLACE[1]][o.r] : o.r ? PLACE[o.r] : PLACE[0] - 0.25 * (1 - dock); o.b = first ? 0.98 + (DOCK - 0.98) * dock + sway * (1 - dock) : DOCK + 0.55 * (1 - o.here); o.c = first ? 0.30 - 0.22 * dock : 0.08;
        sc = show * (first ? 1 : ramp(0, 0.3, o.here)) * (1 - ramp(0.55, 1, o.off));
        put(o.small, o.a + 0.35 * o.off - 0.45 * (1 - o.here), o.b + 0.75 * o.off + 0.35 * (1 - o.here), o.c, sc * (first ? ramp(0.6, 1.6, t) : 1));
        put(o.large, o.a - (first ? 1.1 * join : 0) - 0.3 * o.off, o.b - (first ? 0.12 * join : 0) + 0.6 * o.off, o.c + (first ? 0.1 * join : 0), sc * (first ? ramp(2.4, 3.2, t) : 1));
      });
      if (team[2].beads) [team[2].beads, team[2].thread].forEach(function (g) { g.mesh.material.uniforms.uTint.value.setRGB(mixed ? 1.05 : 1, mixed ? 0.62 : 1, mixed ? 1.6 : 1); });   // in the last scene the third is a different protein
      if (mixed) team.forEach(function (o) { thread(message[o.r], o, m, 0, 3.4, 1.57, 0, time + 2 * o.r, show); });
      else if (trans) { thread(message[0], team[0], m, 0, 2.6, 1.35, 0, time, show); thread(message[1], team[1], m - 2, 0, 2.6, 1.35, 0, time + 2, show); }
      else { thread(message[0], R, m, 0.8 * ramp(16.5, 21, m) + 0.8 * ramp(31.5, 37, m), 0.85, 2.6, come, time, show); thread(message[1], R, m, 0, 0.85, 2.6, 0, time, 0); }
      if (!mixed) thread(message[2], R, m, 0, 0.85, 2.6, 0, time, 0);

      team.forEach(function (o) {
        /* carriers bring the links, one after the other */
        var busy = o.made > 0.2 && o.made < NP && !(t > 8.5 && t < 12.6) && o.here > 0.95 ? 1 : 0, side = o.r === 1 ? 1 : -1, cut = ramp(25, 30, o.made), out = o.r || trans ? 1 : inn, free = 0.85 * ramp(0, 0.6, o.off), loose, len, far, turn1, e1,
          during = mixed && o.r === 0, after = mixed && o.r === 1, coil = after ? SIG : TWO, turns;      // which parts fold on the way: both, none, or (as in the scenes before) the first
        for (n = 0; n < 2; n++) {
          d = ((t - 5.2) / 1.1 + n / 2 + o.r * 0.3) % 1; if (d < 0) d += 1; g = 1 - ramp(0, 0.42, d); s = ramp(0.62, 1, d); w = 0.055 * show * busy * ramp(0, 0.12, d) * (1 - ramp(0.88, 1, d)); a = o.a + 0.05 + 0.4 * g - 0.42 * s; y = o.b + 0.03 + 0.28 * g + 0.3 * s; c = o.c + 0.13 + 0.35 * g + 0.3 * s;
          o.carrier.ball(n * 3, at(a, y + 0.055, c, tmp), w); o.carrier.ball(n * 3 + 1, at(a, y, c, tmp), w * 0.85); o.carrier.ball(n * 3 + 2, at(a + 0.05, y + 0.03, c, tmp), w * 0.8); o.gift.ball(n, at(a, y - 0.06, c, tmp), d < 0.55 ? w * 0.75 : 0);
        }
        o.carrier.done(); o.gift.done();

        /* the first part: it hangs under the channel while it grows, moves on when the next links come, and then finds its partner */
        e1 = (o.made - coil + 1) * DP - TUNNEL; inside(o, Math.min(Math.max(0.34, e1 + 0.1), 0.68), side); h0[0] = x2[0]; h0[1] = x2[1]; h0[2] = 0.13; w = mixed ? last : o.r < 2 ? pair : 0; a = mixed ? o.a : middle - side * 0.112;
        h0[0] += (a - h0[0]) * w; h0[1] += (-0.66 + 0.008 * Math.sin(time * 1.2) - h0[1]) * w; h0[2] += (0.16 - h0[2]) * w; at(h0[0], h0[1], h0[2], o.hub[0]);
        /* the second part: a loose coil between the channel and the first part, until it is free and folds */
        var fromX = o.a, fromY = TOP - 0.13; w = ramp(0.3, 1, o.off); fromX += (h0[0] - side * 0.16 - fromX) * w; fromY += (h0[1] + (after ? 0.5 : 0.36) - fromY) * w; o.fold = [0, 0]; h1[0] = mixed ? o.a : middle - side * 0.118; h1[1] = -0.42 + 0.008 * Math.sin(time * 1.2); h1[2] = 0.13; at(h1[0], h1[1], h1[2], o.hub[1]);
        len = Math.max(0.05, e1 + free - 0.17); far = Math.hypot(h0[0] - fromX, h0[1] - fromY); turns = after ? 2.3 + 0.35 * Math.max(0, len - 1) : 2.5; loose = Math.min(after ? 0.12 + 0.1 * Math.min(1, len / 2) : 0.12 + 0.05 * w, Math.sqrt(Math.max(0, len * len - far * far)) / (PI2 * turns));

        for (k = 0; k < NP; k++) {
          d = (Math.min(o.made, k < SIG ? 19 : 99) - k) * DP + (k < SIG ? 0 : free); e = d - TUNNEL; a = o.a; y = o.b - Math.max(0, d); c = o.c - 0.02; s = 0.037;
          if (e > 0) {
            inside(o, e, side);
            if (k >= coil && !during && e > 0.17) { g = Math.min(1, (e - 0.17) / len); turn1 = g * PI2 * turns; w = Math.min(1, 6 * g, 5 * (1 - g)) * loose; x2[0] = fromX + (h0[0] - fromX) * g + w * Math.sin(turn1 + time * 0.5); x2[1] = fromY + (h0[1] - fromY) * g + 0.5 * w * Math.cos(turn1 * 0.8 + time * 0.4); x2[2] = 0.12 + w * Math.cos(turn1 + time * 0.5); }
            /* the first chain comes out into the cytosol until its ribosome has docked */
            a = o.a - 0.42 * e + 0.05 * Math.min(1, e * 5) * Math.sin(8 * e + time * 1.2); y = o.b - TUNNEL - 0.42 * e; c = o.c + 0.06 * Math.min(1, e * 5) * Math.cos(8 * e + time);
            a += (x2[0] + 0.02 * Math.sin(9 * e + time) - a) * out; y += (x2[1] - y) * out; c += (x2[2] - c) * out;
          }
          if (k < SIG) {                                                  // the signal stays in the wall of the channel, its front end towards the cytosol, until it is cut off and taken apart
            w = o.r || trans ? ramp(9, 15, o.made) : inn; a += (o.a + side * (0.05 + 0.24 * cut) + 0.022 * Math.sin(k * 1.75) - a) * w; y += (TOP + 0.045 - k * 0.031 - y) * w; c += (0.1 + 0.022 * Math.cos(k * 1.75) - c) * w; s *= 1 - ramp(27.5, 32, o.made);
          }
          else { w = k < TWO ? (after ? last : ramp(0.2, 0.42, e) * out) : during ? ramp(0.2, 0.42, e) : ramp((NP - k) / (NP - TWO) * 0.5, 0.5 + (NP - k) / (NP - TWO) * 0.5, last); g = k < TWO ? h0 : h1; o.fold[k < TWO ? 0 : 1] += w / (k < TWO ? TWO - SIG : NP - TWO); a += (g[0] + knot[k][0] - a) * w; y += (g[1] + knot[k][1] - y) * w; c += (g[2] + knot[k][2] - c) * w; s += 0.011 * w;
            if (mixed && last > 0) { g = final(o.r, k); a += (o.a + g[0] - a) * last; y += (g[1] + 0.008 * Math.sin(time * 1.2 + o.r) - y) * last; c += (g[2] - c) * last; } }
          at(a, y, c, o.pos[k]); w = show * Math.max(0, Math.min(1, o.made - k)) * (o.r && !trans ? ramp(0.4, 0.9, o.here) : 1); o.beads.ball(k, o.pos[k], s * w);
          if (k) o.thread.rod(k - 1, o.pos[k - 1], o.pos[k], k === SIG && cut > 0.02 ? 0 : 0.016 * w * (k < SIG ? 1 - ramp(27.5, 32, o.made) : 1));
        }
        o.beads.done(); o.thread.done();
      });

      /* the particle that found the signal brings the ribosome to the membrane, lets go and stays outside */
      w = ramp(7.3, 8.4, t) * (1 - ramp(11.7, 12.7, t)); srp.position.copy(R.pos[4]).addScaledVector(right, -0.05 - 0.6 * (1 - w)).addScaledVector(up, 0.25 * (1 - w)).addScaledVector(front, 0.05).lerp(at(-0.5, 0.62, 0.35, tmp), ramp(10.3, 11.5, t)); srp.quaternion.copy(st.face); srp.scale.setScalar(Math.max(1e-3, w * show * 1.15));
      /* a chaperone holds the growing chain for a while */
      w = trans ? 0 : ramp(22, 26, m) * (1 - ramp(33, 36, m)); put(help, PLACE[0] + 0.27 + 0.4 * (1 - w), -0.62, 0.1, show * Math.max(0.001, w) * 0.8);
      names.set(0, srp.position, 0.26, srp.scale.x > 0.5); names.set(1, at(PLACE[0] + 0.2, TOP - 0.02, 0.1, tmp), 0, t > 11.6 && t < 14.6); names.set(3, help.position, -0.2, help.scale.x > 0.5);
      /* the enzyme that cuts off the signal works on the inner side of the membrane */
      w = trans ? 0 : ramp(22.5, 24.5, m) * (1 - ramp(29, 31, m)); put(peptidase, PLACE[0] - 0.24 - 0.12 * (1 - w), TOP - 0.21, 0.1, show * w); names.set(2, peptidase.position, -0.14, w > 0.5 && !trans);
      w = !trans && t > 25.3 && t < 30.6; names.set(4, at(PLACE[0], DOCK, 0.1, tmp), 0.44, w); names.set(5, at(PLACE[1], DOCK, 0.1, tmp), 0.44, w);
      if (t < STEPS[1].at) at(R.a, R.b, R.c, focus); else if (t < STEPS[2].at) focus.copy(R.pos[3]); else if (t < STEPS[3].at) at(R.a, R.b - 0.2, 0, focus); else if (t < STEPS[4].at) focus.copy(R.hub[0]); else if (t < STEPS[5].at) at(0, DOCK, 0, focus); else at(middle, -0.55, 0, focus);
    }
    STEPS.forEach(function (s) { if (s.near) s.view = { p: at(s.near[0], s.near[1], 0), r: s.near[2] }; if (s.marks) s.marks = s.marks.map(function (m) { return { p: at(m[0], -1.17, 0.1), text: m[1] }; }); });
    return { names: names.all, next: { id: 'golgi', text: 'Continue to the Golgi' }, steps: STEPS, long: LONG, objects: st.objects, fixed: [], view: { p: at(0, 0.12, 0), r: 1.62, turn: turn, tilt: tilt }, set: set, focus: focus, top: at(0, 1.52, 0), side: at(1.78, 0, 0),
      /* for the tests: heights on the stage, compared with the two faces of the upper membrane */
      state: function () {
        function h(p) { return p.clone().sub(st.mid).dot(up); } function wide(l) { var m = l[Math.floor(l.length / 2)]; return Math.max.apply(null, l.map(function (p) { return p.distanceTo(m); })); }
        var A = team[0], B = team[1], all = [], rna = message[0].node.concat(trans ? message[1].node : [], mixed ? message[2].node : []); team.forEach(function (o) { all = all.concat(o.pos.slice(0, Math.floor(o.made))); });
        return { message: Math.min.apply(null, rna.map(h)), signal: [h(A.pos[0]), h(A.pos[SIG - 1])], messages: mixed ? 3 : trans ? 2 : 1, tall: team.map(function (o) { var y = o.pos.slice(SIG).map(h); return Math.max.apply(null, y) - Math.min.apply(null, y); }), fold: team.map(function (o) { return o.fold; }), first: h(A.pos[SIG]), above: TOP, below: TOP - THICK, long: NP, made: team.map(function (o) { return o.made; }), here: team.map(function (o) { return o.here * (1 - o.off); }), srp: srp.scale.x > 0.01 ? h(srp.position) : 9,
          size: wide(A.pos.slice(SIG, TWO)), size2: wide(A.pos.slice(TWO)), apart: A.hub[0].distanceTo(B.hub[0]), lowest: all.length ? Math.min.apply(null, all.map(h)) : 0, bad: all.concat(rna).some(function (n) { return !isFinite(n.x + n.y + n.z); }) };
      } };
  };
})(typeof self !== 'undefined' ? self : this);
